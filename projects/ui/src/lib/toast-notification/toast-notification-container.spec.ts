import { TemplateRef } from '@angular/core';
import { TpToastNotificationItem } from './toast-notification-item';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TpToastNotificationContainer } from './toast-notification-container';

describe('TpToastNotificationContainer', () => {
  let fixture: ComponentFixture<TpToastNotificationContainer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TpToastNotificationContainer],
    }).compileComponents();
    fixture = TestBed.createComponent(TpToastNotificationContainer);
    fixture.componentRef.setInput('toastDuration', 0);
  });

  it('uses each toast size and falls back to container defaults', async () => {
    fixture.componentRef.setInput('toastWidth', '280px');
    fixture.componentRef.setInput('toastHeight', 'auto');
    fixture.componentRef.setInput('toasts', [
      { id: 1, type: 'info', content: 'Default' },
      { id: 2, type: 'success', content: 'Custom', width: '480px', height: 120 },
      { id: 3, type: 'warning', content: 'Numeric', width: 240, height: '5rem' },
    ]);
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const toasts = host.querySelectorAll<HTMLElement>('tp-toast-notification');
    expect(toasts.length).toBe(3);
    expect(toasts[0].style.width).toBe('280px');
    expect(toasts[0].style.height).toBe('auto');
    expect(toasts[1].style.width).toBe('480px');
    expect(toasts[1].style.height).toBe('120px');
    expect(toasts[2].style.width).toBe('240px');
    expect(toasts[2].style.height).toBe('5rem');
    expect(toasts[1].style.maxWidth).toBe('100%');
    expect(host.style.width).toBe('calc(100vw - 32px)');
    expect(
      host.querySelector<HTMLElement>('.tp-toast-notification-container__stack')?.style.alignItems,
    ).toBe('flex-end');
  });

  it('keeps the container width when no item overrides it', async () => {
    fixture.componentRef.setInput('toastWidth', 320);
    fixture.componentRef.setInput('toastHeight', 80);
    fixture.componentRef.setInput('toasts', [
      { id: 1, type: 'info', content: 'Toast', height: 60 },
    ]);
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const toast = host.querySelector<HTMLElement>('tp-toast-notification')!;
    expect(host.style.width).toBe('320px');
    expect(toast.style.width).toBe('320px');
    expect(toast.style.height).toBe('60px');
  });

  it.each([
    ['top-left', 'flex-start'],
    ['bottom-right', 'flex-end'],
    ['top-center', 'center'],
  ])('aligns differently sized items to the %s position', async (position, alignment) => {
    fixture.componentRef.setInput('toastPosition', position);
    fixture.componentRef.setInput('toasts', [
      { id: 1, type: 'info', content: 'Toast', width: '500px' },
    ]);
    await fixture.whenStable();

    const stack = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.tp-toast-notification-container__stack',
    );
    expect(stack?.style.alignItems).toBe(alignment);
  });
  it('reuses the unused string context while keeping mutable template contexts fresh', () => {
    const component = fixture.componentInstance as unknown as {
      contentContext: (toast: TpToastNotificationItem) => Record<string, unknown>;
    };
    const stringToast: TpToastNotificationItem = { id: 1, type: 'info', content: 'Text' };
    expect(component.contentContext(stringToast)).toBe(component.contentContext(stringToast));
    const templateToast: TpToastNotificationItem = {
      id: 2,
      type: 'info',
      content: {} as TemplateRef<unknown>,
      context: { type: 'custom', count: 1 },
    };
    expect(component.contentContext(templateToast)).toMatchObject({
      type: 'custom',
      count: 1,
      toast: templateToast,
    });
    templateToast.context!['count'] = 2;
    expect(component.contentContext(templateToast)['count']).toBe(2);
  });
});
