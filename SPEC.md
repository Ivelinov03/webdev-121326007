# Lab Booking

## Project option
Lab booking.

## Goals
- Students can find available lab workstations, book hourly slots and cancel their own future bookings.
- Staff can add labs and workstations and view all bookings.

## Non-goals
- No payments.
- No email or push notifications.
- No native mobile application.
- No recurring or group bookings.

## Constraints
- Node.js with Express, PostgreSQL, and plain HTML, CSS and JavaScript.
- Use CommonJS consistently and preserve the Exercise 1 MCP server.
- Every database schema change uses a numbered migration.
- Display and interpret booking times in Europe/Sofia.
- Keep secrets in environment variables, never in the repository.
- Publish the application at a working public HTTPS address.

## The model feature
- Model: A Gemini text model, configured through GEMINI_MODEL. Record the exact working model identifier before delivery. Text is sufficient because users describe their requirements in words.
- Input: The user's task description and a list of existing labs with their equipment. No account details, passwords or booking history are sent.
- Output: One lab ID selected from that list. The application validates the ID and displays the lab's stored name and equipment. A recommendation never creates a booking.
- When it fails: If the API key is missing, the request exceeds 10 seconds, the provider fails or rate-limits, or the output is invalid, show "Recommendations are unavailable. Please choose a lab from the list." Keep the normal lab list usable.
- The provider call lives outside HTTP handlers. Automated tests inject a fake client.
- Tell users that submitting a recommendation request sends their description to the provider.

## Auth
- Local: Email and password; store only salted scrypt hashes. Use server-side sessions and an HttpOnly cookie.
- Provider: Google sign-in using an authorization-code flow with state and PKCE.
- Linking: Identify Google users by the verified provider identity. Link an existing local account only through an explicit linking flow while signed in, and require a verified matching Google email. An unlinked Google sign-in matching an existing email must request local sign-in and linking, without creating a duplicate account.
- Both sign-in methods use the same session mechanism and retain the same user ID and role.
- Roles are student and staff. New accounts are students; public requests cannot assign staff privileges.
- Ownership and role checks live in services and apply equally to HTTP and MCP.

## MCP tools
Preserve find_lecture and search_lectures from Exercise 1.
Add these project tools, all calling the same services as the HTTP API:

| Tool | What it does | Who may call it |
| --- | --- | --- |
| list_free_slots | Return future available hourly slots for a workstation and date. | Authenticated students |
| my_bookings | Return the authenticated student's bookings without exposing other users' bookings. | Authenticated students |
| book_slot | Book an available workstation slot for the authenticated student. | Authenticated students |
| cancel_booking | Cancel a future booking owned by the authenticated student. | Booking owner |

The MCP server uses MCP_TOKEN to resolve a valid student session.
It must not accept a user ID supplied by the tool caller as proof of identity.
Missing, expired or staff credentials cannot grant project-tool access.

## UI
- Plain HTML, CSS and JavaScript communicating with a REST API.
- Screens: sign-in/account, lab list and recommendation, workstation slots, My bookings, and staff management.
- Use CSS design tokens for colors, spacing, typography and radii.
- Support widths of 380, 768 and 1280 pixels without horizontal scrolling.
- Each data screen handles loading, empty, error and success states.
- Forms have labels, readable errors and visible keyboard focus.
- The main booking flow works using only a keyboard.
- Text contrast is at least 4.5:1; record the measurement tool and results.
- Recommendations show progress and a readable failure state.

## Architecture
Planned layout:
- routes/: HTTP request handling, sessions and response status codes.
- services/: application rules, ownership and role checks.
- data/: parameterized SQL and database access.
- db/: numbered migrations, migration runner and seed scripts.
- public/: frontend assets; protected pages must not bypass authentication through static serving.
- mcp-server/: protocol handling and calls to shared services.
- tests/: tests named after acceptance criteria.

Actual booking request: public/app.js sends POST /api/bookings; routes/bookingRoutes.js applies CSRF and passes the authenticated user to services/bookingService.js; data/bookingData.js inserts into PostgreSQL. The database UNIQUE constraint rejects a concurrent duplicate and the service translates it to 409. MCP book_slot reaches the same service through services/mcpService.js.

Observed layering limitation: Google account linking repeats identity/account consistency checks within the data transaction to avoid races; these checks are not wholly isolated in the service. Test fixtures also use SQL directly, outside the application request path.

