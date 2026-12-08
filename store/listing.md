# Chrome Web Store listing — ApplyMeter

Upload `release/applymeter-<version>.zip` (`npm run package`).

## Store listing

**Name** (from manifest): ApplyMeter — Job Search Tracker

**Summary** (from manifest, ≤132 chars):
Count job applications, interviews and offers in one click. See your activity and conversion rates. Private, offline, no account.

**Category:** Productivity → Workflow & Planning
**Language:** English

**Description:**

```
Job hunting is a numbers game — ApplyMeter keeps the score.

Count every application, recruiter call, interview and offer with a single
click, and see how your effort turns into results. No spreadsheets, no
sign-up, nothing leaves your browser.

ONE-CLICK COUNTING
• Big "Add one" buttons, or press 1–9 in the popup; − removes the latest
• Pick a quick metric: a global keyboard shortcut adds to it on any page
  (Ctrl+Shift+Y by default)
• Right-click any page to add to any metric
• Optionally make the toolbar icon itself add one

SEE WHAT WORKS
• Activity chart for the last 7, 30, 90 days or all time, by day or week
• Notes on the chart ("Rewrote CV", "Portfolio online") to see what moved
  the needle
• Conversion funnels between steps — e.g. applications → interviews — for
  30 days, 90 days or all time, with how many more you need for the next
  result
• 14-day sparkline on every metric
• A live counter on the extension icon, in your metric's colour

MAKE IT YOURS
• Create any metric with one of 40+ icons and its own colour
• Drag to reorder; delete with undo, restore later with full history
• Light and dark themes

NOT JUST FOR JOB HUNTING
Start from a template or create your own metrics — ApplyMeter works for
anything you want to count and improve:
• Sales: calls → meetings → deals
• Freelancing: proposals sent → replies → contracts
• Content: posts published → new followers
• Learning and habits: lessons, workouts, pages read
Conversions show how one step turns into the next for any pair of metrics.

PRIVATE BY DESIGN
• All data stays in your browser — no account, no servers, no tracking
• No access to the pages you visit
• Export and import a JSON backup at any time

FREE, NO ADS
ApplyMeter is free and has no ads. If it helps you, you can support its
development: https://amgstrider.github.io/support/
```

## Graphics

| Asset                       | File                               |
| --------------------------- | ---------------------------------- |
| Store icon 128×128          | `public/icons/icon-128.png`        |
| Screenshots 1280×800 (1–5)  | `store/screenshots/*.png`          |
| Small promo tile 440×280    | `store/promo-small-440x280.png`    |
| Marquee promo tile 1400×560 | `store/promo-marquee-1400x560.png` |

Regenerate with `npm run build && node scripts/store-assets.mjs`.

## Privacy practices tab

**Single purpose:**
Count user-defined activities — job applications, interviews and offers by
default, or any custom metric — and show statistics about them.

**Permission justifications:**

- `storage` — Saves the user's metrics, activity log and settings locally on
  the device.
- `alarms` — Schedules a refresh at local midnight so the toolbar counter
  shows the correct "today" total.
- `contextMenus` — Adds "+1 <metric>" items to the right-click menu so the
  user can count an activity without opening the popup.

**Remote code:** No, I am not using remote code. All scripts are packaged
with the extension.

**Data usage:** The extension does not collect or transmit any user data.
(The "Support development" and "GitHub" links only open a web page in a new
tab; nothing is sent by the extension.)
Leave every data type unchecked, and certify:

- I do not sell or transfer user data to third parties.
- I do not use or transfer user data for purposes unrelated to the single
  purpose.
- I do not use or transfer user data to determine creditworthiness or for
  lending purposes.

**Privacy policy URL:** publish `PRIVACY.md` (for example via the GitHub
repository or GitHub Pages) and paste its public URL.

## Release checklist

1. Bump `version` in `package.json` (the manifest version is taken from it).
2. `npm test` — unit tests.
3. `npm run package` — builds and creates `release/applymeter-<version>.zip`.
4. `npm run e2e` — checks the built extension in real Chromium
   (first time: `npx playwright install chromium`).
5. Load `dist/applymeter/browser` unpacked in Chrome and try it by hand.
6. Upload the zip in the Chrome Web Store Developer Dashboard.
