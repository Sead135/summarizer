import { z } from 'zod';
import { AppError } from '../errors/app-error';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const schema = z.object({
    text: z.string().min(1, 'Введите текст встречи.'),
  });
  const pipe = new ZodValidationPipe(schema);

  it('returns parsed value when valid', () => {
    expect(pipe.transform({ text: 'hello' }, { type: 'body' })).toEqual({
      text: 'hello',
    });
  });

  it('throws AppError with VALIDATION_ERROR when invalid', () => {
    let error: unknown;
    try {
      pipe.transform({ text: '' }, { type: 'body' });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      message: 'Введите текст встречи.',
    });
  });
});
