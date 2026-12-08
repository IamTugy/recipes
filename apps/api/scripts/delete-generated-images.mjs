// One-off: clears every database reference to a generated image, then deletes those images from the R2 bucket, so
// nothing is left pointing at a missing file. The keys, and how each was told apart from a real photo, are in
// generated-images.json next to this file.
//
//   MONGO_URI=... REDIS_URL=... R2_ENDPOINT=... R2_BUCKET=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... \
//     node apps/api/scripts/delete-generated-images.mjs [--apply] [--backup=<file>]
//
// Without --apply it only reports what it would change. With --apply it first writes every document it touches to
// the backup file (default ./generated-images-backup.json), then updates them, then deletes the objects and the
// resized copies the share-image proxy cached in Redis.
//
// A recipe whose photo is generated goes back to the last real photo its own revision history shows, when that file
// is still in the bucket; otherwise it loses the photo and the app shows its no-photo state.

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { S3Client, DeleteObjectsCommand, HeadObjectCommand } from '@aws-sdk/client-s3'
import Redis from 'ioredis'

const HOSTS = ['https://assets.tugy.dev', 'https://recipes-assets.tugy.dev']
// Must match ALLOWED_WIDTHS and the cache key in src/share/share-image.service.ts.
const RESIZED_WIDTHS = [160, 320, 640, 1200]
const REAL_PHOTO_PREFIX = 'https://recipes-assets.tugy.dev/recipes/'

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const backupFile = args.find(arg => arg.startsWith('--backup='))?.slice('--backup='.length) ?? 'generated-images-backup.json'

const env = name => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} must be set`)
  return value
}

const manifest = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'generated-images.json'), 'utf8'))
const keys = [...manifest.pollinations, ...manifest.geminiEnhance]
const generatedUrls = new Set(keys.flatMap(key => HOSTS.flatMap(host => [`${host}/${key}`, encodeURI(`${host}/${key}`)])))

const s3 = new S3Client({
  region: 'auto',
  endpoint: env('R2_ENDPOINT'),
  credentials: { accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY') },
})
const bucket = env('R2_BUCKET')
const redisUrl = env('REDIS_URL')

const objectExists = async url => {
  const key = decodeURI(url.slice('https://recipes-assets.tugy.dev/'.length))
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    return true
  } catch {
    return false
  }
}

// Every path in a document whose value is a generated image URL, as Mongo dot paths.
const generatedPaths = (value, path = '') => {
  if (typeof value === 'string') return generatedUrls.has(value) ? [path] : []
  if (Array.isArray(value)) return value.flatMap((item, index) => generatedPaths(item, path ? `${path}.${index}` : String(index)))
  if (value && typeof value === 'object' && !(value instanceof Date) && !value._bsontype) {
    return Object.entries(value).flatMap(([key, item]) => generatedPaths(item, path ? `${path}.${key}` : key))
  }
  return []
}

// The newest real upload a recipe's revisions show, if it is still in the bucket.
const lastRealPhoto = async (db, recipeId) => {
  const revisions = await db.collection('reciperevisions')
    .find({ recipeId: { $in: [recipeId, String(recipeId)] } })
    .sort({ _id: -1 })
    .project({ 'snapshot.image': 1 })
    .toArray()
  const candidates = [...new Set(revisions.map(revision => revision.snapshot?.image)
    .filter(image => typeof image === 'string' && image.startsWith(REAL_PHOTO_PREFIX) && !generatedUrls.has(image)))]
  for (const image of candidates) if (await objectExists(image)) return image
  return null
}

await mongoose.connect(env('MONGO_URI'))
const db = mongoose.connection.db

const changes = []
for (const { name } of await db.listCollections().toArray()) {
  for await (const doc of db.collection(name).find()) {
    const paths = generatedPaths(doc)
    if (paths.length === 0) continue
    const set = {}
    const unset = {}
    for (const path of paths) {
      const restored = name === 'recipes' && path === 'image' ? await lastRealPhoto(db, doc._id) : null
      if (restored) set[path] = restored
      else unset[path] = ''
    }
    changes.push({ collection: name, doc, set, unset })
  }
}

for (const { collection, doc, set, unset } of changes) {
  const what = [
    ...Object.entries(set).map(([path, url]) => `${path} -> ${url}`),
    ...Object.keys(unset).map(path => `${path} cleared`),
  ].join('; ')
  console.log(`${collection} ${doc._id} ${doc.slug ?? ''}: ${what}`)
}
const restoredCount = changes.filter(change => Object.keys(change.set).length > 0).length
console.log(`\n${changes.length} documents, ${restoredCount} recipes back on a real photo, ${keys.length} objects to delete`)

if (!apply) {
  console.log('Dry run: pass --apply to write the backup, update the documents and delete the objects.')
  await mongoose.disconnect()
  process.exit(0)
}

writeFileSync(backupFile, JSON.stringify(changes.map(({ collection, doc }) => ({ collection, doc })), null, 2))
console.log(`Backup of ${changes.length} documents written to ${backupFile}`)

for (const { collection, doc, set, unset } of changes) {
  const update = {
    ...(Object.keys(set).length > 0 ? { $set: set } : {}),
    ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
  }
  await db.collection(collection).updateOne({ _id: doc._id }, update)
}
console.log(`Updated ${changes.length} documents`)

const left = []
for (const { collection } of changes) {
  for await (const doc of db.collection(collection).find()) if (generatedPaths(doc).length > 0) left.push(`${collection} ${doc._id}`)
}
if (left.length > 0) throw new Error(`References still left, objects not deleted: ${[...new Set(left)].join(', ')}`)

let deleted = 0
for (let start = 0; start < keys.length; start += 1000) {
  const batch = keys.slice(start, start + 1000)
  const result = await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: batch.map(Key => ({ Key })) } }))
  if (result.Errors?.length) throw new Error(`Delete failed: ${JSON.stringify(result.Errors)}`)
  deleted += result.Deleted?.length ?? 0
}
console.log(`Deleted ${deleted} objects from ${bucket}`)

const redis = new Redis(redisUrl)
const cacheKeys = keys.flatMap(key => RESIZED_WIDTHS.map(width =>
  `share-image:${width}:${createHash('sha1').update(`https://recipes-assets.tugy.dev/${key}`).digest('hex')}`))
const purged = await redis.del(...cacheKeys)
console.log(`Purged ${purged} resized copies from the image cache`)
await redis.quit()

await mongoose.disconnect()
