import { type ArgumentMetadata, type PipeTransform } from '@nestjs/common';
import type { ZodSchema } from 'zod';
import { AppError } from '../errors/app-error';
import { ErrorCode } from '../errors/error-codes';

export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    void metadata;
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        400,
        this.firstIssueMessage(result.error),
      );
    }
    return result.data;
  }

  private firstIssueMessage(error: { issues: { message: string }[] }): string {
    const issue = error.issues[0];
    return issue?.message ?? 'Введите текст встречи.';
  }
}
