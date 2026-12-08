// Renders Chrome Web Store images from the built extension with demo data:
//   npm run build && node scripts/store-assets.mjs
// Output: store/screenshots/*.png (1280×800), store/promo-*.png
import { chromium } from 'playwright';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const extensionPath = join(root, 'dist/applymeter/browser');
const outDir = join(root, 'store');
const iconData = readFileSync(join(root, 'design/applymeter-icon.png')).toString('base64');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });

function demoState() {
  const now = new Date();
  const events = [];
  let id = 0;
  const at = (daysAgo, hour) => {
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    date.setHours(hour, id % 60, 0, 0);
    return date.toISOString();
  };
  const add = (metricId, daysAgo, hour = 10) =>
    events.push({ id: `demo-${id++}`, metricId, delta: 1, createdAt: at(daysAgo, hour) });

  for (let day = 59; day >= 0; day--) {
    const weekend = new Date(now.getTime() - day * 864e5).getDay() % 6 === 0;
    const applications = weekend ? 1 : 2 + Math.round(2.5 * (1 + Math.sin(day / 4)));
    for (let i = 0; i < applications; i++) add('applications', day, 9 + i);
    if (day % 4 === 1 || day % 9 === 0) add('interviews', day, 15);
    if (day % 3 === 0 && !weekend) add('calls', day, 12);
    if (day % 6 === 2) add('rejections', day, 17);
    if (day === 12 || day === 3) add('offers', day, 16);
  }
  const date = (daysAgo) => at(daysAgo, 12).slice(0, 10);

  return {
    schemaVersion: 1,
    metrics: [
      { id: 'applications', name: 'Applications', icon: 'send', color: '#7657e8', archived: false },
      { id: 'interviews', name: 'Interviews', icon: 'groups', color: '#4f7cff', archived: false },
      { id: 'offers', name: 'Offers', icon: 'work', color: '#27a36a', archived: false },
      { id: 'calls', name: 'Recruiter calls', icon: 'phone', color: '#d49b28', archived: false },
      { id: 'rejections', name: 'Rejections', icon: 'close', color: '#dc5a5a', archived: true },
    ],
    events,
    chartMarkers: [
      { id: 'n1', date: date(24), description: 'Rewrote CV', color: '#d49b28' },
      { id: 'n2', date: date(9), description: 'Portfolio online', color: '#de4f97' },
    ],
    conversions: [
      { id: 'c1', fromMetricId: 'applications', toMetricId: 'interviews' },
      { id: 'c2', fromMetricId: 'interviews', toMetricId: 'offers' },
      { id: 'c3', fromMetricId: 'calls', toMetricId: 'interviews' },
    ],
    dashboardConfig: {
      metricOrder: ['applications', 'interviews', 'offers', 'calls'],
      chartMetricIds: ['applications', 'interviews', 'offers'],
      conversionOrder: ['c1', 'c2', 'c3'],
      period: '30d',
      metricsPeriod: '30d',
    },
  };
}

