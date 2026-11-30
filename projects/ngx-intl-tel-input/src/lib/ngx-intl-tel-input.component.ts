import { NgClass, NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  signal,
  SimpleChanges,
  ViewChild,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FormsModule, NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import * as lpn from 'google-libphonenumber';

import { CountryCode } from './data/country-code';
import { CountryISO } from './enums/country-iso.enum';
import { PhoneNumberFormat } from './enums/phone-number-format.enum';
import { SearchCountryField } from './enums/search-country-field.enum';
import { ChangeData } from './interfaces/change-data';
import { Country } from './model/country.model';
import { phoneNumberValidator } from './ngx-intl-tel-input.validator';

let nextInstanceId = 0;

/** One row of the country list: preferred countries come first and repeat in the standard list. */
interface CountryOption {
  id: string;
  country: Country;
  preferred: boolean;
}

@Component({
  // tslint:disable-next-line: component-selector
  selector: 'ngx-intl-tel-input',
  templateUrl: './ngx-intl-tel-input.component.html',
  styleUrls: ['./ngx-intl-tel-input.component.css'],
  imports: [
    NgClass,
    NgTemplateOutlet,
    FormsModule,
    Combobox,
    ComboboxPopup,
    ComboboxWidget,
    Listbox,
    Option,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    CountryCode,
    {
      provide: NG_VALUE_ACCESSOR,
      // tslint:disable-next-line:no-forward-ref
      useExisting: forwardRef(() => NgxIntlTelInputComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useValue: phoneNumberValidator,
      multi: true,
    },
  ],
})
export class NgxIntlTelInputComponent implements OnInit, OnChanges {
  @Input() value: string | undefined = '';
  @Input() preferredCountries: Array<string> = [];
  @Input() enablePlaceholder = true;
  @Input() customPlaceholder: string;
  @Input() numberFormat: PhoneNumberFormat = PhoneNumberFormat.International;
  @Input() cssClass = 'form-control';
  @Input() onlyCountries: Array<string> = [];
  @Input() enableAutoCountrySelect = true;
  @Input() searchCountryFlag = false;
  @Input() searchCountryField: SearchCountryField[] = [SearchCountryField.All];
  @Input() searchCountryPlaceholder = 'Search Country';
  @Input() maxLength: number;
  @Input() selectFirstCountry = true;
  @Input() selectedCountryISO: CountryISO;
  @Input() phoneValidation = true;
  @Input() inputId = 'phone';
  @Input() separateDialCode = false;
  @Input() excludeCountries: Array<CountryISO> = [];
  /** `top` opens the country list above the field when it fits there, and below it otherwise. */
  @Input() dropdownPlacement: 'bottom' | 'top' = 'bottom';
  separateDialCodeClass: string;

  @Output() readonly countryChange = new EventEmitter<Country>();

  selectedCountry: Country = {
    areaCodes: undefined,
    dialCode: '',
    htmlId: '',
    flagClass: '',
    iso2: '',
    name: '',
    placeHolder: '',
    priority: 0,
  };

  phoneNumber: string | undefined = '';
  allCountries: Array<Country> = [];

  preferredCountriesInDropDown: Array<Country> = [];
  // Has to be 'any' to prevent a need to install @types/google-libphonenumber by the package user...
  phoneUtil: any = lpn.PhoneNumberUtil.getInstance();
  disabled = false;
  countrySearchText = '';

  protected readonly isOpen = signal(false);
  protected readonly dropdownAbove = signal(false);
  protected readonly dropdownId = `iti-country-dropdown-${nextInstanceId++}`;
  protected readonly listboxId = `${this.dropdownId}-list`;
  /** Rows of the open list and the listbox value; both are rebuilt on every open. */
  protected countryOptions: CountryOption[] = [];
  protected selectedOptionIds: string[] = [];
  private openedWithIds: string[] = [];

  @ViewChild('countryList') countryList: ElementRef;

  private readonly listbox = viewChild<Listbox<string>>(Listbox);
  private readonly options = viewChildren<Option<string>>(Option);
  private readonly toggleEl = viewChild<ElementRef<HTMLElement>>('toggleEl');
  private readonly flagContainerEl =
    viewChild.required<ElementRef<HTMLElement>>('flagContainer');
  private readonly dropdownMenuEl = viewChild<ElementRef<HTMLElement>>('dropdownMenu');
  private readonly countryListEl = viewChild<ElementRef<HTMLElement>>('countryList');
  private readonly searchInputEl =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly focusableEl =
    viewChild.required<ElementRef<HTMLInputElement>>('focusable');

  private readonly countryCodeData = inject(CountryCode);

  onTouched = () => {};
  propagateChange = (_: ChangeData) => {};

  constructor() {
    // The search box is the combobox in search mode, so it takes focus as soon as the dropdown renders.
    afterRenderEffect(() => {
      if (this.isOpen()) {
        this.searchInputEl()?.nativeElement.focus();
      }
    });

    // Aria renders the list a render pass after the dropdown, so the side is picked once the list is there and
    // the dropdown has its full height. The list doesn't change size after that, so it never switches sides.
    afterRenderEffect({
      earlyRead: () => {
        const menu = this.dropdownMenuEl()?.nativeElement;
        if (this.dropdownPlacement !== 'top' || !menu || !this.countryListEl()) {
          return false;
        }
        const { marginTop, marginBottom } = getComputedStyle(menu);
        const height = menu.offsetHeight + parseFloat(marginTop) + parseFloat(marginBottom);
        return this.flagContainerEl().nativeElement.getBoundingClientRect().top >= height;
      },
      write: (above) => this.dropdownAbove.set(above()),
    });

    // Keep the active option visible by scrolling the list only, never the page.
    afterRenderEffect(() => {
      const activeId = this.listbox()?.activeDescendant();
      const option = this.options().find((o) => o.id() === activeId);
      const listEl = this.countryList?.nativeElement as HTMLElement | undefined;
      if (!option || !listEl) {
        return;
      }
      const top = option.element.offsetTop;
      const bottom = top + option.element.offsetHeight;
      if (top < listEl.scrollTop) {
        listEl.scrollTop = top;
      } else if (bottom > listEl.scrollTop + listEl.clientHeight) {
        listEl.scrollTop = bottom - listEl.clientHeight;
      }
    });
  }

  protected get hasSearch(): boolean {
    return Boolean(this.searchCountryFlag && this.searchCountryField);
  }

  protected get toggleAriaLabel(): string {
    if (this.selectedCountry?.name) {
      return `${this.selectedCountry.name} (+${this.selectedCountry.dialCode})`;
    }
    return 'Select country';
  }

  ngOnInit() {
    this.init();
  }

  ngOnChanges(changes: SimpleChanges) {
    const selectedISO = changes['selectedCountryISO'];
    if (
      this.allCountries &&
      selectedISO &&
      selectedISO.currentValue !== selectedISO.previousValue
    ) {
      this.updateSelectedCountry();
    }
    if (changes['preferredCountries']) {
      this.updatePreferredCountries();
    }
    this.checkSeparateDialCodeStyle();
  }

  /*
    This is a wrapper method to avoid calling this.ngOnInit() in writeValue().
    Ref: http://codelyzer.com/rules/no-life-cycle-call/
  */
  init() {
    this.fetchCountryData();

    if (this.excludeCountries.length) {
      this.allCountries = this.allCountries.filter(
        (c) => !this.excludeCountries.includes(c.iso2 as CountryISO)
      );
    }

    if (this.preferredCountries.length) {
      this.updatePreferredCountries();
    }
    if (this.onlyCountries.length) {
      this.allCountries = this.allCountries.filter((c) =>
        this.onlyCountries.includes(c.iso2)
      );
    }
    if (this.selectFirstCountry) {
      if (this.preferredCountriesInDropDown.length) {
        this.setSelectedCountry(this.preferredCountriesInDropDown[0]);
      } else {
        this.setSelectedCountry(this.allCountries[0]);
      }
    }

    this.updateSelectedCountry();
    this.checkSeparateDialCodeStyle();
  }

  setSelectedCountry(country: Country) {
    this.selectedCountry = country;
    this.countryChange.emit(country);
  }

  /** Single entry point for the open state: Aria's `expanded`, the search-mode toggle and Esc all land here. */
  protected setOpen(open: boolean): void {
    if (open === this.isOpen() || (open && this.disabled)) {
      return;
    }
    if (open) {
      this.countryOptions = [
        ...this.preferredCountriesInDropDown.map((country) => ({
          id: `${country.htmlId}-preferred`,
          country,
          preferred: true,
        })),
        ...this.allCountries.map((country) => ({
          id: country.htmlId,
          country,
          preferred: false,
        })),
      ];
      // The first matching row wins, so a preferred selected country is active on open, as before.
      const selected = this.countryOptions.find(
        (o) => o.country.iso2 === this.selectedCountry?.iso2
      );
      this.selectedOptionIds = this.openedWithIds = selected ? [selected.id] : [];
    } else {
      this.countrySearchText = '';
    }
    this.isOpen.set(open);
  }

  /** Search mode only: the toggle is a plain button that opens the dialog holding the search combobox. */
  protected onToggleKeydown(event: KeyboardEvent): void {
    if (['Enter', ' ', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      this.setOpen(true);
    }
  }

  protected closeDropdown(returnFocus: boolean): void {
    this.setOpen(false);
    if (returnFocus) {
      this.toggleEl()?.nativeElement.focus();
    }
  }

  /** Search mode only: Aria keeps an always-expanded combobox open, so focus leaving the picker closes it. */
  protected onFlagContainerFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (this.hasSearch && !this.flagContainerEl().nativeElement.contains(next)) {
      this.setOpen(false);
    }
  }

  /**
   * Runs after the listbox handled a click, Enter or Space. An untouched value means nothing was
   * activated (Space went to type-ahead, or the click missed the options). An empty value means the
   * selected row was activated again, which keeps that country.
   */
  protected commitSelection(): void {
    if (this.selectedOptionIds === this.openedWithIds) {
      return;
    }
    const id = this.selectedOptionIds[0] ?? this.openedWithIds[0];
    const option = this.countryOptions.find((o) => o.id === id);
    this.setOpen(false);
    if (option) {
      this.onCountrySelect(option.country, this.focusableEl().nativeElement);
    }
  }

  protected onSearchChange(text: string): void {
    this.countrySearchText = text;
    this.searchCountry();
  }

  /**
   * Search country based on country name, iso2, dialCode or all of them.
   */
  public searchCountry() {
    const listbox = this.listbox();
    if (!this.countrySearchText) {
      listbox?.gotoFirst();
      return;
    }
    const countrySearchTextLower = this.countrySearchText.toLowerCase();
    const searchAll = this.searchCountryField.includes(SearchCountryField.All);
    const searchIn = (field: SearchCountryField) =>
      searchAll || this.searchCountryField.includes(field);
    const index = this.countryOptions.findIndex(
      ({ country: c, preferred }) =>
        !preferred &&
        ((searchIn(SearchCountryField.Iso2) &&
          c.iso2.toLowerCase().startsWith(countrySearchTextLower)) ||
          (searchIn(SearchCountryField.Name) &&
            c.name.toLowerCase().startsWith(countrySearchTextLower)) ||
          (searchIn(SearchCountryField.DialCode) &&
            c.dialCode.startsWith(this.countrySearchText)))
    );
    if (index > -1) {
      listbox?.gotoIndex(index);
    }
  }

  public onPhoneNumberChange(): void {
    let countryCode: string | undefined;
    // Handle the case where the user sets the value programatically based on a persisted ChangeData obj.
    if (this.phoneNumber && typeof this.phoneNumber === 'object') {
      const numberObj: ChangeData = this.phoneNumber;
      this.phoneNumber = numberObj.number;
      countryCode = numberObj.countryCode;
    }

    this.value = this.phoneNumber;
    countryCode = countryCode || this.selectedCountry.iso2;
    // @ts-ignore
    const number = this.getParsedNumber(this.phoneNumber, countryCode);

    // auto select country based on the extension (and areaCode if needed) (e.g select Canada if number starts with +1 416)
    if (this.enableAutoCountrySelect) {
      countryCode =
        number && number.getCountryCode()
          ? // @ts-ignore
            this.getCountryIsoCode(number.getCountryCode(), number)
          : this.selectedCountry.iso2;
      if (countryCode && countryCode !== this.selectedCountry.iso2) {
        const newCountry = this.allCountries
          .slice()
          .sort((a, b) => {
            return a.priority - b.priority;
          })
          .find((c) => c.iso2 === countryCode);
        if (newCountry) {
          this.selectedCountry = newCountry;
        }
      }
    }
    countryCode = countryCode ? countryCode : this.selectedCountry.iso2;

    this.checkSeparateDialCodeStyle();

    if (!this.value) {
      // Reason: avoid https://stackoverflow.com/a/54358133/1617590
      // tslint:disable-next-line: no-null-keyword
      // @ts-ignore
      this.propagateChange(null);
    } else {
      const intlNo = number
        ? this.phoneUtil.format(number, lpn.PhoneNumberFormat.INTERNATIONAL)
        : '';

      // parse phoneNumber if separate dial code is needed
      if (this.separateDialCode && intlNo) {
        this.value = this.removeDialCode(intlNo);
      }

      this.propagateChange({
        number: this.value,
        internationalNumber: intlNo,
        nationalNumber: number
          ? this.phoneUtil.format(number, lpn.PhoneNumberFormat.NATIONAL)
          : '',
        e164Number: number
          ? this.phoneUtil.format(number, lpn.PhoneNumberFormat.E164)
          : '',
        countryCode: countryCode.toUpperCase(),
        dialCode: '+' + this.selectedCountry.dialCode,
      });
    }
  }

  public onCountrySelect(country: Country, el: { focus: () => void }): void {
    this.setSelectedCountry(country);

    this.checkSeparateDialCodeStyle();

    if (this.phoneNumber && this.phoneNumber.length > 0) {
      this.value = this.phoneNumber;
      const number = this.getParsedNumber(
        this.phoneNumber,
        this.selectedCountry.iso2
      );
      const intlNo = number
        ? this.phoneUtil.format(number, lpn.PhoneNumberFormat.INTERNATIONAL)
        : '';
      // parse phoneNumber if separate dial code is needed
      if (this.separateDialCode && intlNo) {
        this.value = this.removeDialCode(intlNo);
      }

      this.propagateChange({
        number: this.value,
        internationalNumber: intlNo,
        nationalNumber: number
          ? this.phoneUtil.format(number, lpn.PhoneNumberFormat.NATIONAL)
          : '',
        e164Number: number
          ? this.phoneUtil.format(number, lpn.PhoneNumberFormat.E164)
          : '',
        countryCode: this.selectedCountry.iso2.toUpperCase(),
        dialCode: '+' + this.selectedCountry.dialCode,
      });
    } else {
      // Reason: avoid https://stackoverflow.com/a/54358133/1617590
      // tslint:disable-next-line: no-null-keyword
      // @ts-ignore
      this.propagateChange(null);
    }

    el.focus();
  }

  public onInputKeyPress(event: KeyboardEvent): void {
    const allowedChars = /[0-9\+\-\(\)\ ]/;
    const allowedCtrlChars = /[axcv]/; // Allows copy-pasting
    const allowedOtherKeys = [
      'ArrowLeft',
      'ArrowUp',
      'ArrowRight',
      'ArrowDown',
      'Home',
      'End',
      'Insert',
      'Delete',
      'Backspace',
    ];

    if (
      !allowedChars.test(event.key) &&
      !(event.ctrlKey && allowedCtrlChars.test(event.key)) &&
      !allowedOtherKeys.includes(event.key)
    ) {
      event.preventDefault();
    }
  }

  registerOnChange(fn: any): void {
    this.propagateChange = fn;
  }

  registerOnTouched(fn: any) {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (isDisabled) {
      this.setOpen(false);
    }
  }

  writeValue(obj: any): void {
    if (obj === undefined) {
      this.init();
    }
    this.phoneNumber = obj;
    setTimeout(() => {
      this.onPhoneNumberChange();
    }, 1);
  }

  resolvePlaceholder(): string {
    let placeholder = '';
    if (this.customPlaceholder) {
      placeholder = this.customPlaceholder;
    } else if (this.selectedCountry.placeHolder) {
      placeholder = this.selectedCountry.placeHolder;
      // Already formatted; re-parsing would regroup the hand-written UA example.
      placeholder = this.stripDialCode(placeholder);
    }
    return placeholder;
  }

  /* --------------------------------- Helpers -------------------------------- */
  /**
   * Returns parse PhoneNumber object.
   * @param phoneNumber string
   * @param countryCode string
   */
  private getParsedNumber(
    phoneNumber: string,
    countryCode: string
  ): lpn.PhoneNumber {
    let number: lpn.PhoneNumber;
    try {
      number = this.phoneUtil.parse(phoneNumber, countryCode.toUpperCase());
    } catch (e) {}
    // @ts-ignore
    return number;
  }

  /**
   * Adjusts input alignment based on the dial code presentation style.
   */
  private checkSeparateDialCodeStyle() {
    if (this.separateDialCode && this.selectedCountry) {
      const cntryCd = this.selectedCountry.dialCode;
      this.separateDialCodeClass =
        'separate-dial-code iti-sdc-' + (cntryCd.length + 1);
    } else {
      this.separateDialCodeClass = '';
    }
  }

  /**
   * Cleans dialcode from phone number string.
   * @param phoneNumber string
   */
  private removeDialCode(phoneNumber: string): string {
    const number = this.getParsedNumber(phoneNumber, this.selectedCountry.iso2);
    return this.stripDialCode(
      this.phoneUtil.format(number, lpn.PhoneNumberFormat[this.numberFormat])
    );
  }

  /**
   * Drops the leading "+<dial code> " from an already formatted number.
   * @param phoneNumber string
   */
  private stripDialCode(phoneNumber: string): string {
    if (phoneNumber.startsWith('+') && this.separateDialCode) {
      return phoneNumber.substring(phoneNumber.indexOf(' ') + 1);
    }
    return phoneNumber;
  }

  /**
   * Sifts through all countries and returns iso code of the primary country
   * based on the number provided.
   * @param countryCode country code in number format
   * @param number PhoneNumber object
   */
  private getCountryIsoCode(
    countryCode: number,
    number: lpn.PhoneNumber
  ): string | undefined {
    // Will use this to match area code from the first numbers
    // @ts-ignore
    const rawNumber = number['values_']['2'].toString();
    // List of all countries with countryCode (can be more than one. e.x. US, CA, DO, PR all have +1 countryCode)
    const countries = this.allCountries.filter(
      (c) => c.dialCode === countryCode.toString()
    );
    // Main country is the country, which has no areaCodes specified in country-code.ts file.
    const mainCountry = countries.find((c) => c.areaCodes === undefined);
    // Secondary countries are all countries, which have areaCodes specified in country-code.ts file.
    const secondaryCountries = countries.filter((c) => c.areaCodes !== undefined);
    let matchedCountry = mainCountry ? mainCountry.iso2 : undefined;

    /*
      Iterate over each secondary country and check if nationalNumber starts with any of areaCodes available.
      If no matches found, fallback to the main country.
    */
    secondaryCountries.forEach((country) => {
      // @ts-ignore
      country.areaCodes.forEach((areaCode) => {
        if (rawNumber.startsWith(areaCode)) {
          matchedCountry = country.iso2;
        }
      });
    });

    return matchedCountry;
  }

  /**
   * Gets formatted example phone number from phoneUtil.
   * @param countryCode string
   */
  protected getPhoneNumberPlaceHolder(countryCode: string): string {
    try {
      return this.phoneUtil.format(
        this.phoneUtil.getExampleNumber(countryCode),
        lpn.PhoneNumberFormat[this.numberFormat]
      );
    } catch (e) {
      // @ts-ignore
      return e;
    }
  }

  /**
   * Clearing the list to avoid duplicates (https://github.com/webcat12345/ngx-intl-tel-input/issues/248)
   */
  protected fetchCountryData(): void {
    this.allCountries = [];

    this.countryCodeData.allCountries.forEach((c) => {
      const country: Country = {
        name: c[0].toString(),
        iso2: c[1] as CountryISO,
        dialCode: c[2].toString(),
        priority: +c[3] || 0,
        areaCodes: (c[4] as string[]) || undefined,
        htmlId: `iti-0__item-${c[1].toString()}`,
        flagClass: `iti__${c[1].toString().toLocaleLowerCase()}`,
        placeHolder: '',
      };

      if (this.enablePlaceholder) {
        country.placeHolder = this.getPhoneNumberPlaceHolder(
          country.iso2.toUpperCase()
        );

        if (country.iso2 === 'ua') {
          country.placeHolder = '+380 31 123 4567';
        }
      }

      this.allCountries.push(country);
    });
  }

  /**
   * Populates preferredCountriesInDropDown with prefferred countries.
   */
  private updatePreferredCountries() {
    if (this.preferredCountries.length) {
      this.preferredCountriesInDropDown = this.allCountries.filter((c) => {
        return (
          this.preferredCountries.includes(c.iso2) &&
          !this.excludeCountries.includes(c.iso2 as CountryISO)
        );
      });
    }
  }

  /**
   * Updates selectedCountry.
   */
  private updateSelectedCountry() {
    if (
      this.selectedCountryISO &&
      !this.excludeCountries.includes(this.selectedCountryISO)
    ) {
      // @ts-ignore
      this.selectedCountry = this.allCountries.find((c) => {
        return c.iso2.toLowerCase() === this.selectedCountryISO.toLowerCase();
      });
      if (this.selectedCountry) {
        if (this.phoneNumber) {
          this.onPhoneNumberChange();
        } else {
          // Reason: avoid https://stackoverflow.com/a/54358133/1617590
          // tslint:disable-next-line: no-null-keyword
          // @ts-ignore
          this.propagateChange(null);
        }
      }
    }
  }
}
