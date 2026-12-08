// End-to-end check of the built extension in real Chromium.
//   npm run build && npm run e2e
// Requires: npx playwright install chromium
import { chromium } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const extensionPath = fileURLToPath(new URL('../dist/applymeter/browser', import.meta.url));
const profile = mkdtempSync(join(tmpdir(), 'applymeter-e2e-'));
const problems = [];
let passed = 0;

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (error) {
    problems.push(name);
    console.log(`  ✘ ${name}\n    ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function eventually(fn, message, timeout = 3000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    last = await fn();
    if (last) return last;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${message} (last value: ${JSON.stringify(last)})`);
}

const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
});

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).host;
  const sw = (fn, arg) => worker.evaluate(fn, arg);
  const consoleErrors = [];

  const page = await context.newPage();
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && consoleErrors.push(message.text()));
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/index.html`);

  console.log(`ApplyMeter e2e (extension ${extensionId})`);

  await check('popup renders the default metrics', async () => {
    await page.waitForSelector('app-metric-card');
    assert((await page.locator('app-metric-card').count()) === 4, 'expected 4 metric cards');
  });

  await check('clicking "Add one" stores an event and updates the badge', async () => {
    await page.click('[aria-label="Increase Applications"]');
    await eventually(
      () =>
        sw(
          async () =>
            (await chrome.storage.local.get('applymeter.state'))['applymeter.state']?.events.length,
        ),
      'event was not stored',
    );
    await eventually(
      async () => (await sw(() => chrome.action.getBadgeText({}))) === '1',
      'badge did not show 1',
    );
  });

  await check('digit key 2 increments the second metric', async () => {
    await page.locator('body').press('2');
    await eventually(
      async () =>
        (
          await page.locator('app-metric-card').nth(1).locator('.card__value').textContent()
        ).trim() === '1',
      'Interviews card did not show 1',
    );
  });

  await check('changes made by the background worker appear in the open popup', async () => {
    await sw(async () => {
      const key = 'applymeter.state';
      const state = (await chrome.storage.local.get(key))[key];
      state.events.push({
        id: 'from-worker',
        metricId: 'offers',
        delta: 1,
        createdAt: new Date().toISOString(),
      });
      await chrome.storage.local.set({ [key]: state });
    });
    await eventually(
      async () =>
        (
          await page.locator('app-metric-card').nth(2).locator('.card__value').textContent()
        ).trim() === '1',
      'Offers card did not update',
    );
    // A popup change afterwards must keep the worker's event.
    await page.click('[aria-label="Increase Applications"]');
    await eventually(
      () =>
        sw(async () => {
          const events = (await chrome.storage.local.get('applymeter.state'))['applymeter.state']
            .events;
          return events.some((e) => e.id === 'from-worker') && events.length === 4;
        }),
      'worker event was lost',
    );
  });

  await check('settings show the Chrome keyboard shortcut', async () => {
    await page.click('[aria-label="Settings"]');
    await page.waitForSelector('.keys kbd');
    const keys = await page.locator('.keys kbd').allTextContents();
    assert(keys.join('+').length > 0, 'no shortcut keys shown');
  });

  await check('"Support development" opens the support page in a new tab', async () => {
    const [tab] = await Promise.all([
      context.waitForEvent('page'),
      page.click('a:has-text("Support development")'),
    ]);
    assert(tab.url().startsWith('https://amgstrider.github.io/support'), `opened ${tab.url()}`);
    await tab.close();
  });

  await check('author block shows the avatar and links to GitHub', async () => {
    const loaded = await page.evaluate(() => {
      const img = document.querySelector('.support__avatar');
      return !!img && img.complete && img.naturalWidth > 0;
    });
    assert(loaded, 'avatar did not load');
    const href = await page.getAttribute('a:has-text("GitHub")', 'href');
    assert(href === 'https://github.com/amgSTRIDeR', `GitHub link: ${href}`);
  });

  await check('theme menu in the header switches to dark', async () => {
    await page.click('[aria-label^="Theme"]');
    await page.click('[role="menuitem"]:has-text("Dark")');
    await eventually(
      () => page.evaluate(() => document.documentElement.dataset.theme === 'dark'),
      'dark theme not applied',
    );
    await page.click('[aria-label^="Theme"]');
    await page.click('[role="menuitem"]:has-text("System")');
  });

  await check('toolbar action setting switches the popup off and on', async () => {
    await page.selectOption('#toolbar-action', 'increment-metric');
    await eventually(
      async () => (await sw(() => chrome.action.getPopup({}))) === '',
      'popup was not disabled',
    );
    await page.selectOption('#toolbar-action', 'open-widget');
    await eventually(
      async () => (await sw(() => chrome.action.getPopup({}))).endsWith('/index.html'),
      'popup was not restored',
    );
  });

  await check('hiding the toolbar counter clears the badge', async () => {
    await page.selectOption('#badge-metric', 'none');
    await eventually(
      async () => (await sw(() => chrome.action.getBadgeText({}))) === '',
      'badge not cleared',
    );
  });

  await check('dialogs open and close (native <dialog>)', async () => {
    await page.click('text=Dashboard');
    await page.click('button:has-text("Metric")');
    await page.waitForSelector('dialog[open]');
    await page.keyboard.press('Escape');
    await eventually(
      async () => (await page.locator('dialog').count()) === 0,
      'dialog did not close',
    );
  });

  await check('a metric template adds its metrics', async () => {
    const before = await page.locator('app-metric-card').count();
    await page.click('button:has-text("Metric")');
    await page.click('dialog >> text=Templates');
    await page.click('dialog >> text=Habits & learning');
    await page.click('dialog >> button[type=submit]');
    await eventually(
      async () => (await page.locator('app-metric-card').count()) === before + 4,
      'template metrics were not added',
    );
  });

  await check('export and import a backup round-trips the data', async () => {
    await page.goto(`chrome-extension://${extensionId}/index.html#/settings`);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('button:has-text("Export")'),
    ]);
    const file = join(profile, 'backup.json');
    await download.saveAs(file);

    // Remove a metric, then restore it from the backup.
    const count = () =>
      page.evaluate(
        async () =>
          (await chrome.storage.local.get('applymeter.state'))['applymeter.state'].metrics.length,
      );
    const before = await count();
    await page.evaluate(async () => {
      const key = 'applymeter.state';
      const state = (await chrome.storage.local.get(key))[key];
      state.metrics.pop();
      await chrome.storage.local.set({ [key]: state });
    });

    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.click('button:has-text("Import")'),
    ]);
    await chooser.setFiles(file);
    await page.click('dialog >> button:has-text("Replace")');
    await eventually(async () => (await count()) === before, 'backup was not imported');
  });

  await check('the import window restores a backup', async () => {
    const file = join(profile, 'backup.json');
    const key = 'applymeter.state';
    const count = () =>
      page.evaluate(async (k) => (await chrome.storage.local.get(k))[k].metrics.length, key);
    const before = await count();
    await page.evaluate(async (k) => {
      const state = (await chrome.storage.local.get(k))[k];
      state.metrics.pop();
      await chrome.storage.local.set({ [k]: state });
    }, key);

    await page.goto(`chrome-extension://${extensionId}/index.html#/import`);
    const width = await page.evaluate(() => document.documentElement.getBoundingClientRect().width);
    assert(width === page.viewportSize().width, `import page is ${width}px wide`);

    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.click('button:has-text("Choose backup file")'),
    ]);
    await chooser.setFiles(file);
    await page.click('dialog >> button:has-text("Replace")');
    await page.waitForSelector('text=Backup imported');
    await eventually(async () => (await count()) === before, 'backup was not imported');
    await page.goto(`chrome-extension://${extensionId}/index.html`);
  });

  await check("minus removes yesterday's event and folds legacy -1 events", async () => {
    const key = 'applymeter.state';
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    await page.evaluate(
      async ({ k, at }) => {
        const state = (await chrome.storage.local.get(k))[k];
        state.dashboardConfig.metricsPeriod = 'all';
        state.events = [
          { id: 'y1', metricId: 'applications', delta: 1, createdAt: at },
          { id: 'y2', metricId: 'applications', delta: 1, createdAt: at },
          { id: 'y3', metricId: 'applications', delta: 1, createdAt: at },
          {
            id: 'legacy',
            metricId: 'applications',
            delta: -1,
            createdAt: new Date().toISOString(),
          },
        ];
        await chrome.storage.local.set({ [k]: state });
      },
      { k: key, at: yesterday },
    );
    await page.reload();
    await page.click('[aria-label="Decrease Applications"]');

    const events = () =>
      page.evaluate(async (k) => (await chrome.storage.local.get(k))[k].events, key);
    await eventually(async () => (await events()).length === 1, 'expected one event left');
    const [left] = await events();
    assert(left.id === 'y1' && left.delta === 1, `left: ${JSON.stringify(left)}`);
  });

  await check('quick metric from a card menu; the badge takes its colour', async () => {
    await page.goto(`chrome-extension://${extensionId}/index.html`);
    await page.evaluate(() =>
      chrome.storage.local.remove(['applymeter.hotkeyMetricId', 'applymeter.badgeMetricId']),
    );
    const card = page.locator('app-metric-card').nth(1);
    await card.hover();
    await card.locator('[aria-label^="Actions"]').click();
    await page.click('[role="menuitem"]:has-text("Use as quick metric")');

    const expected = await page.evaluate(async () => {
      const state = (await chrome.storage.local.get('applymeter.state'))['applymeter.state'];
      return state.metrics.find((m) => m.id === 'interviews').color;
    });
    const hex = (rgba) =>
      '#' +
      rgba
        .slice(0, 3)
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('');

    await eventually(
      async () =>
        (await page.evaluate(() => chrome.storage.local.get('applymeter.hotkeyMetricId')))[
          'applymeter.hotkeyMetricId'
        ] === 'interviews',
      'quick metric not saved',
    );
    await eventually(
      async () =>
        hex(await page.evaluate(() => chrome.action.getBadgeBackgroundColor({}))) ===
        expected.toLowerCase(),
      'badge colour does not match the quick metric',
    ).catch(async (error) => {
      const got = await page.evaluate(() => chrome.action.getBadgeBackgroundColor({}));
      const text = await page.evaluate(() => chrome.action.getBadgeText({}));
      throw new Error(
        `${error.message}; got ${JSON.stringify(got)} text ${text}, want ${expected}`,
      );
    });
    await eventually(
      async () => (await card.locator('.card__quick').count()) === 1,
      'quick marker missing',
    );
  });

  await check('quick metric None: shortcut target off, toolbar opens the dashboard', async () => {
    await page.goto(`chrome-extension://${extensionId}/index.html#/settings`);
    await page.selectOption('#toolbar-action', 'increment-metric');
    await page.selectOption('#badge-metric', '__quick');
    await page.selectOption('#hotkey-metric', 'none');

    await eventually(async () => {
      const stored = await page.evaluate(() =>
        chrome.storage.local.get(['applymeter.hotkeyMetricId', 'applymeter.toolbarAction']),
      );
      return (
        stored['applymeter.hotkeyMetricId'] === 'none' &&
        stored['applymeter.toolbarAction'] === 'open-widget'
      );
    }, 'None was not saved or the toolbar action was not reset');
    assert(
      await page.locator('#toolbar-action option[value="increment-metric"]').isDisabled(),
      '"Add one" should be disabled without a quick metric',
    );
    await eventually(
      async () => (await page.evaluate(() => chrome.action.getPopup({}))).endsWith('index.html'),
      'toolbar click should open the dashboard',
    );
    await eventually(
      async () => (await page.evaluate(() => chrome.action.getBadgeText({}))) === '',
      'badge following the quick metric should be hidden',
    );

    await page.goto(`chrome-extension://${extensionId}/index.html`);
    await page.waitForSelector('app-metric-card');
    await page.waitForTimeout(500); // settings load asynchronously
    assert((await page.locator('.card__quick').count()) === 0, 'no card should be marked quick');
  });

  await check('no console errors or CSP violations', async () => {
    assert(consoleErrors.length === 0, consoleErrors.join('\n'));
  });
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${problems.length} failed`);
process.exit(problems.length ? 1 : 0);
