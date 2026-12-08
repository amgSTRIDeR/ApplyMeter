# ApplyMeter

A minimal browser extension for tracking your job search activity.

Track applications, interviews, offers, and rejections in one place — with simple statistics and no account required.

## Features

* Track applications, interviews, offers, rejections — or any custom metric
* Templates for job search, sales, freelance, content and habits
* Add one with a click, the digit keys `1`–`9`, a global keyboard shortcut,
  the toolbar icon or the right-click menu
* Sparkline of the last 14 days on every metric card
* Activity chart for 7, 30, 90 days or all time — real numbers or each line
  relative to its peak, grouped by week for long ranges
* Notes on the chart (e.g. "Updated CV") to see what made a difference
* Conversion rates between steps, with a forecast of how many more are needed
* Counter on the extension icon for a chosen metric and period
* Undo for deletions; deleted metrics keep their history and can be restored
* Light and dark themes
* Backup to and restore from a JSON file
* Local-first: no account, no backend, no tracking

## Privacy

ApplyMeter is local-first.

Your job search statistics are stored using `chrome.storage.local` and remain on your device.

ApplyMeter does not require access to your browsing history, job boards, emails, or personal accounts.

In Settings, choose whether the extension icon opens the dashboard widget
or increments a metric, select the metric for the keyboard shortcut, and
choose the metric and period shown on the icon. Chrome manages shortcut assignments at
`chrome://extensions/shortcuts`. Right-click a page or the extension icon
to increment any active metric from the context menu.

## Tech Stack

* Angular (standalone components, signals, zoneless) with a small custom UI kit
  (`src/app/ui`) and its own icon set — no component library
* TypeScript
* Chrome Extensions Manifest V3
* `chrome.storage.local`

## Architecture

```text
Angular Extension
       │
       ├── Dashboard
       ├── Counters
       ├── Statistics
       └── Settings
              │
              ▼
      chrome.storage.local
```

The first version of ApplyMeter does not require a backend.

## Planned

* Custom categories
* Configurable statistics periods
* Additional browser support
* Optional cloud sync

## Development

Requirements:

* Node.js
* npm
* Angular CLI

Install dependencies:

```bash
npm install
```

Build the extension (Angular app + background service worker):

```bash
npm run build
```

Then open `chrome://extensions`, enable *Developer mode* and choose
*Load unpacked* → `dist/applymeter/browser`.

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
│   ├── settings/       Settings page
│   └── shell/          Layout and header
├── background/         Service worker (bundled by scripts/build-background.mjs)
└── test-setup.ts       In-memory chrome.* mock for unit tests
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
