# Live verification — 2026-12-14

Public URL:
https://sturdy-space-cod-g466p6rpgv4rfwqjr-3000.app.github.dev

Verified manually by the project owner:
- Public access in an incognito browser.
- GET /health returns {"status":"ok"}.
- Local student and staff sign-in.
- Creating and cancelling a booking.
- Staff Management screen is available.
- Real Gemini recommendation using gemini-3.5-flash-lite:
  "I need GPUs and robotic arms for a computer vision project."
  returned AI & Robotics Lab.
- Real Google sign-in displays the user's Google email.
- After logout and another Google sign-in, the booking remains
  attached to the same account and can be cancelled.

GitHub Actions passed for implementation commit 8a79755:
test, coverage, mcp, spec.

Remaining limitations:
- The public URL depends on the Codespace remaining running.
- Explicit local-to-Google account linking was manually verified: unlinked Google sign-in requested local authentication; linking then succeeded. The account retained ID 9 and the student role, both login methods are enabled, and three bookings persisted after logout and Google sign-in.
- Real Gemini usage measured: 120 input tokens, 7 output tokens, 0 cached/thinking tokens. Estimated standard paid cost: $0.0000535. Evidence: docs/evidence/model-usage.json; this is not a billing receipt.
- Course peer review and its required Git evidence remain separate.

These observations update the earlier local-only verification
status in README.md, SPEC.md and READINESS.md.
No credentials are included in this report.