const profile = mkdtempSync(join(tmpdir(), 'applymeter-store-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
});

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const popupUrl = `chrome-extension://${new URL(worker.url()).host}/index.html`;
  await worker.evaluate(
    (state) =>
      chrome.storage.local.set({
        'applymeter.state': state,
        'applymeter.badgeMetricId': 'applications',
      }),
    demoState(),
  );

  /** Captures the 800×600 popup at 2× as a data URL. */
  async function capture({ scheme = 'light', route = '', action } = {}) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 800, height: 600 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${popupUrl}#/${route}`);
    await page.waitForSelector('app-header');
    await page.waitForTimeout(500);
    if (action) await action(page);
    await page.waitForTimeout(400);
    const png = await page.screenshot({ scale: 'device' });
    await page.close();
    return `data:image/png;base64,${png.toString('base64')}`;
  }

  const frame = await context.newPage();
  await frame.setViewportSize({ width: 1280, height: 800 });

  async function compose(file, html, size = { width: 1280, height: 800 }) {
    await frame.setViewportSize(size);
    await frame.setContent(`<!doctype html><style>
      * { box-sizing: border-box; margin: 0; }
      body { width: ${size.width}px; height: ${size.height}px; overflow: hidden;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #15171d;
        background: radial-gradient(90% 80% at 15% 0%, #efe9ff, transparent 60%),
                    radial-gradient(70% 70% at 100% 100%, #e3ecff, transparent 60%), #f7f7fb; }
      body.dark { color: #eceef3; background: radial-gradient(90% 80% at 15% 0%, #2a2150, transparent 60%),
                    radial-gradient(70% 70% at 100% 100%, #16244a, transparent 60%), #0c0d12; }
      .shot { display: flex; flex-direction: column; align-items: center; padding-top: 44px; gap: 30px; }
      h1 { font-size: 38px; font-weight: 750; letter-spacing: -0.03em; text-align: center; }
      h1 span { color: #6d4fe0; } body.dark h1 span { color: #a493ff; }
      .popup { width: 800px; height: 600px; border-radius: 16px; overflow: hidden;
        box-shadow: 0 30px 80px rgb(30 20 80 / 25%), 0 0 0 1px rgb(0 0 0 / 6%); }
      .popup img { width: 800px; height: 600px; display: block; }
      </style>${html}`);
    await frame.screenshot({ path: join(outDir, file) });
    console.log(`✔ store/${file}`);
  }

  const shot = async (file, title, options = {}) =>
    compose(
      `screenshots/${file}`,
      `<body class="${options.scheme === 'dark' ? 'dark' : ''}"><div class="shot">
        <h1>${title}</h1><div class="popup"><img src="${await capture(options)}"></div></div></body>`,
    );

  await frame.evaluate(() => 0);
  await shot('1-dashboard.png', 'Count every step of your job search <span>in one click</span>');
  await shot(
    '2-insights-dark.png',
    'See what works: <span>activity, notes and conversions</span>',
    {
      scheme: 'dark',
      action: (page) => page.hover('canvas', { position: { x: 300, y: 120 } }),
    },
  );
  await shot('3-custom-metrics.png', 'Track <span>your own</span> metrics, icons and colours', {
    action: async (page) => {
      await page.click('button:has-text("Metric")');
      await page.fill('dialog input', 'Recruiter calls');
      await page.click('dialog [aria-label="Call"]');
      await page.click('dialog [aria-label="#d49b28"]');
    },
  });
  await shot(
    '4-quick-actions.png',
    'Add from anywhere: <span>shortcut, toolbar or right-click</span>',
    {
      route: 'settings',
    },
  );
  await shot(
    '5-private-dark.png',
    'Private by design: <span>your data never leaves the browser</span>',
    {
      scheme: 'dark',
      route: 'settings',
      action: async (page) => {
        await page.mouse.move(400, 300);
        await page.mouse.wheel(0, 1500);
      },
    },
  );

  const promo = (
    width,
    height,
    titleSize,
    iconSize,
  ) => `<body style="display:flex;align-items:center;justify-content:center;gap:${iconSize / 3}px;
      background:linear-gradient(135deg,#4b2fc4,#7657e8 55%,#4f7cff);color:#fff">
      <img src="data:image/png;base64,${iconData}" style="width:${iconSize}px;height:${iconSize}px;filter:drop-shadow(0 12px 24px rgb(0 0 0 / 30%))">
      <div><div style="font-size:${titleSize}px;font-weight:800;letter-spacing:-0.03em">ApplyMeter</div>
      <div style="font-size:${titleSize * 0.42}px;opacity:.9;margin-top:6px">Your job search, measured.</div></div></body>`;

  await compose('promo-small-440x280.png', promo(440, 280, 40, 104), { width: 440, height: 280 });
  await compose('promo-marquee-1400x560.png', promo(1400, 560, 84, 220), {
    width: 1400,
    height: 560,
  });
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}
