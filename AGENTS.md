# Instructions for the agent

Read this file and SPEC.md at the start of every session.
Keep both accurate as the project changes.

## Project
Lab Booking lets students book university lab workstations and staff manage labs and workstations.
SPEC.md defines the scope and acceptance criteria. Build only what it specifies.

## Commands
Verified locally:
- Install dependencies: npm ci (Node 22.9+).
- Run application: npm start; reads optional .env. Local /health returns 200.
- Backend/unit tests: npm test.
- Browser tests: npm run test:ui; Chrome on Windows or npx playwright install --with-deps chromium on Linux.
- Full coverage: npm run coverage; includes browser coverage. 100% service lines/branches/functions, at least 80% overall lines/branches.
- Database: npm run db:migrate; npm run db:seed.
- MCP: npm run --silent mcp; node mcp-server/check.mjs -- node mcp-server/server.js (12/12).
- Structure: node checks/ex2.mjs (32/32).
- Contrast: node scripts/check-contrast.js.

Tests require an existing lab_booking_test database on the same PostgreSQL server. They verify the database name before fixture writes; never point test setup at development tables. Application modules must be dynamically imported after test environment initialization.

Prepared, not locally executed: npm run setup (Docker Compose), Docker build and updated GitHub CI. The supplied archive has no .git history. Do not invent commits or a live URL. Read READINESS.md for external verification gaps.

Last complete suite: 30/30 passing; 87.97% lines, 86.22% branches overall; 100% services. See docs/evidence/verification.txt.

## Conventions
- Use Node.js, Express, PostgreSQL and plain HTML, CSS and JavaScript.
- Use CommonJS: require and module.exports.
- routes/ contains HTTP handlers and session middleware.
- services/ contains business rules and authorization.
- data/ contains database access and parameterized SQL.
- db/ contains numbered migrations, their runner and seed scripts.
- public/ contains frontend assets.
- mcp-server/ contains the existing protocol loop and tool adapters.
- tests/ contains automated tests.
- HTTP errors use a consistent JSON shape: {"error": "Readable message"}.
- Never expose stack traces, passwords, hashes or secrets in client responses.
- Keep changes small enough to inspect and test.

## Layers
HTTP route → service → data access → PostgreSQL.
MCP tool → the same service → data access → PostgreSQL.

Services receive an authenticated user and ordinary arguments.
They must not depend on Express request/response objects or MCP messages.
Ownership and role checks belong in services.
Only the data layer and database migration files contain SQL.
Seed scripts call the data layer.
Protected pages must not be accessible through an unguarded static-file route.

## Database
- Every schema change is a numbered migration.
- Track applied migrations and do not silently rerun them.
- Never rewrite an already-applied migration.
- Enforce booking uniqueness in PostgreSQL, including concurrent requests.
- Use transactions where multiple writes must succeed or fail together.
- Seed scripts must be repeatable without creating duplicate records.
- Seed passwords come from SEED_STUDENT_PASSWORD and SEED_STAFF_PASSWORD.
- Validate required variables before making changes.
- Never use hard-coded fallback passwords.
- Use a separate test database. Never clear development or production data to run tests.
- Do not delete containers or volumes as a first response to a connection error.

## Authentication
Follow the Auth section of SPEC.md.
- Store salted scrypt hashes and compare derived keys safely.
- Keep sessions server-side in PostgreSQL.
- Regenerate the session after sign-in and invalidate it on logout.
- Use HttpOnly cookies, SameSite protection and Secure cookies on HTTPS.
- Protect state-changing browser requests against CSRF.
- Validate Google state, PKCE and provider identity.
- Require verified matching email and authenticated explicit account linking.
- Never let public registration or request parameters assign staff privileges.

## The model feature
- Keep the Gemini provider implementation in services/labRecommendation.js.
- Read GEMINI_API_KEY and GEMINI_MODEL from the environment.
- Record the actual verified model identifier in SPEC.md before delivery.
- Use a 10-second timeout and the deterministic fallback from SPEC.md.
- Validate the returned lab ID against current database records.
- Display stored lab details rather than unchecked model-generated text.
- A recommendation never creates a booking.
- Send only the data described in SPEC.md.
- Never log user descriptions, prompts containing personal data or API keys.
- Automated tests use a fake client and never call the real provider.

## The MCP server
- Preserve the Exercise 1 protocol loop and its two lecture tools.
- Add the project tools specified in SPEC.md.
- Each project tool calls the same service as its HTTP counterpart.
- Resolve MCP_TOKEN to a valid student session.
- Do not treat caller-supplied user IDs as authentication.
- Reject missing, expired or staff credentials for project tools.
- Write only protocol messages to stdout; diagnostics go to stderr.
- Never log tokens or secret values.

## UI
- Follow the UI section of SPEC.md and docs/UI.md.
- Use shared CSS design tokens.
- Verify widths of 380, 768 and 1280 pixels.
- Provide loading, empty, error and success states.
- Use labelled inputs, visible focus and keyboard-operable controls.
- Measure text contrast and record the tool and results.

## Tests and coverage
- Every acceptance criterion has an AC identifier in SPEC.md.
- Each criterion has a meaningful test with that identifier in its title.
- Test authorization, invalid inputs, conflicts and failure paths.
- Include database integration tests and HTTP tests, not only mocked unit tests.
- Test model behavior with a fake client.
- Preserve the existing coverage requirements: 100% of the service layer and at least 80% overall.
- Report line and branch coverage and explain any exclusions.
- Configure the CI coverage gate only after approval.
- Never weaken assertions, hide application code from coverage or disable checks to make a build pass.
- Report actual test results. Structural course checks do not prove the application works.

## Workflow
1. Inspect the current files and git status before editing.
2. Present a short implementation plan and the required dependencies.
3. Build in stages with these checkpoints:
   - Database migrations and seed data verified.
   - Local sign-in and the protected labs list verified.
   - Booking rules and staff operations verified.
   - Google sign-in, model feature and MCP tools verified.
   - UI, coverage and public deployment verified.
4. At each checkpoint, report what changed, what was tested and what remains.
5. Update SPEC.md and this file to match the actual implementation.
6. Record failures honestly; never invent successful checks or experiment results.
7. Before a restart or stopping work, identify uncommitted changes so they can be saved to GitHub with approval.

## Always ask before
- deleting files or folders
- editing a migration that has already run
- installing or removing dependencies
- pushing, tagging or changing CI
- anything that touches secrets or .env
- changing an authentication or authorization rule
- adding, renaming or removing an MCP tool
- changing a coverage threshold
- sending user data to a third-party model

## Never
- commit secrets, passwords, API keys or an OAuth client secret
- weaken or delete a test to make it pass
- lower a coverage threshold or switch off a CI job to make the build green
- add an MCP tool that reaches past the service layer
- log a prompt that contains somebody's personal data