# ApplyMeter

A Chrome extension for counting your job search activity — or anything else
you want to count and improve.

Track applications, interviews, offers and rejections (or your own metrics)
in one click, see the trend and the conversion between steps. No account,
nothing leaves the browser.

## Features

- Track applications, interviews, offers, rejections — or any custom metric
  with its own icon (40+) and colour
- Templates for job search, sales, freelance, content and habits
- Add one with a click, the digit keys `1`–`9`, a global keyboard shortcut,
  the toolbar icon or the right-click menu; `−` removes the latest entry
- **Quick metric** (marked ⚡ on its card): the one the keyboard shortcut and,
  optionally, the toolbar click add to. Set it in Settings or from a card's
  menu, or turn it off (None) — then the shortcut opens the dashboard
- Sparkline of the last 14 days on every metric card
- Activity chart for 7, 30, 90 days or all time — real numbers (`#`) or each
  line relative to its peak (`%`), grouped by week for long ranges
- Notes on the chart (e.g. "Updated CV") to see what made a difference
- Conversions as mini funnels for 30 days, 90 days or all time, with the
  average per result and how many more are needed for the next one
- Counter on the extension icon, in the colour of the metric it counts
  (the quick metric by default), for today, 7 or 30 days
- Undo for deletions; deleted metrics keep their history and can be
  restored (newest first, with the time of deletion)
- Light, dark and system themes
- Backup to and restore from a JSON file (from the popup, import opens a
  small window, as the popup closes when a file picker opens)
- Local-first: no account, no backend, no tracking

## Privacy

All data is stored in `chrome.storage.local` (the theme in the extension's
`localStorage`) and never leaves the device. The extension requests no host
permissions, cannot read the pages you visit and loads no remote code.
See [`PRIVACY.md`](PRIVACY.md).

## Settings

- **Clicking the toolbar icon** — open the dashboard, or add one to the quick
  metric
- **Quick metric** — the metric for the keyboard shortcut (and the toolbar
  click), or None. Chrome manages the key combination at
  `chrome://extensions/shortcuts`
- **Toolbar counter** — follow the quick metric, a chosen metric or hidden;
  today, 7 or 30 days
- **Deleted metrics** — restore with full history
- **Your data** — export / import a JSON backup
- Right-click a page or the extension icon to add to any active metric

## Security

- Strict extension CSP: `script-src 'self'`, no inline scripts, no `eval`
- Permissions: only `storage`, `alarms`, `contextMenus`; no host permissions,
  no content scripts, no message handlers open to web pages
- Imported backups are size-limited (10 MB) and validated field by field
  (types, lengths, colours, dates) before anything is saved; the user
  confirms before data is replaced
- External links (support, GitHub) open in a new tab with
  `rel="noopener noreferrer"`
- `npm audit`: no known vulnerabilities (December 2026)

## Tech Stack

- Angular (standalone components, signals, zoneless) with a small custom UI kit
  (`src/app/ui`) and its own icon set — no component library
- TypeScript
- Chrome Extensions Manifest V3
- `chrome.storage.local`

## Architecture

```text
Popup / tab (Angular)                     Service worker (background.ts)
  DashboardStore ── state ──┐            ┌── toolbar click, shortcut,
  QuickActionsStore ─ settings ─▶ chrome.storage.local ◀─ context menu (+1)
                            └────────────┘    badge, midnight refresh
        ▲                                      │
        └──────── storage.onChanged ◀──────────┘
```

Both sides write through `chrome.storage.local` and react to
`storage.onChanged`, so the popup, open tabs and the worker stay in sync.
State is normalised (validated, repaired) on every load and import.

## Planned

- Additional browser support (Firefox, Edge)
- Optional cloud sync

## Development

Requirements:

- Node.js
- npm
- Angular CLI

Install dependencies:

```bash
npm install
```

Build the extension (Angular app + background service worker):

```bash
npm run build
```

Then open `chrome://extensions`, enable _Developer mode_ and choose
_Load unpacked_ → `dist/applymeter/browser`.

Rebuild on changes while developing:

```bash
npm run watch
```

Run unit tests:

```bash
npm test
```

### Project layout

```text
src/
├── app/
│   ├── dashboard/      UI, store and pure aggregation logic
│   ├── persistence/    chrome.storage access, state normalization, shared keys
│   ├── settings/       Settings page, backup import (and its window)
│   ├── shell/          Layout, header, theme menu
│   └── ui/             UI kit: button, dialog, menu, segmented, toast, icons
├── background/         Service worker (bundled by scripts/build-background.mjs)
└── test-setup.ts       In-memory chrome.* mock for unit tests
scripts/                build, package, e2e (Playwright), store assets
store/                  Store listing texts, screenshots, promo tiles
design/                 Source images (not packaged)
```

Code in `dashboard/*.ts` (non-component files) and `persistence/storage-keys.ts`,
`persistence/state-normalizer.ts` is shared with the service worker and must not
import Angular.

## Release

```bash
npm run package   # build + release/applymeter-<version>.zip
npm run e2e       # check the built extension in real Chromium
```

Store texts, permission justifications and the release checklist are in
[`store/listing.md`](store/listing.md); the privacy policy is
[`PRIVACY.md`](PRIVACY.md).

## Status

Version 1.0.0 — ready for the Chrome Web Store.

## License

MIT
