/** Error codes from docs/API_CONTRACT.md */
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  LLM_ERROR: 'LLM_ERROR',
  LLM_UNAVAILABLE: 'LLM_UNAVAILABLE',
  LLM_TIMEOUT: 'LLM_TIMEOUT',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  JOB_NOT_FOUND: 'JOB_NOT_FOUND',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const DEFAULT_ERROR_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Введите текст встречи.',
  PAYLOAD_TOO_LARGE: 'Слишком большой запрос.',
  RATE_LIMITED: 'Слишком много запросов. Попробуйте через минуту.',
  LLM_ERROR: 'Не удалось обработать текст. Попробуйте ещё раз.',
  LLM_UNAVAILABLE: 'Сервис обработки временно недоступен. Попробуйте позже.',
  LLM_TIMEOUT: 'Обработка заняла слишком много времени. Попробуйте ещё раз.',
  INTERNAL_ERROR: 'Что-то пошло не так. Попробуйте ещё раз.',
  JOB_NOT_FOUND: 'Задача не найдена.',
};
