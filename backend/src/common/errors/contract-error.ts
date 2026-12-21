import { HttpException } from '@nestjs/common';
import { AppError } from './app-error';
import { ErrorCode, DEFAULT_ERROR_MESSAGES } from './error-codes';

export type ContractErrorBody = {
  error: { code: ErrorCode; message: string };
};

export function toContractError(exception: unknown): {
  statusCode: number;
  body: ContractErrorBody;
} {
  if (exception instanceof AppError) {
    return {
      statusCode: exception.statusCode,
      body: {
        error: { code: exception.code, message: exception.message },
      },
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const code = httpStatusToCode(status);
    const message = httpExceptionMessage(
      exception.getResponse(),
      DEFAULT_ERROR_MESSAGES[code],
    );
    return {
      statusCode: status,
      body: { error: { code, message } },
    };
  }

  return {
    statusCode: 500,
    body: {
      error: {
        code: ErrorCode.INTERNAL_ERROR,
        message: DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR,
      },
    },
  };
}

const HTTP_STATUS_TO_CODE: Record<number, ErrorCode> = {
  400: ErrorCode.VALIDATION_ERROR,
  404: ErrorCode.JOB_NOT_FOUND,
  413: ErrorCode.PAYLOAD_TOO_LARGE,
  429: ErrorCode.RATE_LIMITED,
  502: ErrorCode.LLM_ERROR,
  503: ErrorCode.LLM_UNAVAILABLE,
  504: ErrorCode.LLM_TIMEOUT,
};

function httpStatusToCode(status: number): ErrorCode {
  return (
    HTTP_STATUS_TO_CODE[status] ??
    (status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.VALIDATION_ERROR)
  );
}

function httpExceptionMessage(raw: string | object, fallback: string) {
  if (typeof raw === 'string') {
    return raw;
  }
  const withErrorMessage =
    typeof raw === 'object' && raw !== null && 'message' in raw;
  if (withErrorMessage && typeof raw.message === 'string') {
    return raw.message;
  }
  return fallback;
}
