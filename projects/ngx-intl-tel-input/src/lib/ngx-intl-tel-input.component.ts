import { isPlatformBrowser, NgClass } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  PLATFORM_ID,
  Renderer2,
  signal,
  SimpleChanges,
  ViewChild,
  viewChild,
  viewChildren,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule, NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Combobox, ComboboxInput } from '@angular/aria/combobox';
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

const SEARCH_NAVIGATION_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'Home',
  'End',
  'Enter',
  'Escape',
  'Tab',
  'Shift',
  'Control',
  'Alt',
  'Meta',
]);

@Component({
  // tslint:disable-next-line: component-selector
  selector: 'ngx-intl-tel-input',
  templateUrl: './ngx-intl-tel-input.component.html',
  styleUrls: ['./ngx-intl-tel-input.component.css'],
  imports: [NgClass, FormsModule, Combobox, ComboboxInput, Listbox, Option],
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
export class NgxIntlTelInputComponent implements OnInit, OnChanges, OnDestroy {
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

  readonly listboxId = `iti-country-listbox-${nextInstanceId++}`;
  readonly isOpen = signal(false);
  readonly selectedCountryValue = signal<Country[]>([]);

  @ViewChild('countryList') countryList: ElementRef;

  private readonly listbox = viewChild<Listbox<Country>>(Listbox);
  private readonly options = viewChildren<Option<Country>>(Option);
  private readonly toggleEl = viewChild<ElementRef<HTMLElement>>('toggleEl');
  private readonly flagContainerEl = viewChild<ElementRef<HTMLElement>>('flagContainer');
  private readonly searchInputEl = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly focusableEl = viewChild<ElementRef<HTMLInputElement>>('focusable');

  readonly activeOptionId = computed(() => {
    if (!this.isOpen()) {
      return null;
    }
    const active = this.options().find((opt) => opt.active());
    return active ? active.id() : null;
  });

  private readonly countryCodeData = inject(CountryCode);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly renderer = inject(Renderer2);
  private removeDocumentClickListener: (() => void) | null = null;
  private pendingOpenNav: 'selected' | 'first' | 'last' | null = null;
  private skipNextActiveScroll = false;

  onTouched = () => {};
  propagateChange = (_: ChangeData) => {};

  constructor() {
    afterRenderEffect(() => {
      if (!this.isOpen() || this.pendingOpenNav === null) {
        return;
      }
      const lb = this.listbox();
      const opts = this.options();
      if (!lb || !opts.length) {
        return;
      }

      const nav = this.pendingOpenNav;
      this.pendingOpenNav = null;

      let target: Option<Country> | undefined;
      if (nav === 'first') {
        target = opts[0];
      } else if (nav === 'last') {
        target = opts[opts.length - 1];
      } else {
        target =
          opts.find((o) => o.value().iso2 === this.selectedCountry?.iso2) ??
          opts[0];
      }

      if (target) {
        lb._onFocus();
        lb._pattern.listBehavior.goto(target._pattern, { focusElement: false });
      }

      if (this.hasSearch) {
        this.searchInputEl()?.nativeElement.focus();
      }
    });

    afterRenderEffect(() => {
      const activeId = this.activeOptionId();
      if (!this.isOpen() || !activeId) {
        return;
      }
      if (this.skipNextActiveScroll) {
        this.skipNextActiveScroll = false;
        return;
      }
      const active = this.options().find((o) => o.id() === activeId);
      if (active) {
        this.scrollOptionIntoList(active.element);
      }
    });
  }

  get hasSearch(): boolean {
    return Boolean(this.searchCountryFlag && this.searchCountryField);
  }

  get toggleAriaLabel(): string {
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

  ngOnDestroy(): void {
    this.detachOutsideClickListener();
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
    this.selectedCountryValue.set(country ? [country] : []);
    this.countryChange.emit(country);
  }

  public onToggleClick(): void {
    if (this.disabled) {
      return;
    }
    if (this.isOpen()) {
      this.closeDropdown(false);
    } else {
      this.openDropdown('selected');
    }
  }

  public onToggleKeydown(event: KeyboardEvent): void {
    if (this.disabled) {
      return;
    }

    if (!this.isOpen()) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.openDropdown('selected');
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.openDropdown('first');
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.openDropdown('last');
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeDropdown(true);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.listbox()?._pattern.listBehavior.next({ focusElement: false });
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.listbox()?._pattern.listBehavior.prev({ focusElement: false });
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      this.listbox()?._pattern.listBehavior.first({ focusElement: false });
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      this.listbox()?._pattern.listBehavior.last({ focusElement: false });
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.selectActiveOption();
      return;
    }

    if (event.key === ' ') {
      const listBehavior = this.listbox()?._pattern.listBehavior;
      if (listBehavior?.isTyping()) {
        event.preventDefault();
        listBehavior.search(' ');
        this.toggleEl()?.nativeElement.focus();
      } else {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.selectActiveOption();
      }
      return;
    }

    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      this.listbox()?._pattern.listBehavior.search(event.key);
      this.toggleEl()?.nativeElement.focus();
    }
  }

  public onSearchModelChange(value: string): void {
    this.countrySearchText = value;
    this.searchCountry();
  }

  public onSearchInput(event: Event): void {
    event.stopPropagation();
  }

  public onSearchKeyup(event: KeyboardEvent): void {
    if (SEARCH_NAVIGATION_KEYS.has(event.key)) {
      return;
    }
    this.searchCountry();
  }

  public onSearchEnter(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.selectActiveOption();
  }

  public onPopupEscape(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.closeDropdown(true);
  }

  public onPopupEnter(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.selectActiveOption();
  }

  public onOptionClick(country: Country, event: MouseEvent): void {
    event.stopPropagation();
    this.selectCountryFromDropdown(country);
  }

  public onContainerFocusOut(event: FocusEvent): void {
    if (!this.isOpen()) {
      return;
    }
    const relatedTarget = event.relatedTarget as Node | null;
    if (
      relatedTarget &&
      !this.flagContainerEl()?.nativeElement.contains(relatedTarget)
    ) {
      this.closeDropdown(false);
    }
  }

  private openDropdown(initialNav: 'selected' | 'first' | 'last'): void {
    if (this.disabled || this.isOpen()) {
      return;
    }
    this.pendingOpenNav = initialNav;
    this.isOpen.set(true);
    this.attachOutsideClickListener();
  }

  private closeDropdown(returnFocus: boolean): void {
    if (!this.isOpen()) {
      return;
    }
    this.isOpen.set(false);
    this.pendingOpenNav = null;
    this.countrySearchText = '';
    this.detachOutsideClickListener();
    if (returnFocus) {
      this.toggleEl()?.nativeElement.focus();
    }
  }

  private selectActiveOption(): void {
    const activeOption = this.options().find((opt) => opt.active());
    const country = activeOption?.value();
    if (country) {
      this.selectCountryFromDropdown(country);
    } else {
      this.closeDropdown(true);
    }
  }

  private selectCountryFromDropdown(country: Country): void {
    this.closeDropdown(false);
    const focusable = this.focusableEl()?.nativeElement ?? { focus: () => {} };
    this.onCountrySelect(country, focusable);
  }

  private attachOutsideClickListener(): void {
    if (!isPlatformBrowser(this.platformId) || this.removeDocumentClickListener) {
      return;
    }
    this.removeDocumentClickListener = this.renderer.listen(
      'document',
      'click',
      (event: MouseEvent) => {
        if (!this.isOpen()) {
          return;
        }
        const target = event.target as Node | null;
        if (
          target &&
          !this.flagContainerEl()?.nativeElement.contains(target)
        ) {
          this.closeDropdown(false);
        }
      }
    );
  }

  private detachOutsideClickListener(): void {
    if (this.removeDocumentClickListener) {
      this.removeDocumentClickListener();
      this.removeDocumentClickListener = null;
    }
  }

  private scrollOptionIntoList(itemEl: HTMLElement): void {
    const listEl = this.countryList?.nativeElement as HTMLElement | undefined;
    if (!listEl) {
      return;
    }
    const itemTop = itemEl.offsetTop;
    const itemBottom = itemTop + itemEl.offsetHeight;
    if (itemTop < listEl.scrollTop) {
      listEl.scrollTop = itemTop;
    } else if (itemBottom > listEl.scrollTop + listEl.clientHeight) {
      listEl.scrollTop = itemBottom - listEl.clientHeight;
    }
  }

  /**
   * Search country based on country name, iso2, dialCode or all of them.
   */
  public searchCountry() {
    if (!this.countrySearchText) {
      this.countryList?.nativeElement
        .querySelector('.iti__country-list li')
        ?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest',
        });
      const firstOption = this.options()[0];
      if (firstOption) {
        this.skipNextActiveScroll = true;
        this.listbox()?._pattern.listBehavior.goto(firstOption._pattern, {
          focusElement: false,
        });
      }
      return;
    }
    const countrySearchTextLower = this.countrySearchText.toLowerCase();
    // @ts-ignore
    const country = this.allCountries.filter((c) => {
      if (this.searchCountryField.indexOf(SearchCountryField.All) > -1) {
        // Search in all fields
        if (c.iso2.toLowerCase().startsWith(countrySearchTextLower)) {
          return c;
        }
        if (c.name.toLowerCase().startsWith(countrySearchTextLower)) {
          return c;
        }
        if (c.dialCode.startsWith(this.countrySearchText)) {
          return c;
        }
      } else {
        // Or search by specific SearchCountryField(s)
        if (this.searchCountryField.indexOf(SearchCountryField.Iso2) > -1) {
          if (c.iso2.toLowerCase().startsWith(countrySearchTextLower)) {
            return c;
          }
        }
        if (this.searchCountryField.indexOf(SearchCountryField.Name) > -1) {
          if (c.name.toLowerCase().startsWith(countrySearchTextLower)) {
            return c;
          }
        }
        if (this.searchCountryField.indexOf(SearchCountryField.DialCode) > -1) {
          if (c.dialCode.startsWith(this.countrySearchText)) {
            return c;
          }
        }
      }
    });

    if (country.length > 0) {
      const matchedHtmlId = country[0].htmlId;
      const el = this.countryList?.nativeElement.querySelector(
        '#' + matchedHtmlId
      );
      if (el) {
        el.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest',
        });
      }
      const matchedOption = this.options().find(
        (opt) => opt.id() === matchedHtmlId
      );
      if (matchedOption) {
        this.skipNextActiveScroll = true;
        this.listbox()?._pattern.listBehavior.goto(matchedOption._pattern, {
          focusElement: false,
        });
      }
    }

    this.checkSeparateDialCodeStyle();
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
          this.selectedCountryValue.set([newCountry]);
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
    if (isDisabled && this.isOpen()) {
      this.closeDropdown(false);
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
      if (this.separateDialCode) {
        placeholder = this.removeDialCode(placeholder);
      }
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
    phoneNumber = this.phoneUtil.format(
      number,
      lpn.PhoneNumberFormat[this.numberFormat]
    );
    if (this.selectedCountry.iso2 === 'ua') {
      phoneNumber = '+380 31 123 4567';
    }
    if (phoneNumber.startsWith('+') && this.separateDialCode) {
      phoneNumber = phoneNumber.substr(phoneNumber.indexOf(' ') + 1);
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
        this.selectedCountryValue.set([this.selectedCountry]);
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
