import { ComponentFixture, TestBed } from '@angular/core/testing';

import { vi } from 'vitest';
import { By } from '@angular/platform-browser';
import { TpProgressBar } from '../progress-bar/progress-bar';
import { TpToastNotification } from './toast-notification';

describe('TpToastNotification', () => {
  let component: TpToastNotification;
  let fixture: ComponentFixture<TpToastNotification>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TpToastNotification],
    }).compileComponents();

    fixture = TestBed.createComponent(TpToastNotification);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('duration', 0);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  afterEach(() => vi.useRealTimers());

  it('keeps progress timing and emits closed once after the exit animation', () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    component.closed.subscribe(closed);
    fixture.componentRef.setInput('duration', 100);
    fixture.detectChanges();
    vi.advanceTimersByTime(50);
    fixture.detectChanges();
    const progress = fixture.debugElement.query(By.directive(TpProgressBar))
      .componentInstance as TpProgressBar;
    expect(progress.value()).toBe(50);
    vi.advanceTimersByTime(50);
    fixture.detectChanges();
    expect(closed).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.tp-toast--leaving')).toBeTruthy();
    vi.advanceTimersByTime(179);
    expect(closed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(closed).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('.tp-toast')).toBeNull();
  });

  it('restarts a changed duration and cancels all work when destroyed', () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    component.closed.subscribe(closed);
    fixture.componentRef.setInput('duration', 100);
    fixture.detectChanges();
    vi.advanceTimersByTime(50);
    fixture.componentRef.setInput('duration', 200);
    fixture.detectChanges();
    vi.advanceTimersByTime(50);
    fixture.detectChanges();
    const progress = fixture.debugElement.query(By.directive(TpProgressBar))
      .componentInstance as TpProgressBar;
    expect(progress.value()).toBe(75);
    fixture.destroy();
    vi.advanceTimersByTime(1000);
    expect(closed).not.toHaveBeenCalled();
  });

  it('keeps a zero-duration toast visible and closes only once after repeated dismissal', () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    component.closed.subscribe(closed);
    vi.advanceTimersByTime(1000);
    expect(fixture.nativeElement.querySelector('.tp-toast')).toBeTruthy();
    const close = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    close.click();
    close.click();
    vi.advanceTimersByTime(180);
    fixture.detectChanges();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('cancels an exit timeout if the component is destroyed during dismissal', () => {
    vi.useFakeTimers();
    const closed = vi.fn();
    component.closed.subscribe(closed);
    fixture.nativeElement.querySelector('button').click();
    vi.advanceTimersByTime(50);
    fixture.destroy();
    vi.advanceTimersByTime(1000);
    expect(closed).not.toHaveBeenCalled();
  });
});
