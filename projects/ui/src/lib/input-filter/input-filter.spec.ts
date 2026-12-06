import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TpInputFilter } from './input-filter';

describe('TpInputFilter', () => {
  let component: TpInputFilter;
  let fixture: ComponentFixture<TpInputFilter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TpInputFilter] }).compileComponents();
    fixture = TestBed.createComponent(TpInputFilter);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should default to a 40px height and a 48px maximum', () => {
    expect(component.height()).toBe('var(--tp-control-height-md)');
    expect(component.maxHeight()).toBe('var(--tp-control-height-lg)');
  });

  it('renders the input read-only and supports parent-controlled values', async () => {
    fixture.componentRef.setInput('value', 'Project Alpha');
    fixture.detectChanges();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('Project Alpha');
    input.value = 'Changed locally';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.value()).toBe('Project Alpha');
  });

  it('opens a top-start popover sized to the input and emits open', async () => {
    const onOpen = vi.fn();
    component.onOpen.subscribe(onOpen);
    fixture.nativeElement.querySelector('.tp-input-filter__field').click();
    fixture.detectChanges();
    await fixture.whenStable();

    const panel = document.querySelector('.tp-popover-menu__panel') as HTMLElement;
    const field = fixture.nativeElement.querySelector('.tp-input-filter__field') as HTMLElement;
    expect(panel).toBeTruthy();
    expect(panel.getBoundingClientRect().width).toBeCloseTo(field.getBoundingClientRect().width);
    expect(component.open()).toBe(true);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('measures width once per open and supports parent-controlled opening', async () => {
    const field = fixture.nativeElement.querySelector('.tp-input-filter__field') as HTMLElement;
    const width = (
      component as unknown as { measuredPopoverWidth: { set: (value: number) => void } }
    ).measuredPopoverWidth;
    const measure = vi.spyOn(width, 'set');
    field.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(measure).toHaveBeenCalledTimes(1);
    component.open.set(false);
    fixture.detectChanges();
    component.open.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(measure).toHaveBeenCalledTimes(2);
  });

  it('refreshes width on another click while open without emitting open twice', async () => {
    const opened = vi.fn();
    component.onOpen.subscribe(opened);
    const field = fixture.nativeElement.querySelector('.tp-input-filter__field') as HTMLElement;
    const width = (
      component as unknown as { measuredPopoverWidth: { set: (value: number) => void } }
    ).measuredPopoverWidth;
    const measure = vi.spyOn(width, 'set');
    field.click();
    fixture.detectChanges();
    await fixture.whenStable();
    field.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(measure).toHaveBeenCalledTimes(2);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('skips width measurement when a menu width is configured', async () => {
    fixture.componentRef.setInput('menuWidth', '360px');
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('.tp-input-filter__field') as HTMLElement;
    const width = (
      component as unknown as { measuredPopoverWidth: { set: (value: number) => void } }
    ).measuredPopoverWidth;
    const measure = vi.spyOn(width, 'set');
    field.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(measure).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLElement>('.tp-popover-menu__panel')?.style.width).toBe(
      '360px',
    );
  });

  it('does not open while disabled', async () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('.tp-input-filter__field').click();
    fixture.detectChanges();
    expect(component.open()).toBe(false);
    expect(document.querySelector('.tp-popover-menu__panel')).toBeNull();
  });
});
