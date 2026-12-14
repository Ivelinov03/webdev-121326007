# Readiness report — 2026-12-13

## Live URL

No public deployment has been verified. `course.json.liveUrl` remains empty intentionally. A local demo answers at http://localhost:3000 and `/health` returns `{"status":"ok"}`. This is not a public HTTPS deployment. How I checked: HTTP health request against the running demo, separate from the test database.

Docker Compose and a production Dockerfile are provided. Local execution was verified with Node and PostgreSQL 17, not Docker. CI now has PostgreSQL and Chromium setup but no GitHub run has been observed. Do not describe a proposed deployment as live.

## Environment variables

| Variable | Purpose | Required |
|---|---|---|
| DATABASE_URL | PostgreSQL application database | Yes |
| SESSION_SECRET | Session cookie signing secret | Yes |
| SEED_STUDENT_PASSWORD | Seed student password; hashed before storage | For seeding |
| SEED_STAFF_PASSWORD | Seed staff password; hashed before storage | For seeding |
| POSTGRES_PASSWORD | Separate Docker database password | Docker setup |
| PORT | HTTP port, default 3000 | No |
| PUBLIC_URL | Canonical URL, OAuth redirect and HTTPS cookie policy | Google/HTTPS |
| GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET | OAuth credentials | Google feature |
| GEMINI_API_KEY / GEMINI_MODEL | Provider credentials and exact model identifier | Recommendations |
| MCP_TOKEN | Short-lived token tied to a valid student session | MCP project tools |
| PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH | Optional browser executable override | No |

No real secrets are shipped. Generated `.env` and `.local-credentials.txt` are local-only and excluded from Git, Docker build context and delivery archive.

## Verification

How I checked: `npm run coverage` ran 30 passing tests, 0 failures, including six Chromium browser tests. Overall: 87.97% lines/statements, 86.22% branches, 81.31% functions. Service layer: 100% lines, branches and functions. Both gates passed. `node mcp-server/check.mjs -- node mcp-server/server.js`: 12/12. `node checks/ex2.mjs`: 32/32. npm dependency audit after patched transitive dependency overrides: 0 known vulnerabilities at verification time.

Coverage includes application JavaScript in server, routes, services, data, database runners, MCP and browser. Browser V8 coverage is merged into c8. Excluded: dependencies, tests, course checking scripts, operational setup/measurement scripts, HTML/CSS and SQL (not instrumentable as JavaScript). SQL behavior is exercised against real PostgreSQL. No application rule was excluded to pass a gate. Coverage does not establish production reliability or provider interoperability.

See `docs/evidence/verification.txt`, `docs/evidence/coverage-summary.json` and the screenshots.

## Failure behavior

Invalid credentials: 401. Missing session: 401 or redirect for pages. Wrong role/owner: 403. Invalid CSRF: 403. Duplicate reservation: 409 with the specified message. Past cancellation: 409. Invalid input: 400. Unexpected internal errors are generic. Health check fails with 503 when the database is unavailable.

Google cancellation or invalid state redirects to a readable error on the account/sign-in screen. Missing Google configuration reports unavailable. Model failures return a deterministic fallback without disabling lab browsing. Frontend errors appear in status regions; buttons are re-enabled.

## Four states

How I checked: browser tests intercepted lab responses to exercise loading, empty and error states, then restored the real backend for success. Screenshots: `state-loading.png`, `state-empty.png`, `state-error.png`, `state-success.png`. Recommendation progress/fallback screenshots use a delayed simulated provider response; real missing-key fallback is also covered by browser tests.

## Request waterfall

Initial protected screen loads HTML, local CSS and local JavaScript, then `/api/me`, then `/api/labs`. There are no CDN fonts, external images or external frontend scripts. A booking uses `/api/csrf-token` if needed, POST `/api/bookings`, then GET `/api/slots` to refresh availability. PostgreSQL session middleware and current-user lookup run before protected handlers. How I checked: the browser's successful request flow and source in `public/app.js`; no production latency measurement is claimed.

