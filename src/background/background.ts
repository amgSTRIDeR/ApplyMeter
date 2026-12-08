/// <reference types="chrome" />
/**
 * Background service worker: toolbar action, keyboard shortcut, context
 * menu and the badge counter. Bundled separately by
 * `scripts/build-background.mjs`; must not import Angular.
 */
import { buildMetricTotals } from '../app/dashboard/dashboard.aggregations';
import type { Metric, MetricId, PersistedAppState } from '../app/dashboard/dashboard.models';
import { normalizeState } from '../app/persistence/state-normalizer';
import {
  formatBadgeText,
  HOTKEY_COMMAND,
  parseQuickActionSettings,
  POPUP_PAGE,
  QUICK_ACTION_STORAGE_KEYS,
  resolveBadgeMetric,
  resolveQuickMetric,
  STORAGE_KEYS,
} from '../app/persistence/storage-keys';

const BADGE_REFRESH_ALARM = 'applymeter.dailyBadgeRefresh';
const BADGE_COLOR = '#6d4fe0';
const MENU_OPEN_WIDGET = 'applymeter-open-widget';
const MENU_INCREMENT_GROUP = 'applymeter-increment';
const MENU_INCREMENT_PREFIX = 'applymeter-increment:';
const MENU_CONTEXTS: chrome.contextMenus.CreateProperties['contexts'] = ['page', 'action'];
/** Chrome allows at most 6 top-level items in the action context menu. */
const ACTION_MENU_TOP_LEVEL_LIMIT = 6;

let taskQueue: Promise<unknown> = Promise.resolve();

/** Runs tasks one at a time so read-modify-write cycles never overlap. */
function enqueue(task: () => Promise<unknown>, errorMessage: string): void {
  taskQueue = taskQueue.then(task).catch((error: unknown) => {
    console.error(`ApplyMeter: ${errorMessage}`, error);
  });
}

function initialize(): void {
  enqueue(applyToolbarAction, 'toolbar action could not be initialized.');
  enqueue(updateBadge, 'badge could not be initialized.');
  enqueue(rebuildContextMenu, 'context menu could not be initialized.');
  scheduleNextBadgeRefresh();
}

chrome.runtime.onInstalled.addListener(initialize);
chrome.runtime.onStartup.addListener(initialize);

chrome.action.onClicked.addListener(() => {
  enqueue(incrementQuickMetric, 'toolbar action failed.');
});

chrome.commands.onCommand.addListener((command) => {
  if (command === HOTKEY_COMMAND) {
    enqueue(incrementQuickMetric, 'keyboard shortcut failed.');
  }
});

chrome.contextMenus.onClicked.addListener((info) => {
  const id = String(info.menuItemId);

  if (id === MENU_OPEN_WIDGET) {
    enqueue(openPopup, 'widget could not be opened.');
  } else if (id.startsWith(MENU_INCREMENT_PREFIX)) {
    const metricId = id.slice(MENU_INCREMENT_PREFIX.length);
    enqueue(() => incrementMetric(metricId), `context menu action for "${metricId}" failed.`);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') {
    return;
  }

  if (
    changes[STORAGE_KEYS.toolbarAction] ||
    changes[STORAGE_KEYS.hotkeyMetricId] ||
    menuSignatureChanged(changes[STORAGE_KEYS.state])
  ) {
    enqueue(applyToolbarAction, 'toolbar action could not be updated.');
  }

  const stateChange = changes[STORAGE_KEYS.state];

  // The badge follows the quick metric unless it has its own.
  if (
    stateChange ||
    changes[STORAGE_KEYS.badgeMetricId] ||
    changes[STORAGE_KEYS.badgePeriod] ||
    changes[STORAGE_KEYS.hotkeyMetricId]
  ) {
    enqueue(updateBadge, 'badge could not be updated.');
  }

  if (menuSignatureChanged(stateChange)) {
    enqueue(rebuildContextMenu, 'context menu could not be updated.');
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === BADGE_REFRESH_ALARM) {
    enqueue(updateBadge, 'daily badge refresh failed.');
    scheduleNextBadgeRefresh();
  }
});

// ------------------------------------------------------------------ helpers

/** True when metric names or availability changed (menu and toolbar title). */
function menuSignatureChanged(change: chrome.storage.StorageChange | undefined): boolean {
  return !!change && menuSignature(change.oldValue) !== menuSignature(change.newValue);
}

async function loadState(): Promise<PersistedAppState> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.state);

  return normalizeState(stored[STORAGE_KEYS.state]);
}

async function loadQuickActions() {
  return parseQuickActionSettings(await chrome.storage.local.get(QUICK_ACTION_STORAGE_KEYS));
}

function activeMetrics(state: PersistedAppState): Metric[] {
  return state.metrics.filter((metric) => !metric.archived);
}

