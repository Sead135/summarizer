import { z } from 'zod';

const MAX_TEXT_LENGTH = 50_000;

export const summarizeRequestSchema = z
  .object({
    text: z.string({
      required_error: 'Введите текст встречи.',
      invalid_type_error: 'Введите текст встречи.',
    }),
  })
  .superRefine((data, ctx) => {
    const len = data.text.trim().length;
    if (len < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Введите текст встречи.',
      });
      return;
    }
    if (len > MAX_TEXT_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Текст слишком длинный: максимум 50 000 символов.',
      });
    }
  });

export type SummarizeRequest = z.infer<typeof summarizeRequestSchema>;