## Acceptance criteria
- [AC-1] A student selects a workstation and date and sees available 60-minute slots starting hourly from 08:00 through 17:00; past slots cannot be booked.
- [AC-2] Booking an available slot creates one row connecting the student, workstation and slot, and shows it in My bookings.
- [AC-3] Two requests for the same workstation and slot create only one booking; the other receives HTTP 409 and "This slot is already booked".
- [AC-4] Cancelling an owned future booking removes it from active bookings and makes its slot available again.
- [AC-5] Cancelling another student's booking returns HTTP 403 and leaves it unchanged.
- [AC-6] Cancelling a booking whose start time has passed returns HTTP 409 and "Only future bookings can be cancelled", without changing it.
- [AC-7] Staff can add a lab with name, location and equipment and a workstation linked to it; both persist and appear in the lists.
- [AC-8] A student requesting lab or workstation creation receives HTTP 403 and creates no row.
- [AC-9] Staff can view all bookings; students see only their own and receive HTTP 403 from the staff-only endpoint.

### Slice 1: sign-in and the labs list
- [AC-10] An unauthenticated visitor to /labs is redirected to /login; /api/labs returns HTTP 401 with no lab data.
- [AC-11] Correct credentials for a seeded account open /labs and display the three seeded labs with names and locations.
- [AC-12] An incorrect password displays "Invalid email or password" and grants no authenticated session.
- [AC-13] Deleting a seeded lab directly from the test database makes it disappear when the lab list reloads.

### Complete project
- [AC-14] A valid model-selected lab ID displays that lab's stored details and creates no booking.
- [AC-15] A missing key, timeout or provider error displays the documented fallback and leaves the lab list usable.
- [AC-16] Malformed model output or an unknown lab ID displays the fallback without displaying unvalidated model text.
- [AC-17] Explicit Google linking with a verified matching email retains the local user's ID, role and bookings; subsequent Google sign-in accesses the same account.
- [AC-18] Google sign-in matching an unlinked local email requests local sign-in and linking; an unverified email cannot link accounts.
- [AC-19] MCP booking enforces the same availability rule as HTTP and cannot create a duplicate booking.
- [AC-20] MCP cancellation rejects another student's booking and leaves it unchanged.
- [AC-21] Logout invalidates the session; subsequent protected API requests return HTTP 401.
- [AC-22] Missing or expired MCP credentials reject project tool calls without reading or changing protected data.

## Traceability
| Criteria | Test file | Verification |
| --- | --- | --- |
| AC-1 through AC-9 | tests/project.test.mjs | Real PostgreSQL and HTTP, including simultaneous booking requests |
| AC-10 through AC-13, AC-21 | tests/authLabs.test.mjs | Sessions, login failures, protected pages and database-driven lab listing |
| AC-14 through AC-16 | tests/services.test.mjs | Injected clients, HTTP adapter responses, timeout and validated output |
| AC-17, AC-18 | tests/project.test.mjs and tests/services.test.mjs | Real account persistence with simulated Google identity; signed JWT validation against simulated provider |
| AC-19, AC-20, AC-22 | tests/project.test.mjs and tests/services.test.mjs | Shared service rules, token expiration/logout and JSON-RPC child process |
| UI and keyboard requirements | tests/ui.browser.mjs | Chrome at 380/768/1280, four states and keyboard-only core flow |

Each acceptance criterion appears in its test title. npm run coverage measures application and browser JavaScript and enforces the unchanged thresholds. Real provider interoperability is a remaining external verification, not implied by the mocked tests.

## Spec vs result
Implemented and locally verified on 2026-12-13: local authentication, PostgreSQL sessions, booking and staff rules, Google OAuth/account-linking logic, Gemini adapter/fallback, six MCP tools and responsive UI. Full coverage run: 30 passing tests; 100% service lines/branches/functions; 87.97% overall lines and 86.22% branches. Evidence is in docs/evidence/verification.txt.

Google and Gemini are verified with simulated provider responses only. No live model identifier or per-call cost is claimed. Public HTTPS deployment, real Google settings/provider calls, Docker/CI execution and the Exercise 5 peer review remain unverified. course.json.liveUrl intentionally remains empty. See READINESS.md.

The initial failure was test setup order: static ESM imports initialized the application before test environment assignment. Tests now set the environment and verify the database before dynamically importing application modules. Sessions use PostgreSQL in both environments; debug token logging and MemoryStore were removed.