## Security

How I checked: integration tests cover session regeneration, logout revocation, protected page bypass attempts, CSRF, ownership, staff authorization and concurrent conflicts. SQL uses parameters. Google JWT tests verify issuer/audience/signature/nonce against a simulated signed provider identity; state, expiration and PKCE parameters are also checked. User-visible lab/model content uses textContent, not HTML injection. CSP, no-sniff and no-referrer headers are set. HTTPS deployment enables Secure cookies; local tests use HTTP cookies. Session storage is PostgreSQL in tests and application alike.

MCP tokens are random, hashed at rest, expire after one hour and reference the current session with ON DELETE CASCADE. Caller-supplied user IDs do not authorize actions. Secrets and session/CSRF tokens are no longer logged.

## Model feature

The application sends only the submitted task description and the lab IDs, names and equipment to the third-party Gemini provider. Account details and booking history do not leave the application. The UI discloses the transfer before submission. The application validates the returned ID and displays stored details. Recommendations never create bookings.

Missing key/model, malformed output, unknown ID, timeout, provider down/429 all yield the specified fallback. How I checked: injected clients and mocked HTTP responses, including a real timer timeout. No actual provider call was made and no model identifier has been verified against a real account. Per-call cost is therefore unmeasured; token usage and the selected model's current input/output prices must be recorded after a real call. Do not reuse the earlier Gemini CLI usage price as the application's measured cost.

Implementation references: https://ai.google.dev/gemini-api/docs/structured-output and https://developers.google.com/identity/openid-connect/openid-connect .

## MCP in production

Six tools: two original lecture tools plus four booking tools. A project call is allowed only with a valid student session resolved from MCP_TOKEN. Missing, expired, logged-out and staff credentials are rejected. HTTP and MCP call the same booking service. How I checked: service tests, real database integration tests and a child-process JSON-RPC transport test, plus the original 12 protocol checks. Real assistant integration with the new booking tools remains to be demonstrated in the user's Codespace.

## Known gaps, ranked by risk

1. Public HTTPS deployment and externally accessible `/health` are not verified; course live URL is empty.
2. Google Cloud client/redirect URI and a real Gemini model/key are not available in the transfer. Real provider sign-in/linking, one real recommendation and its cost remain unverified.
3. Docker image/Compose startup and GitHub CI are prepared but not executed here. Node/PostgreSQL runtime and Chrome tests passed locally.
4. Exercise 5 peer review, partner findings/replies and genuine test-before-fix Git history cannot be manufactured from this archive. There is no `.git` history in the supplied archive.
5. The app has no distributed rate limiter, password-reset flow or operational monitoring. Those are limitations, not implemented features. scrypt is synchronous and can block the Node event loop under high login load.
6. Authentication sessions store a user snapshot, refreshed from the database on HTTP requests; Google linking repeats checks inside a transaction in the data layer. This is a deliberate atomicity measure but an imperfect separation of all account rules from data access.

## Updated live evidence — 2026-12-14

Public HTTPS access, local and Google sign-in, persistent bookings,
and a real Gemini recommendation were verified by the project owner.
GitHub CI and the Docker-backed Codespaces application ran successfully.
These observations supersede the earlier local-only verification status.

Verified model: gemini-3.5-flash-lite.
Measured request: 120 input tokens, 7 output tokens, no cached or
thinking tokens. Estimated standard paid cost: $0.0000535.
This is a list-price estimate, not actual billing.
Evidence: docs/LIVE-VERIFICATION.md and docs/evidence/model-usage.json.

Explicit local-account linking to Google is now manually verified. The account retained ID 9 and its student role; both login methods work and three bookings persisted after logout and Google sign-in. See docs/LIVE-VERIFICATION.md.
The public address still depends on the Codespace being running.
