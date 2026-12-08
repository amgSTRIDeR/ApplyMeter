import {
  ApplicationRef,
  createComponent,
  EnvironmentInjector,
  inject,
  Injectable,
  InjectionToken,
  Injector,
  type Type,
} from '@angular/core';

export const DIALOG_DATA = new InjectionToken<unknown>('DIALOG_DATA');

export interface DialogConfig<D> {
  data?: D;
  /** Preferred width in px; the dialog never exceeds the viewport. */
  width?: number;
}

/** Handle given to the dialog content and to the opener. */
export class DialogRef<R = unknown> {
  private resolveClosed!: (result: R | undefined) => void;
  private isClosed = false;

  /** Resolves with the result once the dialog is closed. */
  readonly closed = new Promise<R | undefined>((resolve) => {
    this.resolveClosed = resolve;
  });

  constructor(private readonly dispose: () => void) {}

  close(result?: R): void {
    if (this.isClosed) {
      return;
    }

    this.isClosed = true;
    this.dispose();
    this.resolveClosed(result);
  }
}

/**
 * Opens standalone components inside a native modal `<dialog>`, which gives
 * focus trapping, Escape handling and the top layer for free.
 */
@Injectable({ providedIn: 'root' })
export class Dialog {
  private readonly appRef = inject(ApplicationRef);
  private readonly environmentInjector = inject(EnvironmentInjector);

  open<C, D = unknown, R = unknown>(
    component: Type<C>,
    config: DialogConfig<D> = {},
  ): DialogRef<R> {
    const host = document.createElement('dialog');
    const previousFocus = document.activeElement as HTMLElement | null;

    host.className = 'dialog';
    host.style.setProperty('--dialog-width', `${config.width ?? 400}px`);

    const ref = new DialogRef<R>(() => {
      this.appRef.detachView(componentRef.hostView);
      componentRef.destroy();
      if (host.open) {
        host.close();
      }
      host.remove();
      previousFocus?.focus?.();
    });

    const componentRef = createComponent(component, {
      environmentInjector: this.environmentInjector,
      elementInjector: Injector.create({
        providers: [
          { provide: DIALOG_DATA, useValue: config.data ?? null },
          { provide: DialogRef, useValue: ref },
        ],
      }),
    });

    this.appRef.attachView(componentRef.hostView);
    host.appendChild(componentRef.location.nativeElement);
    document.body.appendChild(host);

    // Escape key.
    host.addEventListener('cancel', (event) => {
      event.preventDefault();
      ref.close();
    });

    // Click on the backdrop (the dialog element itself, outside content).
    let pressedOnBackdrop = false;
    host.addEventListener('pointerdown', (event) => {
      pressedOnBackdrop = event.target === host;
    });
    host.addEventListener('click', (event) => {
      if (pressedOnBackdrop && event.target === host) {
        ref.close();
      }
    });

    // Render before opening so showModal() can focus [autofocus] content.
    componentRef.changeDetectorRef.detectChanges();
    host.showModal?.();

    return ref;
  }
}
