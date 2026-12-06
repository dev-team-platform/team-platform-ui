import { DestroyRef, inject, Injectable, NgZone } from '@angular/core';

const TICK_INTERVAL_MS = 50;

interface ToastTick {
  nextAt: number;
  callback: (now: number) => void;
}

/** Shares one scheduled timeout, preserving each toast's own 50ms cadence. */
@Injectable({ providedIn: 'root' })
export class ToastTimer {
  private readonly zone = inject(NgZone);
  private readonly ticks = new Set<ToastTick>();
  private timeout: ReturnType<typeof setTimeout> | undefined;
  private scheduledAt = Infinity;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.ticks.clear();
      this.cancelTimeout();
    });
  }

  subscribe(callback: (now: number) => void): () => void {
    const tick: ToastTick = {
      nextAt: Date.now() + TICK_INTERVAL_MS,
      callback,
    };
    this.ticks.add(tick);
    this.schedule();

    return () => {
      if (!this.ticks.delete(tick)) return;
      if (!this.ticks.size) this.cancelTimeout();
    };
  }

  private schedule(): void {
    if (!this.ticks.size) return;
    let nextAt = Infinity;
    for (const tick of this.ticks) nextAt = Math.min(nextAt, tick.nextAt);
    if (this.timeout !== undefined && this.scheduledAt <= nextAt) return;

    this.cancelTimeout();
    this.scheduledAt = nextAt;
    this.zone.runOutsideAngular(() => {
      this.timeout = setTimeout(() => this.flush(), Math.max(0, nextAt - Date.now()));
    });
  }

  private flush(): void {
    this.timeout = undefined;
    this.scheduledAt = Infinity;
    const now = Date.now();
    try {
      this.zone.run(() => {
        for (const tick of this.ticks) {
          if (tick.nextAt > now) continue;
          tick.nextAt +=
            (Math.floor((now - tick.nextAt) / TICK_INTERVAL_MS) + 1) * TICK_INTERVAL_MS;
          tick.callback(now);
        }
      });
    } finally {
      this.schedule();
    }
  }

  private cancelTimeout(): void {
    if (this.timeout !== undefined) clearTimeout(this.timeout);
    this.timeout = undefined;
    this.scheduledAt = Infinity;
  }
}
