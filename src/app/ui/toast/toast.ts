import { ChangeDetectionStrategy, Component, inject, Injectable, signal } from '@angular/core';

import { Button } from '../button/button';
import { Icon } from '../icon/icon';

export interface ToastOptions {
  tone?: 'default' | 'success' | 'danger';
  action?: { label: string; run: () => void };
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class Toasts {
  private nextId = 0;
  readonly items = signal<ToastItem[]>([]);

  show(message: string, options: ToastOptions = {}): void {
    const id = this.nextId++;

    // Keep at most three toasts on screen.
    this.items.update((items) => [...items.slice(-2), { id, message, ...options }]);
    setTimeout(() => this.dismiss(id), options.duration ?? (options.action ? 6000 : 3500));
  }

  dismiss(id: number): void {
    this.items.update((items) => items.filter((item) => item.id !== id));
  }
}

@Component({
  selector: 'app-toaster',
  imports: [Button, Icon],
  template: `
    @for (toast of toasts.items(); track toast.id) {
      <div class="toast" [attr.data-tone]="toast.tone ?? 'default'">
        @if (toast.tone === 'success') {
          <app-icon name="check" [size]="16" />
        } @else if (toast.tone === 'danger') {
          <app-icon name="alert" [size]="16" />
        }
        <span class="toast__message">{{ toast.message }}</span>
        @if (toast.action; as action) {
          <button appButton size="sm" class="toast__action" (click)="run(toast.id, action.run)">
            {{ action.label }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      left: 50%;
      bottom: 16px;
      z-index: 10;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      transform: translateX(-50%);
      pointer-events: none;
    }

    .toast {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 38px;
      padding: 0 6px 0 14px;
      border-radius: var(--radius);
      background: var(--text);
      color: var(--bg);
      box-shadow: var(--shadow-lg);
      font-size: 12.5px;
      pointer-events: auto;
      animation: toast-in 180ms var(--ease);

      &[data-tone='success'] app-icon {
        color: var(--success);
      }

      &[data-tone='danger'] app-icon {
        color: var(--danger);
      }
    }

    .toast__message {
      padding: 8px 0;
    }

    .toast:not(:has(.toast__action)) {
      padding-right: 14px;
    }

    .toast__action {
      --btn-fg: var(--bg);
      --btn-hover: color-mix(in srgb, var(--bg) 16%, transparent);
      font-weight: 650;
    }

    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }
  `,
  host: { 'aria-live': 'polite', role: 'status' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Toaster {
  protected readonly toasts = inject(Toasts);

  protected run(id: number, action: () => void): void {
    this.toasts.dismiss(id);
    action();
  }
}
