import { ScrollDispatcher } from '@angular/cdk/scrolling';
import { DestroyRef } from '@angular/core';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { closePanelOnScroll } from './close-panel-on-scroll';

describe('closePanelOnScroll', () => {
  it('subscribes only while open, avoids duplicates and cleans up on destroy', () => {
    const scroll = new Subject<void>();
    const scrolled = vi.fn(() => scroll.asObservable());
    const close = vi.fn();
    let destroyed = false;
    let cleanup = () => {};
    const destroyRef = {
      get destroyed() {
        return destroyed;
      },
      onDestroy: (callback: () => void) => {
        cleanup = callback;
      },
    } as unknown as DestroyRef;
    const track = closePanelOnScroll(
      { scrolled } as unknown as ScrollDispatcher,
      destroyRef,
      close,
    );

    expect(scroll.observed).toBe(false);
    track(true);
    track(true);
    expect(scrolled).toHaveBeenCalledTimes(1);
    scroll.next();
    expect(close).toHaveBeenCalledTimes(1);
    track(false);
    expect(scroll.observed).toBe(false);
    scroll.next();
    expect(close).toHaveBeenCalledTimes(1);
    track(true);
    expect(scrolled).toHaveBeenCalledTimes(2);
    destroyed = true;
    cleanup();
    expect(scroll.observed).toBe(false);
    track(false);
    track(true);
    expect(scroll.observed).toBe(false);
  });
});
