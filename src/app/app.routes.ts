import { Routes } from '@angular/router';

import { AppShell } from './shell/app-shell';

export const routes: Routes = [
  {
    path: '',
    component: AppShell,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./dashboard/dashboard-page/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/settings-page/settings-page').then((m) => m.SettingsPage),
      },
    ],
  },
  {
    // Small standalone window used to import from the toolbar popup.
    path: 'import',
    loadComponent: () => import('./settings/import-page/import-page').then((m) => m.ImportPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
