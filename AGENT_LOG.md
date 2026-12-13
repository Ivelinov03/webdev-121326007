# Agent log

One entry per agent session, newest at the bottom. Be honest: what went wrong is the useful part.

<!-- Copy this block for each session:

## YYYY-MM-DD · <short title>
- Goal:
- Delegated:
- Checkpoints:
- Went wrong:
- Changed by hand:

-->

## 2026-10-14 · MCP server implementation with Codex
- Goal: Build a JavaScript MCP server without an SDK or framework.
- Delegated: Asked Codex for explanations, code snippets and review; the assistance included protocol handlers and tool logic.
- Checkpoints: Checked stderr/stdout separation, initialization, tool listing and both tools; reached 9/12 self-checks.
- Went wrong: Looking up lecture 99 crashed the server because the missing result was not checked.
- Changed by hand: Entered the supplied code into server.js and ran the commands in Codespaces.

## 2026-10-27 · Error handling and verification with Codex
- Goal: Complete error handling and verify the server.
- Delegated: Asked Codex to explain failures, provide corrections and guide testing and documentation.
- Checkpoints: Reached 10/12, then 12/12 checks; recorded a manual session; passed 12/12 again through npm run --silent mcp.
- Went wrong: Suggested line numbers did not match the editor; used nl -ba to establish the actual line numbers.
- Changed by hand: Applied error-handling changes, added the session transcript, created package.json and configured the mcp script.

## 2026-10-27 · Gemini baseline experiment
- Goal: Check whether an agent selects find_lecture without being told its name.
- Delegated: Asked "What does lecture 7 cover?" with the detailed tool description.
- Checkpoints: Gemini called find_lecture with number 7 and returned the correct lecture; saved session statistics.
- Went wrong: Google sign-in returned to API-key setup, so used an API key. The initial Auto request stalled and was cancelled; switching to gemini-3.5-flash-lite worked.
- Changed by hand: Selected the authentication method and model; no server code was changed during this session.

## 2026-10-27 · Gemini description experiment
- Goal: Compare tool selection after making the description less specific.
- Delegated: Asked the same question in a new session using gemini-3.5-flash-lite.
- Checkpoints: Gemini again called find_lecture with number 7 and returned the correct result; saved session statistics.
- Went wrong: No failure occurred; the less specific description did not change tool selection in this comparison.
- Changed by hand: Replaced the find_lecture description with "Get information about the course." before starting the session.
## 2026-12-13 · Direct recovery and completion with Codex
- Goal: Repair the transferred project and complete as much of the specified application as possible before the deadline.
- Delegated: User authorized direct implementation, dependency/authentication/MCP work, tests and packaging without per-file questions. No subagents were used.
- Changes: Fixed environment/import ordering and PostgreSQL test sessions; implemented booking/staff services, Google linking and JWT validation, Gemini fallback, authenticated MCP tokens/tools, responsive UI, Docker setup and CI database/browser preparation.
- Evidence: 30 tests passed in the full coverage run, 100% service coverage, 87.97% overall lines and 86.22% branches. Chrome tests cover three widths, keyboard flow and four states. Original MCP check 12/12; Exercise 2 structure 32/32.
- Went wrong: Initial test fixture accumulated staff-created labs between runs; isolated-test reset fixed repeatability. Browser keyboard date entry needed native segment navigation. Existing ESM import order had caused the original cookie/CSRF failures. None of the development database data was deleted to fix tests.
- Limits: Real provider keys and a public deployment were absent. Docker/CI execution and peer review remain unverified. No successful live model call, peer review or Git history has been fabricated.
- Human changes: No additional manual code edits were requested during this direct implementation.
