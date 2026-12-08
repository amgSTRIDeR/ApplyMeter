import { DestroyRef, inject, Injectable, signal, computed } from '@angular/core';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'applymeter.theme';

/**
 * Applies the colour theme. The preference lives in localStorage so it is
 * available synchronously at startup, avoiding a flash of the wrong theme.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly media = matchMedia('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media.matches);

  readonly preference = signal<ThemePreference>(readPreference());

  /** The scheme actually shown. */
  readonly scheme = computed<'light' | 'dark'>(() => {
    const preference = this.preference();
    return preference === 'system' ? (this.systemDark() ? 'dark' : 'light') : preference;
  });

  constructor() {
    const onChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);

    this.media.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => this.media.removeEventListener('change', onChange));
    apply(this.preference());
  }

  set(preference: ThemePreference): void {
    this.preference.set(preference);
    apply(preference);

    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Storage may be unavailable; the choice still applies for this session.
    }
  }
}

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function apply(preference: ThemePreference): void {
  if (preference === 'system') {
    delete document.documentElement.dataset['theme'];
  } else {
    document.documentElement.dataset['theme'] = preference;
  }
}
