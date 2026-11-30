import { ChangeDetectionStrategy, Component, PLATFORM_ID, provideZoneChangeDetection, ViewChild } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick, waitForAsync } from '@angular/core/testing';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';

import { CountryISO } from './enums/country-iso.enum';
import { PhoneNumberFormat } from './enums/phone-number-format.enum';
import { SearchCountryField } from './enums/search-country-field.enum';
import { ChangeData } from './interfaces/change-data';
import { Country } from './model/country.model';
import { NgxIntlTelInputComponent } from './ngx-intl-tel-input.component';
import { NgxIntlTelInputModule } from './ngx-intl-tel-input.module';

@Component({
    template: `
    <form [formGroup]="form" [style.padding-top.px]="offsetTop">
      <ngx-intl-tel-input
        formControlName="phone"
        [preferredCountries]="preferredCountries"
        [onlyCountries]="onlyCountries"
        [excludeCountries]="excludeCountries"
        [selectedCountryISO]="selectedCountryISO"
        [selectFirstCountry]="selectFirstCountry"
        [separateDialCode]="separateDialCode"
        [numberFormat]="numberFormat"
        [enableAutoCountrySelect]="enableAutoCountrySelect"
        [enablePlaceholder]="enablePlaceholder"
        [customPlaceholder]="customPlaceholder"
        [searchCountryFlag]="searchCountryFlag"
        [searchCountryField]="searchCountryField"
        [searchCountryPlaceholder]="searchCountryPlaceholder"
        [phoneValidation]="phoneValidation"
        [cssClass]="cssClass"
        [inputId]="inputId"
        [maxLength]="maxLength"
        [dropdownPlacement]="dropdownPlacement"
        (countryChange)="onCountryChange($event)"
      ></ngx-intl-tel-input>
    </form>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
class TestHostComponent {
  @ViewChild(NgxIntlTelInputComponent) telInput!: NgxIntlTelInputComponent;

  form = new FormGroup({
    phone: new FormControl<any>(null),
  });

  preferredCountries: string[] = [];
  onlyCountries: string[] = [];
  excludeCountries: CountryISO[] = [];
  selectedCountryISO!: CountryISO;
  selectFirstCountry = true;
  separateDialCode = false;
  numberFormat: PhoneNumberFormat = PhoneNumberFormat.International;
  enableAutoCountrySelect = true;
  enablePlaceholder = true;
  customPlaceholder!: string;
  searchCountryFlag = false;
  searchCountryField: SearchCountryField[] = [SearchCountryField.All];
  searchCountryPlaceholder = 'Search Country';
  phoneValidation = true;
  cssClass = 'form-control';
  inputId = 'phone';
  maxLength!: number;
  dropdownPlacement: 'bottom' | 'top' = 'bottom';
  offsetTop = 0;

  countryChanges: Country[] = [];

  onCountryChange(country: Country): void {
    this.countryChanges.push(country);
  }
}

describe('NgxIntlTelInputComponent (characterization)', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let component: NgxIntlTelInputComponent;

  function setup(configure?: (h: TestHostComponent) => void): void {
    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    if (configure) {
      configure(host);
    }
    fixture.detectChanges();
    tick(10);
    fixture.detectChanges();
    component = host.telInput;
  }

  function getTelInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('input[type="tel"]');
  }

  function getToggle(): HTMLElement {
    return fixture.nativeElement.querySelector('.iti__selected-flag');
  }

  function getFlagContainer(): HTMLElement {
    return fixture.nativeElement.querySelector('.iti__flag-container');
  }

  function getDropdownContent(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.iti__dropdown-content');
  }

  /** Aria renders the popup and the listbox state over a few render passes. */
  function settle(): void {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      tick(10);
    }
    fixture.detectChanges();
  }

  function openDropdown(): void {
    getToggle().click();
    settle();
  }

  function typePhone(value: string): void {
    const input = getTelInput();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [TestHostComponent],
      imports: [FormsModule, ReactiveFormsModule, NgxIntlTelInputModule],
      providers: [provideZoneChangeDetection()],
    }).compileComponents();
  }));

  it('should create with default inputs and DOM structure', fakeAsync(() => {
    setup();

    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iti.iti--allow-dropdown')).toBeTruthy();
    expect(getFlagContainer()).toBeTruthy();
    expect(getToggle()).toBeTruthy();
    expect(getTelInput().classList.contains('iti__tel-input')).toBeTrue();
    expect(getTelInput().classList.contains('form-control')).toBeTrue();
    expect(getTelInput().id).toBe('phone');
    expect(getDropdownContent()).toBeNull();
    expect(getFlagContainer().classList.contains('open')).toBeFalse();
  }));

  describe('typing a number and ChangeData', () => {
    it('emits full ChangeData for a valid national number in selected country', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
      });

      typePhone('2015550123');

      const value: ChangeData = host.form.controls.phone.value;
      expect(value).toEqual({
        number: '2015550123',
        internationalNumber: '+1 201-555-0123',
        nationalNumber: '(201) 555-0123',
        e164Number: '+12015550123',
        countryCode: 'US',
        dialCode: '+1',
      });
    }));

    it('emits null when the phone input is cleared', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
      });

      typePhone('2015550123');
      expect(host.form.controls.phone.value).not.toBeNull();

      typePhone('');
      expect(host.form.controls.phone.value).toBeNull();
    }));

    it('auto-selects country from international dial code and area code when enableAutoCountrySelect is true', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.Germany;
        h.enableAutoCountrySelect = true;
      });

      typePhone('+1 416 555 0123');

      expect(component.selectedCountry.iso2).toBe(CountryISO.Canada);
      const value: ChangeData = host.form.controls.phone.value;
      expect(value.countryCode).toBe('CA');
      expect(value.dialCode).toBe('+1');
      expect(value.e164Number).toBe('+14165550123');
    }));

    it('does not auto-switch country when enableAutoCountrySelect is false', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.Germany;
        h.enableAutoCountrySelect = false;
      });

      typePhone('+44 7400 123456');

      expect(component.selectedCountry.iso2).toBe(CountryISO.Germany);
      const value: ChangeData = host.form.controls.phone.value;
      expect(value.countryCode).toBe('DE');
      expect(value.dialCode).toBe('+49');
    }));

    it('emits ChangeData with empty formatted strings for unparseable text', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
      });

      typePhone('abc');

      expect(host.form.controls.phone.value).toEqual({
        number: 'abc',
        internationalNumber: '',
        nationalNumber: '',
        e164Number: '',
        countryCode: 'US',
        dialCode: '+1',
      });
    }));

    it('restores ChangeData passed via writeValue after 1ms timeout', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.Germany;
      });

      const persisted: ChangeData = {
        number: '+44 7400 123456',
        internationalNumber: '+44 7400 123456',
        nationalNumber: '07400 123456',
        e164Number: '+447400123456',
        countryCode: 'GB',
        dialCode: '+44',
      };
      host.form.controls.phone.setValue(persisted);
      expect(component.phoneNumber).toBe(persisted as any);

      tick(1);
      fixture.detectChanges();

      expect(component.phoneNumber).toBe('+44 7400 123456');
      expect(component.selectedCountry.iso2).toBe(CountryISO.UnitedKingdom);
      expect(host.form.controls.phone.value.e164Number).toBe('+447400123456');
    }));

    it('marks control touched on tel input blur', fakeAsync(() => {
      setup();
      expect(host.form.controls.phone.touched).toBeFalse();

      getTelInput().dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(host.form.controls.phone.touched).toBeTrue();
    }));
  });

  describe('selecting a country and countryChange', () => {
    it('emits countryChange on init when selectFirstCountry is true and on selection', fakeAsync(() => {
      setup((h) => {
        h.preferredCountries = [CountryISO.UnitedKingdom, CountryISO.UnitedStates];
      });

      expect(host.countryChanges.length).toBe(1);
      expect(host.countryChanges[0].iso2).toBe(CountryISO.UnitedKingdom);

      openDropdown();

      expect(getFlagContainer().classList.contains('open') || getFlagContainer().classList.contains('show')).toBeTrue();
      expect(getDropdownContent()).toBeTruthy();

      const deItem: HTMLElement = fixture.nativeElement.querySelector('#iti-0__item-de');
      expect(deItem).toBeTruthy();

      const focusSpy = spyOn(getTelInput(), 'focus');
      deItem.click();
      fixture.detectChanges();
      tick(10);
      fixture.detectChanges();

      expect(component.selectedCountry.iso2).toBe(CountryISO.Germany);
      expect(host.countryChanges.length).toBe(2);
      expect(host.countryChanges[1].iso2).toBe(CountryISO.Germany);
      expect(focusSpy).toHaveBeenCalled();
      expect(host.form.controls.phone.value).toBeNull();
    }));

    it('re-emits ChangeData when selecting a country while a phone number is entered', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
      });

      typePhone('30123456');

      const deCountry = component.allCountries.find((c) => c.iso2 === CountryISO.Germany)!;
      component.onCountrySelect(deCountry, getTelInput());
      fixture.detectChanges();

      const value: ChangeData = host.form.controls.phone.value;
      expect(value).toEqual({
        number: '30123456',
        internationalNumber: '+49 30 123456',
        nationalNumber: '030 123456',
        e164Number: '+4930123456',
        countryCode: 'DE',
        dialCode: '+49',
      });
    }));
  });

  describe('separateDialCode and numberFormat', () => {
    it('adds separate-dial-code classes, shows .selected-dial-code, and strips dial code from number and placeholder', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.Germany;
        h.separateDialCode = true;
        h.numberFormat = PhoneNumberFormat.International;
      });

      const itiEl: HTMLElement = fixture.nativeElement.querySelector('.iti');
      expect(itiEl.classList.contains('separate-dial-code')).toBeTrue();
      expect(itiEl.classList.contains('iti-sdc-3')).toBeTrue();

      const dialCodeEl: HTMLElement = fixture.nativeElement.querySelector('.selected-dial-code');
      expect(dialCodeEl).toBeTruthy();
      expect(dialCodeEl.textContent?.trim()).toBe('+49');

      expect(component.resolvePlaceholder().startsWith('+49')).toBeFalse();

      typePhone('30123456');
      const value: ChangeData = host.form.controls.phone.value;
      expect(value.number).toBe('30 123456');
      expect(value.internationalNumber).toBe('+49 30 123456');
      expect(value.dialCode).toBe('+49');
    }));

    it('formats placeholders according to numberFormat', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.numberFormat = PhoneNumberFormat.National;
      });
      const nationalPlaceholder = component.resolvePlaceholder();

      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.numberFormat = PhoneNumberFormat.International;
      });
      const intlPlaceholder = component.resolvePlaceholder();

      expect(nationalPlaceholder).toMatch(/^\(\d{3}\)/);
      expect(intlPlaceholder).toMatch(/^\+1 /);
    }));

    it('uses customPlaceholder when provided', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.customPlaceholder = 'Enter mobile';
      });

      expect(component.resolvePlaceholder()).toBe('Enter mobile');
    }));
  });

  describe('preferredCountries, onlyCountries, excludeCountries, and selectedCountryISO', () => {
    it('renders preferred countries and divider in the dropdown', fakeAsync(() => {
      setup((h) => {
        h.preferredCountries = [CountryISO.UnitedStates, CountryISO.Germany];
      });

      openDropdown();

      const preferredItems = fixture.nativeElement.querySelectorAll('.iti__country.iti__preferred');
      const divider = fixture.nativeElement.querySelector('.iti__divider');
      expect(preferredItems.length).toBe(2);
      expect(divider).toBeTruthy();
    }));

    it('updates preferredCountries on input change', fakeAsync(() => {
      setup((h) => {
        h.preferredCountries = [CountryISO.UnitedStates];
      });
      expect(component.preferredCountriesInDropDown.map((c) => c.iso2)).toEqual([CountryISO.UnitedStates]);

      host.preferredCountries = [CountryISO.Canada, CountryISO.India];
      fixture.detectChanges();

      expect(component.preferredCountriesInDropDown.map((c) => c.iso2)).toEqual([
        CountryISO.Canada,
        CountryISO.India,
      ]);
    }));

    it('restricts countries with onlyCountries', fakeAsync(() => {
      setup((h) => {
        h.onlyCountries = [CountryISO.Germany, CountryISO.France];
      });

      expect(component.allCountries.map((c) => c.iso2)).toEqual([CountryISO.France, CountryISO.Germany]);
    }));

    it('removes countries with excludeCountries from both allCountries and preferredCountries', fakeAsync(() => {
      setup((h) => {
        h.preferredCountries = [CountryISO.Russia, CountryISO.Ukraine];
        h.excludeCountries = [CountryISO.Russia];
      });

      expect(component.allCountries.some((c) => c.iso2 === CountryISO.Russia)).toBeFalse();
      expect(component.preferredCountriesInDropDown.map((c) => c.iso2)).toEqual([CountryISO.Ukraine]);
    }));

    it('updates selectedCountry when selectedCountryISO input changes', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
      });
      expect(component.selectedCountry.iso2).toBe(CountryISO.UnitedStates);

      host.selectedCountryISO = CountryISO.France;
      fixture.detectChanges();

      expect(component.selectedCountry.iso2).toBe(CountryISO.France);
    }));

    it('ignores selectedCountryISO if it is excluded', fakeAsync(() => {
      setup((h) => {
        h.excludeCountries = [CountryISO.Russia];
        h.selectedCountryISO = CountryISO.Russia;
      });

      expect(component.selectedCountry.iso2).not.toBe(CountryISO.Russia);
    }));
  });

  describe('disabled state', () => {
    it('disables the input, adds .disabled on flag container, and prevents opening dropdown', fakeAsync(() => {
      setup();

      host.form.controls.phone.disable();
      fixture.detectChanges();
      tick(10);
      fixture.detectChanges();

      expect(component.disabled).toBeTrue();
      expect(getTelInput().disabled).toBeTrue();
      expect(getFlagContainer().classList.contains('disabled')).toBeTrue();

      openDropdown();

      expect(getDropdownContent()).toBeNull();
      expect(getFlagContainer().classList.contains('open')).toBeFalse();

      host.form.controls.phone.enable();
      fixture.detectChanges();
      tick(10);
      fixture.detectChanges();

      expect(component.disabled).toBeFalse();
      expect(getTelInput().disabled).toBeFalse();
      expect(getFlagContainer().classList.contains('disabled')).toBeFalse();
    }));
  });

  describe('phoneNumberValidator', () => {
    it('marks valid phone numbers as valid and invalid phone numbers with validatePhoneNumber error', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.phoneValidation = true;
      });

      typePhone('2015550123');
      expect(host.form.controls.phone.valid).toBeTrue();
      expect(host.form.controls.phone.errors).toBeNull();
      expect(getTelInput().validationMessage).toBe('');

      typePhone('123');
      expect(host.form.controls.phone.invalid).toBeTrue();
      expect(host.form.controls.phone.errors).toEqual({ validatePhoneNumber: { valid: false } });
      expect(getTelInput().validationMessage).toBe('Invalid field.');
    }));

    it('works together with Validators.required on empty and unparseable values', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.phoneValidation = true;
        h.form.controls.phone.setValidators([Validators.required]);
      });

      expect(host.form.controls.phone.errors).toEqual({ required: true });

      typePhone('not-a-number');
      expect(host.form.controls.phone.errors).toEqual({ validatePhoneNumber: { valid: false } });
    }));

    it('validates the typed Ukrainian number, not the placeholder example', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.Ukraine;
        h.separateDialCode = true;
        h.phoneValidation = true;
      });

      expect(component.resolvePlaceholder()).toBe('31 123 4567');

      typePhone('12');
      expect(host.form.controls.phone.value.number).toBe('12');
      expect(host.form.controls.phone.errors).toEqual({ validatePhoneNumber: { valid: false } });

      typePhone('501234567');
      expect(host.form.controls.phone.value.number).toBe('50 123 4567');
      expect(host.form.controls.phone.value.e164Number).toBe('+380501234567');
      expect(host.form.controls.phone.errors).toBeNull();
    }));

    it('re-validates against the country picked from the list', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.Germany;
        h.separateDialCode = true;
        h.phoneValidation = true;
      });

      typePhone('12');
      expect(host.form.controls.phone.errors).toEqual({ validatePhoneNumber: { valid: false } });

      const ua = component.allCountries.find((c) => c.iso2 === CountryISO.Ukraine)!;
      component.onCountrySelect(ua, getTelInput());
      fixture.detectChanges();

      expect(host.form.controls.phone.value.countryCode).toBe('UA');
      expect(host.form.controls.phone.errors).toEqual({ validatePhoneNumber: { valid: false } });
    }));

    it('skips phone validation when phoneValidation is false', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.phoneValidation = false;
      });

      typePhone('123');
      expect(host.form.controls.phone.valid).toBeTrue();
      expect(host.form.controls.phone.errors).toBeNull();
    }));
  });

  describe('dropdownPlacement', () => {
    /** The lib tests load no intl-tel-input CSS, so the list gets a height that fits above an offset field. */
    let style: HTMLStyleElement;

    beforeEach(() => {
      style = document.createElement('style');
      style.textContent = '.iti__country-list { max-height: 100px; overflow-y: auto; }';
      document.head.appendChild(style);
    });

    afterEach(() => style.remove());

    function isAbove(): boolean {
      return getDropdownContent()!.classList.contains('iti__dropdown--above');
    }

    it('opens below the field by default, even with room above', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.offsetTop = 300;
      });
      openDropdown();
      expect(isAbove()).toBeFalse();
    }));

    it('opens above the field with top when the list fits above it', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.dropdownPlacement = 'top';
        h.offsetTop = 300;
      });
      openDropdown();
      expect(isAbove()).toBeTrue();
      expect(getDropdownContent()!.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        getTelInput().getBoundingClientRect().top
      );
    }));

    it('opens below the field with top when the list does not fit above it', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.dropdownPlacement = 'top';
      });
      openDropdown();
      expect(isAbove()).toBeFalse();
    }));

    it('picks the side again on every opening', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.dropdownPlacement = 'top';
        h.offsetTop = 300;
      });
      openDropdown();
      expect(isAbove()).toBeTrue();

      getToggle().click();
      settle();
      host.offsetTop = 0;
      fixture.detectChanges();
      openDropdown();
      expect(isAbove()).toBeFalse();
    }));

    it('opens above the field without the search box too', fakeAsync(() => {
      setup((h) => {
        h.dropdownPlacement = 'top';
        h.offsetTop = 300;
      });
      openDropdown();
      expect(isAbove()).toBeTrue();
    }));
  });

  describe('search filtering', () => {
    /** Gives the list a scroll box (the lib tests load no intl-tel-input CSS) and returns a visibility check. */
    function constrainList(): (el: HTMLElement) => boolean {
      const list: HTMLElement = fixture.nativeElement.querySelector('.iti__country-list');
      list.style.maxHeight = '60px';
      list.style.overflowY = 'auto';
      return (el) => el.offsetTop >= list.scrollTop && el.offsetTop + el.offsetHeight <= list.scrollTop + list.clientHeight;
    }

    function search(text: string): void {
      component.countrySearchText = text;
      component.searchCountry();
      settle();
    }

    it('renders search box when searchCountryFlag is true and scrolls matched country into view', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.searchCountryField = [SearchCountryField.All];
      });

      openDropdown();

      const searchInput: HTMLInputElement = fixture.nativeElement.querySelector('#country-search-box');
      expect(searchInput).toBeTruthy();

      const germanyEl: HTMLElement = fixture.nativeElement.querySelector('#iti-0__item-de');
      const isVisible = constrainList();
      expect(isVisible(germanyEl)).toBeFalse();

      search('Germ');

      expect(searchInput.getAttribute('aria-activedescendant')).toBe('iti-0__item-de');
      expect(isVisible(germanyEl)).toBeTrue();
    }));

    it('searches by dialCode when SearchCountryField.DialCode is configured', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.searchCountryField = [SearchCountryField.DialCode];
      });

      openDropdown();

      const uaEl: HTMLElement = fixture.nativeElement.querySelector('#iti-0__item-ua');
      const isVisible = constrainList();

      search('380');

      expect(uaEl.getAttribute('data-active')).toBe('true');
      expect(isVisible(uaEl)).toBeTrue();
    }));

    it('searches by iso2 when SearchCountryField.Iso2 is configured', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
        h.searchCountryField = [SearchCountryField.Iso2];
      });

      openDropdown();

      const jpEl: HTMLElement = fixture.nativeElement.querySelector('#iti-0__item-jp');
      const isVisible = constrainList();

      search('jp');

      expect(jpEl.getAttribute('data-active')).toBe('true');
      expect(isVisible(jpEl)).toBeTrue();
    }));
  });

  describe('Angular Aria combobox accessibility and keyboard navigation', () => {
    function dispatchKey(el: HTMLElement, key: string): void {
      el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      settle();
    }

    it('exposes combobox ARIA attributes in closed and open states', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
        h.preferredCountries = [CountryISO.UnitedStates, CountryISO.Germany];
      });

      const toggle = getToggle();
      expect(toggle.getAttribute('role')).toBe('combobox');
      expect(toggle.getAttribute('aria-haspopup')).toBe('listbox');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-controls')).toBeNull();
      expect(toggle.getAttribute('tabindex')).toBe('0');

      openDropdown();

      const listbox: HTMLElement = fixture.nativeElement.querySelector('ul.iti__country-list');
      expect(getFlagContainer().classList.contains('open')).toBeTrue();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(toggle.getAttribute('aria-controls')).toBe(listbox.id);
      expect(listbox.getAttribute('role')).toBe('listbox');
      expect(fixture.nativeElement.querySelectorAll('li[role="option"]').length).toBeGreaterThan(2);
      expect(fixture.nativeElement.querySelector('.iti__divider')?.getAttribute('role')).toBe('separator');
    }));

    it('opens on Enter, Space, and ArrowDown with the selected country active', fakeAsync(() => {
      setup((h) => {
        h.onlyCountries = [CountryISO.France, CountryISO.Germany, CountryISO.UnitedStates];
        h.selectedCountryISO = CountryISO.Germany;
      });

      dispatchKey(getToggle(), 'Enter');
      expect(getDropdownContent()).toBeTruthy();
      expect(getToggle().getAttribute('aria-activedescendant')).toBe('iti-0__item-de');

      dispatchKey(getToggle(), 'Escape');
      expect(getDropdownContent()).toBeNull();

      dispatchKey(getToggle(), ' ');
      expect(getDropdownContent()).toBeTruthy();

      dispatchKey(getToggle(), 'Escape');
      expect(getDropdownContent()).toBeNull();

      dispatchKey(getToggle(), 'ArrowDown');
      expect(getDropdownContent()).toBeTruthy();
      expect(getToggle().getAttribute('aria-activedescendant')).toBe('iti-0__item-de');
    }));

    it('opens the search dialog from the toggle on Enter, Space, and ArrowDown', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
      });

      for (const key of ['Enter', ' ', 'ArrowDown']) {
        dispatchKey(getToggle(), key);
        expect(getDropdownContent()).toBeTruthy();
        expect(getToggle().getAttribute('aria-expanded')).toBe('true');
        dispatchKey(fixture.nativeElement.querySelector('#country-search-box'), 'Escape');
        expect(getDropdownContent()).toBeNull();
      }
    }));

    it('navigates options with ArrowDown, ArrowUp, Home, End, and type-ahead, and selects on Enter', fakeAsync(() => {
      setup((h) => {
        h.onlyCountries = [CountryISO.France, CountryISO.Germany, CountryISO.Japan, CountryISO.UnitedStates];
        h.selectedCountryISO = CountryISO.France;
        h.searchCountryFlag = false;
      });

      const toggle = getToggle();
      dispatchKey(toggle, 'ArrowDown');
      expect(toggle.getAttribute('aria-activedescendant')).toBe('iti-0__item-fr');

      dispatchKey(toggle, 'ArrowDown');
      expect(toggle.getAttribute('aria-activedescendant')).toBe('iti-0__item-de');
      expect(fixture.nativeElement.querySelector('#iti-0__item-de')?.getAttribute('data-active')).toBe('true');

      dispatchKey(toggle, 'End');
      expect(toggle.getAttribute('aria-activedescendant')).toBe('iti-0__item-us');

      dispatchKey(toggle, 'Home');
      expect(toggle.getAttribute('aria-activedescendant')).toBe('iti-0__item-fr');

      dispatchKey(toggle, 'ArrowUp');
      expect(toggle.getAttribute('aria-activedescendant')).toBe('iti-0__item-us');

      // Type-ahead to Japan
      dispatchKey(toggle, 'j');
      expect(toggle.getAttribute('aria-activedescendant')).toBe('iti-0__item-jp');

      const focusSpy = spyOn(getTelInput(), 'focus');
      dispatchKey(toggle, 'Enter');

      expect(getDropdownContent()).toBeNull();
      expect(component.selectedCountry.iso2).toBe(CountryISO.Japan);
      expect(focusSpy).toHaveBeenCalled();

      tick(600);
    }));

    it('selects on Space unless Space continues a type-ahead', fakeAsync(() => {
      setup((h) => {
        h.onlyCountries = [CountryISO.France, CountryISO.UnitedKingdom, CountryISO.UnitedStates];
        h.selectedCountryISO = CountryISO.France;
      });

      const toggle = getToggle();
      dispatchKey(toggle, 'Enter');
      dispatchKey(toggle, 'u');
      dispatchKey(toggle, ' ');
      expect(getDropdownContent()).toBeTruthy();
      expect(component.selectedCountry.iso2).toBe(CountryISO.France);

      tick(600);
      dispatchKey(toggle, ' ');
      expect(getDropdownContent()).toBeNull();
      expect(component.selectedCountry.iso2).toBe(CountryISO.UnitedKingdom);
    }));

    it('closes on Escape and returns focus to the toggle', fakeAsync(() => {
      setup((h) => {
        h.selectedCountryISO = CountryISO.UnitedStates;
      });

      getToggle().focus();
      openDropdown();
      expect(getDropdownContent()).toBeTruthy();

      dispatchKey(getToggle(), 'Escape');

      expect(getDropdownContent()).toBeNull();
      expect(getFlagContainer().classList.contains('open')).toBeFalse();
      expect(document.activeElement).toBe(getToggle());

      // A pointer press on the list moves focus into it; Escape from there still lands on the toggle.
      openDropdown();
      const list: HTMLElement = fixture.nativeElement.querySelector('.iti__country-list');
      list.focus();
      dispatchKey(list, 'Escape');

      expect(getDropdownContent()).toBeNull();
      expect(document.activeElement).toBe(getToggle());
    }));

    // A press outside the picker takes focus away from it, which is what closes the list.
    for (const searchCountryFlag of [false, true]) {
      it(`closes when focus leaves the flag container (search: ${searchCountryFlag})`, fakeAsync(() => {
        setup((h) => {
          h.selectedCountryISO = CountryISO.UnitedStates;
          h.searchCountryFlag = searchCountryFlag;
        });

        getToggle().focus();
        openDropdown();
        expect(getDropdownContent()).toBeTruthy();

        (document.activeElement as HTMLElement).blur();
        settle();

        expect(getDropdownContent()).toBeNull();
        expect(getFlagContainer().classList.contains('open')).toBeFalse();
      }));
    }

    it('keeps focus in search box and moves aria-activedescendant on arrows when searchCountryFlag is true', fakeAsync(() => {
      setup((h) => {
        h.onlyCountries = [CountryISO.France, CountryISO.Germany, CountryISO.Japan, CountryISO.UnitedStates];
        h.selectedCountryISO = CountryISO.France;
        h.searchCountryFlag = true;
        h.searchCountryField = [SearchCountryField.All];
      });

      openDropdown();

      const searchInput: HTMLInputElement = fixture.nativeElement.querySelector('#country-search-box');
      expect(searchInput).toBeTruthy();
      expect(document.activeElement).toBe(searchInput);
      expect(searchInput.getAttribute('role')).toBe('combobox');
      expect(fixture.nativeElement.querySelectorAll('[role="combobox"]').length).toBe(1);
      expect(getToggle().getAttribute('aria-haspopup')).toBe('dialog');
      expect(searchInput.getAttribute('aria-controls')).toBe(fixture.nativeElement.querySelector('.iti__country-list').id);
      expect(searchInput.getAttribute('aria-expanded')).toBe('true');
      expect(searchInput.getAttribute('aria-activedescendant')).toBe('iti-0__item-fr');

      dispatchKey(searchInput, 'ArrowDown');
      expect(document.activeElement).toBe(searchInput);
      expect(searchInput.getAttribute('aria-activedescendant')).toBe('iti-0__item-de');

      dispatchKey(searchInput, 'ArrowDown');
      expect(document.activeElement).toBe(searchInput);
      expect(searchInput.getAttribute('aria-activedescendant')).toBe('iti-0__item-jp');

      // Typing into search input updates aria-activedescendant via ngModelChange
      searchInput.value = 'Germ';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      tick(10);
      fixture.detectChanges();
      expect(document.activeElement).toBe(searchInput);
      expect(searchInput.getAttribute('aria-activedescendant')).toBe('iti-0__item-de');

      // ArrowDown from searched match moves to next option (Japan)
      dispatchKey(searchInput, 'ArrowDown');
      expect(document.activeElement).toBe(searchInput);
      expect(searchInput.getAttribute('aria-activedescendant')).toBe('iti-0__item-jp');

      const focusSpy = spyOn(getTelInput(), 'focus');
      dispatchKey(searchInput, 'Enter');

      expect(getDropdownContent()).toBeNull();
      expect(component.selectedCountry.iso2).toBe(CountryISO.Japan);
      expect(focusSpy).toHaveBeenCalled();
    }));

    it('returns focus to toggle on Escape from the search box', fakeAsync(() => {
      setup((h) => {
        h.searchCountryFlag = true;
      });

      openDropdown();
      const searchInput: HTMLInputElement = fixture.nativeElement.querySelector('#country-search-box');
      const toggleFocusSpy = spyOn(getToggle(), 'focus');

      dispatchKey(searchInput, 'Escape');

      expect(getDropdownContent()).toBeNull();
      expect(toggleFocusSpy).toHaveBeenCalled();
    }));

    it('prevents keyboard opening when disabled', fakeAsync(() => {
      setup();
      host.form.controls.phone.disable();
      fixture.detectChanges();
      tick(10);
      fixture.detectChanges();

      const toggle = getToggle();
      expect(toggle.getAttribute('tabindex')).toBe('-1');
      expect(toggle.getAttribute('aria-disabled')).toBe('true');

      for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp']) {
        dispatchKey(toggle, key);
        expect(getDropdownContent()).toBeNull();
      }
    }));
  });
});

@Component({
  standalone: true,
  imports: [NgxIntlTelInputComponent],
  template: `<ngx-intl-tel-input [selectedCountryISO]="iso"></ngx-intl-tel-input>`,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class StandaloneHostComponent {
  iso = CountryISO.Germany;
}

describe('NgxIntlTelInputComponent (standalone & SSR)', () => {
  it('can be imported directly as a standalone component', async () => {
    await TestBed.configureTestingModule({
      imports: [StandaloneHostComponent],
      providers: [provideZoneChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(StandaloneHostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.iti__selected-flag')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iti__dropdown-content')).toBeNull();
  });

  it('renders no popup on server platform without touching document listeners', async () => {
    await TestBed.configureTestingModule({
      imports: [StandaloneHostComponent],
      providers: [provideZoneChangeDetection(), { provide: PLATFORM_ID, useValue: 'server' }],
    }).compileComponents();

    const fixture = TestBed.createComponent(StandaloneHostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.iti__dropdown-content')).toBeNull();
    expect(fixture.nativeElement.querySelector('.iti__flag-container')?.classList.contains('open')).toBeFalse();
  });
});
