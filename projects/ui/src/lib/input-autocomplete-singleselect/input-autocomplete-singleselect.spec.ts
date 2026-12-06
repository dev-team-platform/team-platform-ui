import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { TpInputAutocompleteSingleselect } from './input-autocomplete-singleselect';

describe('InputAutocompleteSingleselect', () => {
  let component: TpInputAutocompleteSingleselect;
  let fixture: ComponentFixture<TpInputAutocompleteSingleselect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TpInputAutocompleteSingleselect],
    }).compileComponents();

    fixture = TestBed.createComponent(TpInputAutocompleteSingleselect);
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

    expect(
      formField.style.getPropertyValue('--tp-input-autocomplete-singleselect-focus-color'),
    ).toBe('var(--tp-color-red-600)');
  });

  it('shows exactly one check for a selected value when reopening suggestions', async () => {
    fixture.componentRef.setInput('options', ['Platform API', 'Platform UI']);
    fixture.componentRef.setInput('color', 'red');
    component.value.set('Platform API');
    fixture.detectChanges();
    await fixture.whenStable();

    const trigger = (component as unknown as { suggestionsTrigger: () => { openPanel: () => void } }).suggestionsTrigger();
    trigger.openPanel();
    fixture.detectChanges();
    await fixture.whenStable();

    const selected = document.querySelector('.tp-input-autocomplete-singleselect__panel .tp-input-autocomplete-singleselect__option--selected') as HTMLElement;
    expect(selected?.textContent?.trim()).toBe('Platform API');
    expect(selected.querySelectorAll('mat-pseudo-checkbox')).toHaveLength(1);
    expect(selected.style.getPropertyValue('--mat-option-selected-state-layer-color')).toBe('');
    expect(document.querySelectorAll('.tp-input-autocomplete-singleselect__panel mat-pseudo-checkbox')).toHaveLength(1);
    expect(component.value()).toBe('Platform API');
  });

  it('should allow overriding loading and no-results messages', () => {
    fixture.componentRef.setInput('loadingMessage', 'Fetching projects');
    fixture.componentRef.setInput('noResultsMessage', 'No projects found');

    expect(component.loadingMessage()).toBe('Fetching projects');
    expect(component.noResultsMessage()).toBe('No projects found');
  });

  it('should update its single value and emit the trimmed search text', () => {
    const onSearch = vi.fn();
    component.onSearch.subscribe(onSearch);

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = ' Custom project ';
    input.dispatchEvent(new Event('input'));

    expect(component.value()).toBe(' Custom project ');
    expect(onSearch).toHaveBeenCalledWith('Custom project');
  });

  it('should display server-provided object options using displayWith', async () => {
    const options = [
      { id: 'ng', name: 'Angular' },
      { id: 'rx', name: 'React' },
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
    expect(optionText.call(component, options[0])).toBe('Angular');

    const selectOption = (
      component as unknown as { selectOption: (event: { option: { value: unknown } }) => void }
    ).selectOption;
    selectOption.call(component, { option: { value: options[1] } });

    expect(component.value()).toBe(options[1]);
    expect((component as unknown as { inputText: () => string }).inputText()).toBe('React');
  });

  it('should emit an empty search when the input is cleared', () => {
    const onSearch = vi.fn();
    component.onSearch.subscribe(onSearch);

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = '';
    input.dispatchEvent(new Event('input'));

    expect(onSearch).toHaveBeenCalledWith('');
  });

  it('should show a clear button for a value and clear it on click', async () => {
    const onSearch = vi.fn();
    component.onSearch.subscribe(onSearch);
    fixture.componentRef.setInput('options', ['Platform API', 'Platform UI']);
    component.value.set('Platform API');
    fixture.detectChanges();
    await fixture.whenStable();

    const trigger = (
      component as unknown as {
        suggestionsTrigger: () => {
          autocomplete: {
            options: {
              first: { selected: boolean; select: (emitEvent?: boolean) => void };
            };
          };
        };
      }
    ).suggestionsTrigger();
    const selectedOption = trigger.autocomplete.options.first;
    selectedOption.select(false);
    expect(selectedOption.selected).toBe(true);

    const clearButton = fixture.nativeElement.querySelector(
      '.tp-input-autocomplete-singleselect__clear',
    ) as HTMLButtonElement;

    expect(clearButton).toBeTruthy();
    expect(clearButton.querySelector('.tp-icon')?.textContent?.trim()).toBe('close');

    clearButton.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.value()).toBeNull();
    expect(selectedOption.selected).toBe(false);
    expect(component.touched()).toBe(true);
    expect(onSearch).toHaveBeenCalledWith('');
    expect(
      fixture.nativeElement.querySelector('.tp-input-autocomplete-singleselect__clear'),
    ).toBeNull();
  });

  it('should show the required error after an empty input is touched', async () => {
    fixture.componentRef.setInput('required', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    await fixture.whenStable();

    const error = fixture.nativeElement.querySelector(
      '.tp-input-autocomplete-singleselect__error',
    ) as HTMLElement;

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(error.textContent?.trim()).toBe('This field is required');
  });
});
