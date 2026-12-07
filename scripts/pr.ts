// Ship a change in one command (the ship-a-change skill):
//   pnpm pr:draft                                     print a description skeleton (the describe-a-pr skill)
//   pnpm check:pr-body --body-file <file>             check a description
//   pnpm pr:open --title "<title>" --body-file <file> [--base <branch>] [--draft]
// pr:open checks the title and description, runs what Verify will run, pushes, opens or updates the PR, and turns on
// auto-merge so the merge queue lands it once Verify is green.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const COMMANDS = ['draft', 'check-body', 'open'] as const
type Command = (typeof COMMANDS)[number]

const TITLE_PATTERN = /^(feat|fix|perf|refactor|docs|test|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: (.+)$/
const MAX_HEADLINE_LENGTH = 60
const MAX_FOR_USERS_LENGTH = 400
const REQUIRED_SECTIONS = ['For users', 'Why', 'How', 'How it was tested', 'Heads-up'] as const
const SMELL_SCAN = '.claude/skills/no-smell/scripts/check.sh'
const TOKEN_CHECK = 'scripts/check-design-tokens.ts'

const DRAFT = `## For users

TODO: 1 to 2 plain sentences on what's different, or "Nothing visible: <why>".

## Why

- **Problem:** TODO
- **Who hit it:** TODO
- **Why this way:** TODO

## How

| Part | Change |
|---|---|
| TODO | TODO |

## How it was tested

- [ ] \`pnpm typecheck\`
- [ ] \`pnpm build\`

## Heads-up

None.
`

main()

function main() {
  const { command, options } = readArguments()
  const run = {
    draft: () => process.stdout.write(DRAFT),
    'check-body': () => failOn({ problems: checkBody({ body: readBody({ file: options.bodyFile }) }) }),
    open: () => openPullRequest(options),
  } satisfies Record<Command, () => void>
  run[command]()
}

type Options = { title?: string; bodyFile?: string; base: string; draft: boolean }

function openPullRequest({ title, bodyFile, base, draft }: Options) {
  const body = readBody({ file: bodyFile })
  failOn({ problems: [...checkTitle({ title }), ...checkBody({ body })] })
  assertCommitted()
  step({ label: `Fetching origin/${base}`, command: 'git', args: ['fetch', '--quiet', 'origin', base] })
  runChecks({ changedFiles: filesChangedSince({ base }), addedFiles: filesAddedSince({ base }) })
  step({ label: 'Pushing', command: 'git', args: ['push', '--quiet', '-u', 'origin', 'HEAD'] })
  const number = createOrUpdatePullRequest({ title: title ?? '', bodyFile: bodyFile ?? '', base, draft }) // both checked above
  if (draft) return console.log(`Draft PR #${number} is open (no auto-merge).`)
  step({ label: `Turning on auto-merge for #${number}`, command: 'gh', args: ['pr', 'merge', number, '--auto', '--squash'] })
  console.log(`PR #${number} is queued: it merges once Verify is green on an up-to-date branch.`)
}

function readArguments() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      title: { type: 'string' },
      'body-file': { type: 'string' },
      base: { type: 'string', default: 'main' },
      draft: { type: 'boolean', default: false },
    },
  })
  const command = COMMANDS.find(known => known === positionals[0])
  if (!command) return fail(`Unknown command "${positionals[0] ?? ''}". Use one of: ${COMMANDS.join(', ')}`)
  return {
    command,
    options: { title: values.title, bodyFile: values['body-file'], base: values.base, draft: values.draft },
  }
}

function readBody({ file }: { file?: string }) {
  if (!file) return fail('Pass the description with --body-file <file> (pnpm pr:draft writes a skeleton).')
  return readFileSync(file, 'utf8')
}

function checkTitle({ title }: { title?: string }) {
  if (!title) return ['Pass a title with --title "type(scope): headline".']
  const parts = TITLE_PATTERN.exec(title)
  if (!parts) return [`Title "${title}" is not "type(scope)!: headline" (feat, fix, perf, refactor, docs, test, build, ci, chore, revert).`]
  const headline = parts[3] ?? ''
  return headline.length > MAX_HEADLINE_LENGTH
    ? [`Title headline is ${headline.length} characters; keep it at ${MAX_HEADLINE_LENGTH} or fewer.`]
    : []
}