async function applyToolbarAction(): Promise<void> {
  const [state, settings] = await Promise.all([loadState(), loadQuickActions()]);
  const metric = resolveQuickMetric(settings.hotkeyMetricId, activeMetrics(state));
  // Without a quick metric the click always opens the dashboard.
  const increments = settings.toolbarAction === 'increment-metric' && metric !== null;

  await Promise.all([
    chrome.action.setPopup({ popup: increments ? '' : POPUP_PAGE }),
    chrome.action.setTitle({
      title: increments ? `ApplyMeter: add one to ${metric!.name}` : 'ApplyMeter: open dashboard',
    }),
  ]);
}

async function openPopup(): Promise<void> {
  try {
    await chrome.action.setPopup({ popup: POPUP_PAGE });
    await chrome.action.openPopup();
  } catch {
    // openPopup() is unavailable without a focused window: open a tab.
    await chrome.tabs.create({ url: chrome.runtime.getURL(POPUP_PAGE) });
  } finally {
    await applyToolbarAction();
  }
}

async function incrementQuickMetric(): Promise<void> {
  const [state, settings] = await Promise.all([loadState(), loadQuickActions()]);
  const metric = resolveQuickMetric(settings.hotkeyMetricId, activeMetrics(state));

  // No quick metric (turned off, or no metrics at all): open the dashboard.
  if (!metric) {
    await openPopup();
    return;
  }

  await incrementMetric(metric.id);
}

async function incrementMetric(metricId: MetricId): Promise<void> {
  const state = await loadState();

  if (!activeMetrics(state).some((metric) => metric.id === metricId)) {
    throw new Error(`Metric "${metricId}" is not available.`);
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.state]: {
      ...state,
      events: [
        ...state.events,
        {
          id: crypto.randomUUID(),
          metricId,
          delta: 1,
          createdAt: new Date().toISOString(),
        },
      ],
    } satisfies PersistedAppState,
  });

  const metric = activeMetrics(state).find((item) => item.id === metricId);
  await flashBadge(metric?.color ?? BADGE_COLOR);
}

/** Brief visual confirmation for increments made without the popup. */
async function flashBadge(color: string): Promise<void> {
  const { badgeMetricId, hotkeyMetricId } = await loadQuickActions();

  if (resolveBadgeMetric(badgeMetricId, activeMetrics(await loadState()), hotkeyMetricId)) {
    return; // The counter itself changes, which is feedback enough.
  }

  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text: '+1' });
  setTimeout(() => {
    enqueue(updateBadge, 'badge could not be reset.');
  }, 1200);
}

async function updateBadge(): Promise<void> {
  const [state, settings] = await Promise.all([loadState(), loadQuickActions()]);
  const metric = resolveBadgeMetric(
    settings.badgeMetricId,
    activeMetrics(state),
    settings.hotkeyMetricId,
  );
  const text = metric
    ? formatBadgeText(
        buildMetricTotals([metric], state.events, settings.badgePeriod).get(metric.id) ?? 0,
      )
    : '';

  // The counter takes the colour of the metric it counts.
  await chrome.action.setBadgeBackgroundColor({ color: metric?.color ?? BADGE_COLOR });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text });
}

function scheduleNextBadgeRefresh(): void {
  const nextMidnight = new Date();
  nextMidnight.setHours(24, 0, 0, 0);

  void chrome.alarms.create(BADGE_REFRESH_ALARM, {
    when: nextMidnight.getTime(),
  });
}

function menuSignature(rawState: unknown): string {
  return JSON.stringify(activeMetrics(normalizeState(rawState)).map(({ id, name }) => [id, name]));
}

async function rebuildContextMenu(): Promise<void> {
  const metrics = activeMetrics(await loadState());

  await chrome.contextMenus.removeAll();
  createMenuItem({
    id: MENU_OPEN_WIDGET,
    title: 'Open ApplyMeter',
    contexts: MENU_CONTEXTS,
  });

  // Group the metrics in a submenu when they would exceed Chrome's limit.
  const grouped = metrics.length + 1 > ACTION_MENU_TOP_LEVEL_LIMIT;

  if (grouped) {
    createMenuItem({
      id: MENU_INCREMENT_GROUP,
      title: 'Increase metric',
      contexts: MENU_CONTEXTS,
    });
  }

  for (const metric of metrics) {
    createMenuItem({
      id: `${MENU_INCREMENT_PREFIX}${metric.id}`,
      title: grouped ? metric.name : `+1 ${metric.name}`,
      contexts: MENU_CONTEXTS,
      ...(grouped ? { parentId: MENU_INCREMENT_GROUP } : {}),
    });
  }
}

function createMenuItem(properties: chrome.contextMenus.CreateProperties): void {
  chrome.contextMenus.create(properties, () => {
    if (chrome.runtime.lastError) {
      console.error(
        'ApplyMeter: context menu item could not be created.',
        chrome.runtime.lastError.message,
      );
    }
  });
}
