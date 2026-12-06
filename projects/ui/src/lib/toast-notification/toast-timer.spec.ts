import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ToastTimer } from './toast-timer';

describe('ToastTimer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('shares one timeout for five toasts and releases it when all unsubscribe', () => {
    const timer = TestBed.inject(ToastTimer);
    const callbacks = Array.from({ length: 5 }, () => vi.fn());
    const cancel = callbacks.map((callback) => timer.subscribe(callback));
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(50);
    callbacks.forEach((callback) => expect(callback).toHaveBeenCalledTimes(1));
    expect(vi.getTimerCount()).toBe(1);
    cancel.forEach((stop) => stop());
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(100);
    callbacks.forEach((callback) => expect(callback).toHaveBeenCalledTimes(1));
  });

  it('preserves each staggered subscription cadence and allows removal during a tick', () => {
    const timer = TestBed.inject(ToastTimer);
    const first = vi.fn();
    const second = vi.fn();
    let cancelFirst = () => {};
    cancelFirst = timer.subscribe((now) => {
      first(now);
      cancelFirst();
    });
    vi.advanceTimersByTime(20);
    timer.subscribe(second);
    vi.advanceTimersByTime(30);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(second).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(50);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });
});
