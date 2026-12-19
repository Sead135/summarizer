import { NestFactory } from '@nestjs/core';
import {
  ExpressAdapter,
  NestExpressApplication,
} from '@nestjs/platform-express';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { AppModule } from './app.module';
import { APP_CONFIG, type AppConfig } from './config/env.schema';
import { configureCors } from './cors/cors.config';
import { AppError } from './common/errors/app-error';
import { toContractError } from './common/errors/contract-error';
import { ErrorCode } from './common/errors/error-codes';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

export const JSON_BODY_LIMIT = '256kb';

function isEntityTooLarge(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type: string }).type === 'entity.too.large'
  );
}

function isJsonSyntaxError(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  );
}

function jsonErrorMiddleware(
  err: unknown,
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (isEntityTooLarge(err)) {
    next(
      new AppError(ErrorCode.PAYLOAD_TOO_LARGE, 413, 'Слишком большой запрос.'),
    );
    return;
  }
  if (isJsonSyntaxError(err)) {
    next(
      new AppError(
        ErrorCode.VALIDATION_ERROR,
        400,
        'Некорректный формат запроса.',
      ),
    );
    return;
  }
  next(err);
}

export function expressContractErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  const { statusCode, body } = toContractError(err);
  res.status(statusCode).json(body);
}

export function attachBodyParsers(expressApp: Express): void {
  expressApp.use(express.json({ limit: JSON_BODY_LIMIT }));
  expressApp.use(jsonErrorMiddleware);
}

export async function initNestOnExpress(
  nestApp: NestExpressApplication,
  expressApp: Express,
): Promise<void> {
  const config = nestApp.get<AppConfig>(APP_CONFIG);
  configureCors(nestApp, config);
  nestApp.setGlobalPrefix('api');
  nestApp.useGlobalFilters(new HttpExceptionFilter());
  await nestApp.init();
  expressApp.use(expressContractErrorHandler);
}

let cachedExpress: Express | undefined;

export async function createNestExpressApp(): Promise<Express> {
  if (cachedExpress) {
    return cachedExpress;
  }

  const expressApp = express();
  attachBodyParsers(expressApp);

  const nestApp = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(expressApp),
    { bodyParser: false },
  );

  await initNestOnExpress(nestApp, expressApp);

  cachedExpress = expressApp;
  return expressApp;
}
