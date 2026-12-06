import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TpInputSingleselect } from './input-singleselect';

describe('InputSingleselect', () => {
  let component: TpInputSingleselect;
  let fixture: ComponentFixture<TpInputSingleselect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TpInputSingleselect],
    }).compileComponents();

    fixture = TestBed.createComponent(TpInputSingleselect);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should default to a 40px height and a 48px maximum', () => {
    expect(component.height()).toBe('var(--tp-control-height-md)');
    expect(component.maxHeight()).toBe('var(--tp-control-height-lg)');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should use its color for the focus ring', async () => {
    fixture.componentRef.setInput('color', 'red');
    fixture.detectChanges();
    await fixture.whenStable();

    const formField = fixture.nativeElement.querySelector('mat-form-field') as HTMLElement;

    expect(formField.style.getPropertyValue('--tp-input-singleselect-focus-color')).toBe(
      'var(--tp-color-red-600)',
    );
  });

  it('shows a single selected indicator and keeps selection when the field color changes', async () => {
    fixture.componentRef.setInput('options', ['Platform API', 'Platform UI']);
    fixture.componentRef.setInput('color', 'red');
    component.value.set('Platform API');
    fixture.detectChanges();
    await fixture.whenStable();

    (fixture.nativeElement.querySelector('mat-select') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    const selected = document.querySelector('.tp-input-singleselect__panel .tp-input-singleselect__option--selected') as HTMLElement;
    expect(selected?.textContent?.trim()).toBe('Platform API');
    expect(selected.querySelectorAll('mat-pseudo-checkbox')).toHaveLength(1);
    expect(selected.style.getPropertyValue('--mat-option-selected-state-layer-color')).toBe('');
    expect(component.value()).toBe('Platform API');
  });

  it('should allow overriding loading and no-results messages', () => {
    fixture.componentRef.setInput('loadingMessage', 'Fetching projects');
    fixture.componentRef.setInput('noResultsMessage', 'No projects found');

    expect(component.loadingMessage()).toBe('Fetching projects');
    expect(component.noResultsMessage()).toBe('No projects found');
  });

  it('should keep one selected value', () => {
    const selectOption = (
      component as unknown as { selectOption: (event: { value: string }) => void }
    ).selectOption;

    selectOption.call(component, { value: 'Platform UI' });

    expect(component.value()).toBe('Platform UI');
  });

  it('should clear the selected value from its trailing button', () => {
    component.value.set('Platform UI');
    fixture.detectChanges();

    const clearButton = fixture.nativeElement.querySelector(
      '.tp-input-singleselect__clear',
    ) as HTMLButtonElement;
    clearButton.click();

    expect(component.value()).toBeNull();
  });

  it('should accept the provided options', async () => {
    fixture.componentRef.setInput('options', ['Platform API', 'Platform UI']);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.options()).toEqual(['Platform API', 'Platform UI']);
  });

  it('should display and keep object options as their selected value', async () => {
    const options = [
      { id: 1, name: 'Platform API' },
      { id: 2, name: 'Platform UI' },
    ];
    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('displayWith', (option: unknown) =>
      typeof option === 'object' && option !== null
        ? (option as { name: string }).name
        : String(option),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    const optionText = (component as unknown as { optionText: (option: unknown) => string })
      .optionText;
    expect(optionText.call(component, options[0])).toBe('Platform API');

    const selectOption = (
      component as unknown as { selectOption: (event: { value: unknown }) => void }
    ).selectOption;
    selectOption.call(component, { value: options[1] });

    expect(component.value()).toBe(options[1]);
  });

  it('should show the required error after the select loses focus', async () => {
    fixture.componentRef.setInput('required', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const select = fixture.nativeElement.querySelector('mat-select') as HTMLElement;
    select.dispatchEvent(new Event('focusout'));
    fixture.detectChanges();
    await fixture.whenStable();

    const error = fixture.nativeElement.querySelector(
      '.tp-input-singleselect__error',
    ) as HTMLElement;

    expect(error.textContent?.trim()).toBe('This field is required');
  });
});
