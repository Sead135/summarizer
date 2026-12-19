import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from './config/env.schema';
import { createNestExpressApp } from './nest-app';

const envPath = resolve(__dirname, '../.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

async function bootstrap(): Promise<void> {
  const { PORT: port } = parseEnv();
  const expressApp = await createNestExpressApp();

  expressApp.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}/api`);
  });
}

void bootstrap();
