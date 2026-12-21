# Итоги встречи

Одностраничное приложение: вставьте расшифровку созвона или загрузите файл, получите краткое содержание и список задач.

Интерфейс на русском. Результат приходит на языке расшифровки.

## Как пользоваться

1. Откройте страницу.
2. Вставьте текст в поле или нажмите скрепку и загрузите `.txt`, `.md`, `.vtt` или `.srt` (до 1 МБ). Файл читается в браузере и заменяет содержимое поля.
3. Нажмите кнопку обработки.
4. Дождитесь скелетона загрузки. Поле ввода на это время скрыто.
5. Просмотрите **Краткое содержание** и **Задачи**. Результат можно скопировать.
6. Кнопка «Назад» возвращает к пустому полю ввода.

Дополнительно:

- Пустая отправка показывает подсказку «Введите текст встречи.» и запрос не уходит.
- Лимит текста — 50 000 символов. Счётчик появляется с 90% лимита. Сверх лимита кнопка обработки недоступна.
- Для `.vtt` и `.srt` убираются номера реплик, таймкоды и заголовок `WEBVTT`.
- Ошибка файла показывается рядом с загрузкой и пропадает через 10 секунд. Текст в поле при этом сохраняется.
- Ошибка API показывается тостом. Текст остаётся в поле, обработку можно запустить снова.
- Если задач не было, раздел явно об этом сообщает.
- Исполнитель и срок у задачи показываются только если их явно назвали на встрече.
- В правом верхнем углу — переключатель светлой и тёмной темы. Выбор запоминается; если его нет, берётся системная тема.
- Приложение можно установить как PWA. Service worker регистрируется только в production-сборке.

## Публичные URL

Проекты Vercel: `summarize-web` и `summarize-api` (команда `sead135s-projects`).

- Фронтенд: https://summarize-web-mu.vercel.app
- Бэкенд: https://summarize-api.vercel.app
- Health: https://summarize-api.vercel.app/api/health

`summarize-web.vercel.app` занят другим проектом, поэтому production-алиас фронтенда — `summarize-web-mu.vercel.app`.

### Порядок деплоя

```bash
# 1) Переменные бэкенда (Production + Preview) в dashboard Vercel или через CLI:
#    DATABASE_URL, OPENROUTER_API_KEY, OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free,
#    LLM_TIMEOUT_MS=90000, RATE_LIMIT_MAX=10, RATE_LIMIT_WINDOW_SEC=60,
#    ALLOWED_ORIGINS=https://summarize-web-mu.vercel.app

cd backend
vercel --prod --yes

# 2) Переменная фронтенда: VITE_API_URL=https://summarize-api.vercel.app
cd ../frontend
vercel env add VITE_API_URL production
vercel --prod --yes

# 3) Если URL фронтенда изменится, обновить ALLOWED_ORIGINS бэкенда и передеплоить API
```

При CLI-деплое запускайте команды из `backend/` и `frontend/`. Для Git-деплоя задайте Root Directory `backend/` и `frontend/`.

## Стек

| Слой | Технологии |
|------|------------|
| Фронтенд | Vite, React 19, TypeScript, TanStack Query, Tailwind CSS v4, PWA |
| Бэкенд | NestJS (Vercel Function), Zod, Drizzle ORM |
| База | Neon Postgres (кэш, rate limit и очередь задач) |
| LLM | OpenRouter → Nemotron free (`nvidia/nemotron-3-ultra-550b-a55b:free` по умолчанию) |

## Структура репозитория

```
summarize/
  frontend/   React SPA
  backend/    NestJS API
  docs/       SPEC, ARCHITECTURE, API_CONTRACT, DECISIONS, TASKS, QA
  README.md
```

Фронтенд и бэкенд — отдельные npm-проекты. Общего пакета типов нет: контракт описан в `docs/API_CONTRACT.md`.

## Локальный запуск

### Что нужно

- Node.js 22+
- npm
- база Neon (строка подключения)
- ключ OpenRouter с доступом к выбранной модели

### Бэкенд

```bash
cd backend
cp .env.example .env   # заполнить секреты
npm install
npm run db:migrate
npm run start:dev
```

Проверка: `GET http://localhost:3000/api/health` → `{ "status": "ok" }`.

### Фронтенд

```bash
cd frontend
cp .env.example .env   # VITE_API_URL=http://localhost:3000
npm install
npm run dev
```

Откройте `http://localhost:5173` или `http://127.0.0.1:5173`. Оба origin должны быть в `ALLOWED_ORIGINS`.

## Переменные окружения

### Бэкенд (`backend/.env`)

