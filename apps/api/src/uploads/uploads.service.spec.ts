import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { UploadsService } from './uploads.service'

const mockS3Send = jest.fn().mockResolvedValue({})

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://r2.example.com/signed-put-url'),
}))

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({ send: mockS3Send })),
  PutObjectCommand: jest.fn().mockImplementation(input => input),
}))

describe('UploadsService', () => {
  async function makeService() {
    const config = {
      get: jest.fn((key: string) => ({
        R2_BUCKET: 'recipes-assets',
        R2_PUBLIC_URL: 'https://recipes-assets.tugy.dev',
        R2_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
        R2_ACCESS_KEY_ID: 'key',
        R2_SECRET_ACCESS_KEY: 'secret',
      })[key]),
    }
    const moduleRef = await Test.createTestingModule({
      providers: [
        UploadsService,
        { provide: ConfigService, useValue: config },
      ],
    }).compile()
    return moduleRef.get(UploadsService)
  }

  it('returns a signed upload URL and a public URL under reviews/<slug>/ by default', async () => {
    const service = await makeService()
    const result = await service.presignPhotoUpload('tomato-soup', 'image/jpeg')

    expect(result.uploadUrl).toBe('https://r2.example.com/signed-put-url')
    expect(result.publicUrl).toMatch(/^https:\/\/recipes-assets\.tugy\.dev\/reviews\/tomato-soup\/[^/]+\.jpg$/)
  })

  it('uses the recipes/<slug>/ folder when purpose is "recipe"', async () => {
    const service = await makeService()
    const result = await service.presignPhotoUpload('tomato-soup', 'image/jpeg', 'recipe')

    expect(result.publicUrl).toMatch(/^https:\/\/recipes-assets\.tugy\.dev\/recipes\/tomato-soup\/[^/]+\.jpg$/)
  })

  it('uses the feature-requests/<slug>/ folder when purpose is "feature-request"', async () => {
    const service = await makeService()
    const result = await service.presignPhotoUpload('new-123', 'image/jpeg', 'feature-request')

    expect(result.publicUrl).toMatch(/^https:\/\/recipes-assets\.tugy\.dev\/feature-requests\/new-123\/[^/]+\.jpg$/)
  })

  it('maps content types to the correct file extension', async () => {
    const service = await makeService()
    const png = await service.presignPhotoUpload('tomato-soup', 'image/png')
    const webp = await service.presignPhotoUpload('tomato-soup', 'image/webp')

    expect(png.publicUrl).toMatch(/\.png$/)
    expect(webp.publicUrl).toMatch(/\.webp$/)
  })
})
