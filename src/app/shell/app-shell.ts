import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Theme } from '../ui/theme/theme';
import { Toaster } from '../ui/toast/toast';
import { AppHeader } from './app-header/app-header';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, AppHeader, Toaster],
  template: `
    <app-header />
    <main class="content scroll-thin">
      <router-outlet />
    </main>
    <app-toaster />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
    }

    .content {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShell {
  constructor() {
    inject(Theme); // apply the saved theme at startup
  }
}
