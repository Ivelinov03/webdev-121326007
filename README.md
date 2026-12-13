# Lab Booking

Работещо приложение за резервиране на университетски лабораторни работни места. Node.js 22.9+, Express, PostgreSQL, обикновени HTML/CSS/JavaScript.

## Най-бързо стартиране в Codespaces

Качи получения `lab-booking-ready.tar.gz` в основната папка на проекта и изпълни:

```bash
tar -xzf lab-booking-ready.tar.gz
npm ci
npm run setup
```

Скриптът създава отделна PostgreSQL база чрез Docker Compose, генерира случайни локални пароли, прилага миграциите, добавя примерните данни и стартира приложението. Не изтрива стария контейнер `postgres-lab-booking` или неговите данни. Използва порт 5433 за новата база и порт 3000 за приложението. При вече съществуващ `.env` го запазва.

Отвори **Ports → 3000 → Open in Browser**. Порт 5432/5433 е база данни, не уеб страница.

За вход отвори локалния файл `.local-credentials.txt`: има отделни данни за `student@example.test` и `staff@example.test`. Този файл и `.env` са изключени от Git. Не ги качвай в хранилището.

Първото Docker изграждане може да отнеме няколко минути. Проверка:

```bash
docker compose ps
docker compose logs --tail=40 app
```

Не изпълнявай `docker compose down -v`: това би изтрило новата база.

## Съществуващ PostgreSQL / без Docker

Задай променливите от `.env.example` с реалните си стойности. Не използвай примерните заместители като пароли. Създай отделни бази `lab_booking` и `lab_booking_test`, след което:

```bash
npm ci
npm run db:migrate
npm run db:seed
npm start
```

`DATABASE_URL` трябва да сочи към базата за приложението. Тестовете заменят само името на базата с `lab_booking_test` и проверяват `current_database()` преди записите. Средата има предимство пред `.env`; ако в стария терминал има остарели exports, отвори чист терминал или ги коригирай.

## Проверки

```bash
npm test
npx playwright install --with-deps chromium
npm run test:ui
npm run coverage
node scripts/check-contrast.js
node mcp-server/check.mjs -- node mcp-server/server.js
node checks/ex2.mjs
```

За Windows тестовете използват инсталиран Chrome. Друг път може да се зададе с `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. На Linux се използва Chromium от Playwright. Покритието включва сървъра, данните, миграционните скриптове, услугите, маршрутите, MCP и JavaScript от истинските браузърни тестове. Праговете са 100% за редове/разклонения/функции в `services/` и минимум 80% общо за редове и разклонения.

Последна пълна локална проверка: **30/30 теста**, **87.97% редове**, **86.22% разклонения**, **100% service слой**. Подробности: `docs/evidence/verification.txt` и `READINESS.md`.

## Какво има

- Локален вход със salted scrypt; PostgreSQL сесии, CSRF, смяна на session ID при вход и обезсилване при изход.
- Лаборатории, работни места и бъдещи едночасови резервации, интерпретирани в Europe/Sofia.
- Конкурентни заявки са защитени с PostgreSQL UNIQUE ограничение.
- Студентите отменят само собствени бъдещи резервации. Служителите създават лаборатории/работни места и виждат всички резервации.
- Google authorization code, state, PKCE и проверен ID token. Изрично свързване със съществуващ акаунт.
- Gemini препоръки с 10-секунден timeout и проверка на избраната лаборатория. Няма автоматично резервиране.
- Четири MCP инструмента използват същите бизнес правила. Двата оригинални инструмента за лекции са запазени.
- Responsive UI, клавиатурна навигация, четими грешки и документирани състояния.

## Google и Gemini

Google изисква `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PUBLIC_URL` и разрешен redirect URI **`PUBLIC_URL/auth/google/callback`** в Google Cloud. При Testing режим акаунтът трябва да е разрешен тестов потребител. За съществуващ локален акаунт първо влез с парола, после Account → Link Google account.

Gemini изисква `GEMINI_API_KEY` и `GEMINI_MODEL` с достъпен за твоя акаунт модел. Няма измислен „потвърден“ модел: архивът не съдържаше ключ и реално извикване не е извършено. Без ключ приложението продължава да работи и показва предвиденото съобщение за недостъпни препоръки.

След промяна на `.env` при Docker: `docker compose up -d --force-recreate app`.

## MCP

Влез като студент → Account → Create MCP token. Копирай токена в променлива `MCP_TOKEN` на процеса, който изпълнява `npm run --silent mcp`. Той изисква същия `DATABASE_URL`. Токенът е валиден до един час, но изходът от уеб акаунта го обезсилва веднага.

Инструменти: `list_free_slots(workstationId,date)`, `my_bookings()`, `book_slot(workstationId,date,hour)`, `cancel_booking(bookingId)`. Подаден от клиента user ID никога не е доказателство за самоличност.

## Публичен адрес и предаване

Локалният адрес не изпълнява изискването за публичен HTTPS deployment. В Codespaces отвори порт 3000 и, ако правилата на акаунта позволяват, направи видимостта Public. Провери адреса от прозорец без вход в GitHub, след което впиши действителния адрес в `course.json`. Codespaces спира при неактивност, затова за постоянен адрес е нужен отделен хостинг.

`Dockerfile` и `compose.yaml` са подготвени. Docker build и GitHub CI не са изпълнени на тази машина; локално приложението е тествано директно с Node и PostgreSQL. Виж `READINESS.md` за оставащите външни проверки и `DEFENSE.md` за подготовката за защита.