| Имя | Обязательно | По умолчанию | Описание |
|-----|-------------|--------------|----------|
| `DATABASE_URL` | да | — | Строка подключения Neon |
| `OPENROUTER_API_KEY` | да | — | Ключ OpenRouter |
| `OPENROUTER_MODEL` | нет | `nvidia/nemotron-3-ultra-550b-a55b:free` | Slug модели OpenRouter |
| `LLM_TIMEOUT_MS` | нет | `90000` | Общий дедлайн вызова LLM |
| `ALLOWED_ORIGINS` | да | — | Origin фронтенда через запятую |
| `RATE_LIMIT_MAX` | нет | `10` | Запросов за окно с одного IP |
| `RATE_LIMIT_WINDOW_SEC` | нет | `60` | Длина окна rate limit |
| `PORT` | нет | `3000` | Порт локального сервера |

Секреты хранятся только в `.env` и в переменных Vercel. В репозиторий их класть нельзя.

### Фронтенд (`frontend/.env`)

| Имя | Обязательно | Описание |
|-----|-------------|----------|
| `VITE_API_URL` | да | Базовый URL бэкенда, без завершающего `/` |

## Миграции базы

Схема меняется только через Drizzle Kit.

```bash
cd backend
npm run db:generate   # после правки схемы
npm run db:migrate    # применить к DATABASE_URL
```

Миграции нужно выполнить на Neon до деплоя сборки, которой нужны новые таблицы.

В базе хранятся хэш нормализованного текста и JSON-результат. Сама расшифровка не сохраняется.

## Тесты и сборка

```bash
cd backend && npm test && npm run lint && npm run format:check && npm run build
cd frontend && npm test && npm run lint && npm run format:check && npm run build
```

Форматирование: `npm run format` в `backend/` или `frontend/`.

Локальный preview фронтенда: `cd frontend && npm run preview`.

## API

- `POST /api/summarize` — cache hit: `200 { summary, tasks[], cached }`; иначе `202 { jobId, status: "queued" }`
- `GET /api/summarize/jobs/:jobId` — статус задачи; при `done` — результат, при `failed` — ошибка
- `GET /api/health` — `{ "status": "ok" }`
- Ошибки: `{ "error": { "code", "message" } }`, сообщения для пользователя на русском

Поле `cached` приходит в ответе API. В интерфейсе бейдж кэша не показывается.

Полный контракт: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

## Технические решения

Подробности: [`docs/DECISIONS.md`](docs/DECISIONS.md).

- Ключ кэша = `sha256(normalizedText + model + PROMPT_VERSION)`. Текст расшифровки не хранится.
- Rate limit живёт в Postgres. Если база недоступна, запрос пропускается (fail-open).
- CORS allowlist закрывает вызовы из чужих сайтов в браузере. Защита от злоупотреблений: лимит размера, rate limit и таймаут LLM.
- Загрузка файла (`.txt` / `.md` / `.vtt` / `.srt`) только на клиенте.
- Тема применяется inline-скриптом в `index.html` до первой отрисовки, чтобы не мигал светлый фон.

## Ограничения

- По умолчанию используется бесплатная `nvidia/nemotron-3-ultra-550b-a55b:free`. У free-моделей OpenRouter есть лимиты (около 20 запросов в минуту и 50 в сутки) и возможны временные 429 от провайдера. Платную модель можно включить через `OPENROUTER_MODEL`, например `deepseek/deepseek-chat`.
- Провайдер может логировать промпты. Чувствительные расшифровки лучше не отправлять.
- CORS закрывает чужие сайты в браузере. `curl` и скрипты всё ещё могут вызвать API, их ограничивает rate limit.
- Rate limit при ошибке базы работает fail-open.
- Поддерживаются только текстовые форматы. `.docx`, `.pdf` и аудио не разбираются.
- Нет авторизации, истории, стриминга и экспорта файла.
- Исходный текст встречи на сервере не сохраняется, истории прошлых саммари нет.

## Что можно сделать дальше

- Отдельная ветка Neon на каждое окружение
- Более жёсткая защита API (ключи или авторизация)
- Стриминг ответа
- Переключатель модели в интерфейсе
- Набор проверок на prompt injection

## Документация

Документы в `docs/` сейчас на английском.

| Документ | Зачем |
|----------|--------|
| [`docs/SPEC.md`](docs/SPEC.md) | Требования к продукту |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Архитектура |
| [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) | HTTP-контракт |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Архитектурные решения |
| [`docs/TASKS.md`](docs/TASKS.md) | Чеклист поставки |
| [`docs/QA_SCENARIOS.md`](docs/QA_SCENARIOS.md) | Сценарии проверки |
| [`backend/README.md`](backend/README.md) | Кратко про локальный запуск API |
