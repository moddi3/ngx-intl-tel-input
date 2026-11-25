import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';

import { CountryISO } from '../../projects/ngx-intl-tel-input/src/lib/enums/country-iso.enum';
import { PhoneNumberFormat } from '../../projects/ngx-intl-tel-input/src/public_api';
import { SearchCountryField } from '../../projects/ngx-intl-tel-input/src/lib/enums/search-country-field.enum';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class AppComponent {
  separateDialCode = false;
  searchCountryFlag = true;
  overflowHidden = false;
  isDisabled = false;
  SearchCountryField = SearchCountryField;
  CountryISO = CountryISO;
  PhoneNumberFormat = PhoneNumberFormat;
  preferredCountries: CountryISO[] = [CountryISO.UnitedStates, CountryISO.UnitedKingdom];
  phoneForm = new FormGroup({
    phone: new FormControl(undefined, [Validators.required]),
  });

  changePreferredCountries() {
    this.preferredCountries = [CountryISO.India, CountryISO.Canada];
  }

  toggleDisabled(disabled: boolean) {
    this.isDisabled = disabled;
    if (disabled) {
      this.phoneForm.controls.phone.disable();
    } else {
      this.phoneForm.controls.phone.enable();
    }
  }
}
