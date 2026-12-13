# UI verification

- [x] Shared color, spacing, typography and radius tokens.
  - how I checked: `public/style.css` defines the common palette and spacing variables; forms/cards/navigation use the shared stylesheet.
- [x] Responsive at 380, 768 and 1280 pixels.
  - how I checked: browser assertions compare scrollWidth with innerWidth; screenshots were inspected at mobile and desktop widths.
- [x] Space is reserved for loading lists.
  - how I checked: minimum heights are set for card grids and recommendation panels. This reduces layout shifts; zero CLS is not claimed.
- [x] Loading state.
  - how I checked: delayed responses show Loading labs and Finding a lab, captured by browser tests.
- [x] Empty state.
  - how I checked: empty lab responses display a useful message; booking/slot lists have their own empty messages.
- [x] Error state.
  - how I checked: simulated 503 and real incorrect-password/provider-unavailable responses display readable text.
- [x] Success state.
  - how I checked: real bookings appear in My bookings; cancellation updates the list; staff creation confirms success.
- [x] Main flow works using only the keyboard.
  - how I checked: a dedicated Chromium test uses Tab, typing, arrow keys and Enter to sign in, select a future date, book and sign out. No click/focus shortcut is used in that test.
- [x] Visible focus.
  - how I checked: `:focus-visible` uses a contrasting three-pixel outline with offset.
- [x] Text contrast at least 4.5:1 for the design palette.
  - how I checked: `node scripts/check-contrast.js` implements WCAG relative luminance. Measured ratios: ink/paper 13.68, muted/paper 5.96, white/accent 6.41, accent/pale 5.52, error/white 7.35, welcome body 8.64. This is a palette check, not a full accessibility audit.
- [x] Every input is labelled.
  - how I checked: HTML labels target the corresponding IDs, including generated-token output, date and workstation controls.
- [x] Real page titles and lang=en.
  - how I checked: both views include title, lang and viewport metadata.
- [x] Buttons have at least 44px height.
  - how I checked: common button rule sets min-height:44px.
- [x] Recommendation progress is visible.
  - how I checked: delayed recommendation response screenshot and browser assertion.
- [x] Recommendation failure keeps labs usable.
  - how I checked: browser tests continue from missing-key fallback into a successful booking.
- [x] Recommendation is distinguished from stored facts.
  - how I checked: form says Suggest a lab and explains the provider transfer; output renders only the selected lab's database details.
- [x] Light-only design is intentional.
  - how I checked: chose a single tested high-contrast palette to reduce scope. Dark mode is not implemented.

## Evidence

![Mobile labs](evidence/labs-380.png)
![Desktop labs](evidence/labs-1280.png)
![Loading](evidence/state-loading.png)
![Empty](evidence/state-empty.png)
![Error](evidence/state-error.png)
![Success](evidence/state-success.png)
![Recommendation thinking](evidence/recommendation-thinking.png)
![Recommendation unavailable](evidence/recommendation-fallback.png)

The state screenshots include simulated failure/delay responses; they are not claims of a live Gemini call. Browser tests and local screenshots are dated 2026-12-13. Manual screen-reader testing and a full accessibility audit remain unperformed.
