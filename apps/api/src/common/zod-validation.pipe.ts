import { BadRequestException, type PipeTransform } from '@nestjs/common'
import type { z } from 'zod'

// Validates a request body against a schema from @recipes/contract and returns the parsed value (unknown fields
// dropped). Used with `@Body(new ZodValidationPipe(schema))`; it replaces class-validator DTOs endpoint by endpoint.
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value)
    if (result.success) return result.data
    throw new BadRequestException({
      message: result.error.issues.map(issue => `${issue.path.join('.') || 'body'}: ${issue.message}`),
      error: 'Bad Request',
      statusCode: 400,
    })
  }
}
