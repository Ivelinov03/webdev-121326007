# Usage

One row per agent session. In Gemini CLI, type `/stats` before you quit and copy the input and output tokens. Copilot shows credits instead of tokens: write those in the credits column. The free tier charges nothing, so record what the session **would cost at the provider's published list price**, and note once below the table which price list you used. Leave the cost empty for rows that only show credits.

| Date | Tool | Input tokens | Cache reads | Output tokens | Credits (if no tokens) | List-price cost |
|---|---|---|---|---|---|---|
| 2026-10-14 | Codex — implementation assistance | N/A | N/A | N/A | N/A | N/A |
| 2026-10-27 | Codex — debugging and verification | N/A | N/A | N/A | N/A | N/A |
| 2026-10-27 | Gemini CLI — baseline experiment | 24104 | 0 | 82 | | ~$0.007436 |
| 2026-10-27 | Gemini CLI — vague-description experiment | 25325 | 10145 | 56 | | ~$0.004998 |

Pricing source: https://ai.google.dev/gemini-api/docs/pricing
Checked on 2026-10-27. Gemini 3.5 Flash-Lite Standard prices per
1 million tokens: $0.30 input, $0.03 cached input, $2.50 output.

Estimated cost = ((input tokens - cache reads) * 0.30
+ cache reads * 0.03 + output tokens * 2.50) / 1000000.
This assumes Cache Reads are included in Input Tokens.
These are list-price estimates, not actual billed amounts.

Codex usage is marked N/A because measured token counts were not
available for these sessions; N/A does not mean zero usage.

The baseline session includes the initial cancelled Auto attempt.
Gemini 3.8 Flash reported zero tokens for that attempt.
The main and utility rows in Gemini statistics are breakdowns,
not additional usage.
## 2026-12-13 direct implementation

| Date | Tool | Input tokens | Cache reads | Output tokens | Credits (if no tokens) | List-price cost |
|---|---|---|---|---|---|---|
| 2026-12-13 | Codex desktop — recovery, implementation and local verification | N/A | N/A | N/A | N/A | N/A |

Exact usage and billing measurements were not available to the agent. N/A does not mean zero. No real Gemini application call was made in this session; provider behavior was simulated in tests.
