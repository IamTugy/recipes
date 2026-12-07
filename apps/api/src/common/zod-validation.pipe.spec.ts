import { BadRequestException } from '@nestjs/common'
import { recipeDraftInputSchema } from '@recipes/contract'
import { ZodValidationPipe } from './zod-validation.pipe'

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(recipeDraftInputSchema)

  it('returns the parsed body, without unknown fields', () => {
    expect(pipe.transform({ title: 'Soup', kosherType: 'parve', ownerId: 'x' })).toEqual({ title: 'Soup', kosherType: 'parve' })
  })

  it('refuses an invalid body with the field that failed', () => {
    expect(() => pipe.transform({ title: '' })).toThrow(BadRequestException)
    try {
      pipe.transform({ title: 'Soup', difficulty: 'impossible' })
    } catch (error) {
      expect((error as BadRequestException).getResponse()).toMatchObject({ statusCode: 400, message: [expect.stringContaining('difficulty')] })
    }
  })
})
