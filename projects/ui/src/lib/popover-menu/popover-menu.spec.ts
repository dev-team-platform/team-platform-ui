import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TpPopoverMenu } from './popover-menu';

describe('TpPopoverMenu', () => {
  let component: TpPopoverMenu;
  let fixture: ComponentFixture<TpPopoverMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TpPopoverMenu],
    }).compileComponents();

    fixture = TestBed.createComponent(TpPopoverMenu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the menu open for a control’s separately rendered content and closes for outside clicks', async () => {
    component.openPopover();
    fixture.detectChanges();
    await fixture.whenStable();

    const panel = document.querySelector('.tp-popover-menu__panel') as HTMLElement;
    const control = document.createElement('input');
    const calendar = document.createElement('div');
    const day = document.createElement('button');
    control.setAttribute('aria-owns', 'test-calendar');
    calendar.id = 'test-calendar';
    calendar.appendChild(day);
    panel.appendChild(control);
    document.body.appendChild(calendar);

    try {
      day.click();
      expect(component.open()).toBe(true);

      document.body.click();
      expect(component.open()).toBe(false);
    } finally {
      calendar.remove();
    }
  });
});