function checkBody({ body }: { body: string }) {
  const headings = [...body.matchAll(/^## (.+)$/gm)].map(heading => (heading[1] ?? '').trim())
  const missing = REQUIRED_SECTIONS.filter(section => !headings.includes(section)).map(
    section => `The description has no "## ${section}" section.`,
  )
  const todos = body.includes('TODO') ? ['The description still has a TODO.'] : []
  return [...missing, ...todos, ...checkForUsers({ body })]
}

function checkForUsers({ body }: { body: string }) {
  const section = /^## For users\n([\s\S]*?)(?=^## )/m.exec(body)?.[1]?.trim() ?? ''
  if (section.length > MAX_FOR_USERS_LENGTH) return [`"For users" is ${section.length} characters; keep it at ${MAX_FOR_USERS_LENGTH} or fewer.`]
  if (/`|!\[/.test(section)) return ['"For users" is for people: no code or images.']
  return []
}

function assertCommitted() {
  const status = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()
  if (status) fail('Commit your changes first (the working tree is not clean).')
}

function filesChangedSince({ base }: { base: string }) {
  return gitLines({ args: ['diff', '--name-only', '--diff-filter=d', `origin/${base}...HEAD`] })
}

function filesAddedSince({ base }: { base: string }) {
  return gitLines({ args: ['diff', '--name-only', '--diff-filter=A', `origin/${base}...HEAD`] })
}

function gitLines({ args }: { args: string[] }) {
  return execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean)
}

function runChecks({ changedFiles, addedFiles }: { changedFiles: string[]; addedFiles: string[] }) {
  step({ label: 'Typecheck', command: 'pnpm', args: ['--silent', 'typecheck'] })
  step({ label: 'React Hooks rules', command: 'pnpm', args: ['--silent', 'lint:hooks'] })
  step({ label: 'Build', command: 'pnpm', args: ['--silent', 'build'] })
  step({ label: 'Tests', command: 'pnpm', args: ['--silent', 'test'] })
  // The contract is part of both servers, so a contract change runs their tests too.
  const touches = (folder: string) => changedFiles.some(file => file.startsWith(folder) || file.startsWith('packages/contract/'))
  if (touches('apps/api/')) testPackage({ name: 'api', scripts: ['build', 'test', 'test:e2e'] })
  if (touches('apps/mcp/')) testPackage({ name: 'mcp', scripts: ['test'] })
  scanForSmells({ changedFiles, addedFiles })
}

function testPackage({ name, scripts }: { name: string; scripts: string[] }) {
  for (const script of scripts) {
    step({ label: `${name}: ${script}`, command: 'pnpm', args: ['--silent', '--filter', `@recipes/${name}`, script] })
  }
}

// New files must be clean. Older files a branch touches still carry legacy smells and raw design values until their
// area is rewritten (docs/plans/app-stack.md), so those are listed, not failed.
function scanForSmells({ changedFiles, addedFiles }: { changedFiles: string[]; addedFiles: string[] }) {
  if (addedFiles.length > 0) {
    step({ label: 'No-smell scan (new files)', command: 'bash', args: [SMELL_SCAN, '--', ...addedFiles] })
    step({ label: 'Design tokens (new files)', command: 'node', args: [TOKEN_CHECK, '--', ...addedFiles] })
  }
  const touched = changedFiles.filter(file => !addedFiles.includes(file))
  if (touched.length === 0) return
  const scan = spawnSync('bash', [SMELL_SCAN, '--', ...touched], { encoding: 'utf8' })
  if (scan.status !== 0) console.log(`\nSmells in files this branch touched (not blocking yet):${scan.stdout}`)
  const tokens = spawnSync('node', [TOKEN_CHECK, '--warn', '--', ...touched], { encoding: 'utf8' })
  if (tokens.stdout.trim()) console.log(`\nRaw design values in files this branch touched (not blocking yet):\n${tokens.stdout}`)
}

function createOrUpdatePullRequest({ title, bodyFile, base, draft }: Required<Options>) {
  const existing = spawnSync('gh', ['pr', 'view', '--json', 'number', '--jq', '.number'], { encoding: 'utf8' })
  const number = existing.status === 0 ? existing.stdout.trim() : ''
  if (number) {
    step({ label: `Updating PR #${number}`, command: 'gh', args: ['pr', 'edit', number, '--title', title, '--body-file', bodyFile, '--base', base] })
    return number
  }
  const draftFlag = draft ? ['--draft'] : []
  step({ label: 'Opening the PR', command: 'gh', args: ['pr', 'create', '--title', title, '--body-file', bodyFile, '--base', base, ...draftFlag] })
  return execFileSync('gh', ['pr', 'view', '--json', 'number', '--jq', '.number'], { encoding: 'utf8' }).trim()
}

function step({ label, command, args }: { label: string; command: string; args: string[] }) {
  console.log(`▸ ${label}`)
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.status !== 0) fail(`${label} failed. Fix it and rerun the same command.`)
}

function failOn({ problems }: { problems: string[] }) {
  if (problems.length > 0) fail(problems.join('\n✗ '))
}

function fail(message: string): never {
  console.error(`✗ ${message}`)
  process.exit(1)
}
