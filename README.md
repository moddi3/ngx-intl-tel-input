# @moddi3/ngx-intl-tel-input

[![CI](https://github.com/moddi3/ngx-intl-tel-input/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/moddi3/ngx-intl-tel-input/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@moddi3/ngx-intl-tel-input)](https://www.npmjs.com/package/@moddi3/ngx-intl-tel-input)
[![license](https://img.shields.io/github/license/moddi3/ngx-intl-tel-input)](LICENSE)

An Angular form control for international phone numbers. It puts a country picker with flags next to a phone input, shows an example number for the selected country, and validates the number with [google-libphonenumber](https://github.com/ruimarinho/google-libphonenumber).

![The phone input with the country list open](readme-assets/ngx-intl-tel-input.jpg)

This package is a fork of [webcat12345/ngx-intl-tel-input](https://github.com/webcat12345/ngx-intl-tel-input). It differs from upstream in these ways:

- The country list is an [Angular Aria](https://angular.dev/guide/aria/overview) combobox. The package does not depend on ngx-bootstrap.
- The `excludeCountries` input hides countries from the list.
- The placeholder for Ukraine is `+380 31 123 4567` instead of the libphonenumber example `+380 3112 34567`.

## Compatibility

| `@moddi3/ngx-intl-tel-input` | Angular        | Country list built on       |
| ---------------------------- | -------------- | --------------------------- |
| 22.x                         | 22.x           | `@angular/aria` `~22.2.0`   |
| 16.x                         | 16.x and later | `ngx-bootstrap` 9 and later |
| 3.x                          | 9.x to 15.x    | `ngx-bootstrap` 6 and later |

To upgrade from 16.x, read the 22.0.0 entry in the [changelog](projects/ngx-intl-tel-input/CHANGELOG.md).

## Install

1. Install the package and its peer dependencies:

   ```sh
   npm install @moddi3/ngx-intl-tel-input @angular/aria@~22.2.0 google-libphonenumber intl-tel-input@19
   ```

   `intl-tel-input` 17 also works. The package uses only its CSS and flag images.

2. Add the `intl-tel-input` styles to the `styles` array of your build target in `angular.json`:

   ```json
   "styles": [
   	"node_modules/intl-tel-input/build/css/intlTelInput.css",
   	"src/styles.css"
   ]
   ```

   Without this file, the flags and the layout of the field do not render.

## Use

Import `NgxIntlTelInputModule` in the component that renders the form:

```ts
import { Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import type { ChangeData } from "@moddi3/ngx-intl-tel-input";
import { CountryISO, NgxIntlTelInputModule, SearchCountryField } from "@moddi3/ngx-intl-tel-input";

@Component({
  selector: "app-phone-form",
  imports: [ReactiveFormsModule, NgxIntlTelInputModule],
  template: `
    <form [formGroup]="form">
      <ngx-intl-tel-input formControlName="phone" [preferredCountries]="[CountryISO.UnitedStates, CountryISO.UnitedKingdom]" [selectedCountryISO]="CountryISO.Ukraine" [excludeCountries]="[CountryISO.Russia]" [searchCountryFlag]="true" [searchCountryField]="[SearchCountryField.Name, SearchCountryField.DialCode]" [separateDialCode]="true" />
    </form>
  `,
})
export class PhoneFormComponent {
  protected readonly CountryISO = CountryISO;
  protected readonly SearchCountryField = SearchCountryField;
  protected readonly form = new FormGroup({ phone: new FormControl<ChangeData | null>(null) });
}
```

The module exports two standalone pieces. You can import them directly instead:

- `NgxIntlTelInputComponent` renders `<ngx-intl-tel-input>`.
- `NativeElementInjectorDirective` gives the phone validator access to the input element. It matches every `formControl`, `formControlName`, and `ngModel` in your template. Phone validation does not run without it.

## Read the value

The control value is `null` while the input is empty. Otherwise it is a `ChangeData` object. For `2015550123` with the United States selected, the value is:

```ts
{
	number: '2015550123',
	internationalNumber: '+1 201-555-0123',
	nationalNumber: '(201) 555-0123',
	e164Number: '+12015550123',
	countryCode: 'US',
	dialCode: '+1',
}
```

Store `e164Number`. It has no spaces or punctuation, so one phone number always gives the same string. With `separateDialCode`, `number` has no dial code and uses the `numberFormat` input.

When `phoneValidation` is on and the number is not valid for the selected country, the control has the error `{ validatePhoneNumber: { valid: false } }`.

## Inputs and outputs

| Input                      | Type                   | Default                           | Description                                                                                                                                  |
| -------------------------- | ---------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `cssClass`                 | `string`               | `'form-control'`                  | CSS class of the phone `<input>`.                                                                                                            |
| `inputId`                  | `string`               | `'phone'`                         | `id` of the phone `<input>`.                                                                                                                 |
| `maxLength`                | `number`               | none                              | `maxlength` of the phone `<input>`.                                                                                                          |
| `selectedCountryISO`       | `CountryISO`           | none                              | Country that is selected on load.                                                                                                            |
| `selectFirstCountry`       | `boolean`              | `true`                            | Selects the first preferred country, or the first country of the list when `preferredCountries` is empty. `selectedCountryISO` overrides it. |
| `preferredCountries`       | `CountryISO[]`         | `[]`                              | Countries at the top of the list, above a divider.                                                                                           |
| `onlyCountries`            | `CountryISO[]`         | `[]`                              | Shows only these countries.                                                                                                                  |
| `excludeCountries`         | `CountryISO[]`         | `[]`                              | Hides these countries.                                                                                                                       |
| `enableAutoCountrySelect`  | `boolean`              | `true`                            | Selects the country from the dial code that the user types. For example, `+1 416 555 0123` selects Canada.                                   |
| `enablePlaceholder`        | `boolean`              | `true`                            | Shows an example number of the selected country as the placeholder.                                                                          |
| `customPlaceholder`        | `string`               | none                              | Placeholder text that replaces the example number.                                                                                           |
| `numberFormat`             | `PhoneNumberFormat`    | `PhoneNumberFormat.International` | Format of the example number. With `separateDialCode`, also the format of `number` in the value.                                             |
| `separateDialCode`         | `boolean`              | `false`                           | Shows the dial code next to the flag, outside the input.                                                                                     |
| `searchCountryFlag`        | `boolean`              | `false`                           | Adds a search box to the country list.                                                                                                       |
| `searchCountryField`       | `SearchCountryField[]` | `[SearchCountryField.All]`        | Country fields that the search box matches: `Name`, `Iso2`, `DialCode`, or `All`.                                                            |
| `searchCountryPlaceholder` | `string`               | `'Search Country'`                | Placeholder and accessible name of the search box.                                                                                           |
| `phoneValidation`          | `boolean`              | `true`                            | Validates the number for the selected country.                                                                                               |
| `dropdownPlacement`        | `'bottom' \| 'top'`    | `'bottom'`                        | Side of the field that the country list opens on. `top` falls back to below the field when the list does not fit above it.                   |

| Output          | Emits                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `countryChange` | The selected country, with `name`, `iso2`, and `dialCode`. It also emits on load when `selectFirstCountry` selects a country. |

## Keyboard and screen readers

With `searchCountryFlag`, the flag is a button that opens a dialog with the search box and the country list:

- <kbd>Enter</kbd>, <kbd>Space</kbd>, or <kbd>ArrowDown</kbd> on the flag opens the list and moves focus to the search box. The selected country is the active option.
- Typing moves the active option to the first match. <kbd>ArrowUp</kbd> and <kbd>ArrowDown</kbd> move it through the list.
- <kbd>Enter</kbd> selects the active country and moves focus to the phone input.
- <kbd>Escape</kbd> closes the list and returns focus to the flag.
- A click outside the list, or focus that leaves it, closes the list.

Without `searchCountryFlag`, the flag is a [select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/).

In both modes, focus stays on one element and the active country is announced through `aria-activedescendant`.

## Develop

| Command                          | What it does                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm start`                      | Serves the demo app from `src/` at `http://localhost:4200`.                                                      |
| `npx ng test ngx-intl-tel-input` | Runs the library tests in Chrome.                                                                                |
| `npm run build_package`          | Builds the library into `dist/ngx-intl-tel-input` and copies `LICENSE`, `README.md`, and `CHANGELOG.md` into it. |
| `npm run package`                | Builds the library and packs it into `dist/moddi3-ngx-intl-tel-input-<version>.tgz`.                             |

To try a local build in your app, run `npm run package` here and install the tarball in your app:

```sh
npm install /path/to/ngx-intl-tel-input/dist/moddi3-ngx-intl-tel-input-<version>.tgz
```

## Release

[Changesets](https://changesets.dev) versions the package. The `Release` workflow (`.github/workflows/release.yml`) publishes it. The Changesets files are in `projects/ngx-intl-tel-input/.changeset/`, so run the CLI through the root `npm run changeset` script.

1. In the pull request that changes the library, run `npm run changeset`. Pick the bump and write the changelog line. Commit the new `.changeset/*.md` file with the change.
2. After the merge to `master`, the workflow opens or updates the "chore(release): version package" pull request. That pull request bumps `projects/ngx-intl-tel-input/package.json` and adds the entries to `projects/ngx-intl-tel-input/CHANGELOG.md`.
3. Merge the release pull request. The workflow tests and builds the library, publishes `dist/ngx-intl-tel-input` to npm with provenance, pushes the `vX.Y.Z` tag, and creates the GitHub release.

To see what the pending changesets will release, run `npm run changeset -- status`.

Do not run `npm publish` by hand. The workflow publishes through npm trusted publishing, and the package is the build output in `dist/ngx-intl-tel-input`, not the source folder.

## Contributors

The upstream project was built by these people ([emoji key](https://github.com/all-contributors/all-contributors#emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/webcat12345"><img src="https://avatars3.githubusercontent.com/u/19761422?v=4?s=100" width="100px;" alt="webcat_black"/><br /><sub><b>webcat_black</b></sub></a><br /><a href="#design-webcat12345" title="Design">🎨</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=webcat12345" title="Code">💻</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=webcat12345" title="Documentation">📖</a> <a href="#ideas-webcat12345" title="Ideas, Planning, & Feedback">🤔</a> <a href="#question-webcat12345" title="Answering Questions">💬</a> <a href="#infra-webcat12345" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#example-webcat12345" title="Examples">💡</a> <a href="#maintenance-webcat12345" title="Maintenance">🚧</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/pulls?q=is%3Apr+reviewed-by%3Awebcat12345" title="Reviewed Pull Requests">👀</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=webcat12345" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/cmckni3"><img src="https://avatars0.githubusercontent.com/u/735717?v=4?s=100" width="100px;" alt="Chris McKnight"/><br /><sub><b>Chris McKnight</b></sub></a><br /><a href="#question-cmckni3" title="Answering Questions">💬</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=cmckni3" title="Code">💻</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=cmckni3" title="Documentation">📖</a> <a href="#ideas-cmckni3" title="Ideas, Planning, & Feedback">🤔</a> <a href="#infra-cmckni3" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#plugin-cmckni3" title="Plugin/utility libraries">🔌</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/pulls?q=is%3Apr+reviewed-by%3Acmckni3" title="Reviewed Pull Requests">👀</a> <a href="#tool-cmckni3" title="Tools">🔧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://pasevin.com"><img src="https://avatars2.githubusercontent.com/u/1058469?v=4?s=100" width="100px;" alt="Aleksandr Pasevin"/><br /><sub><b>Aleksandr Pasevin</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=pasevin" title="Code">💻</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=pasevin" title="Documentation">📖</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/issues?q=author%3Apasevin" title="Bug reports">🐛</a> <a href="#platform-pasevin" title="Packaging/porting to new platform">📦</a> <a href="#plugin-pasevin" title="Plugin/utility libraries">🔌</a> <a href="#question-pasevin" title="Answering Questions">💬</a> <a href="#infra-pasevin" title="Infrastructure (Hosting, Build-Tools, etc)">🚇</a> <a href="#example-pasevin" title="Examples">💡</a> <a href="#maintenance-pasevin" title="Maintenance">🚧</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/pulls?q=is%3Apr+reviewed-by%3Apasevin" title="Reviewed Pull Requests">👀</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=pasevin" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Dviejopomata"><img src="https://avatars0.githubusercontent.com/u/6862893?v=4?s=100" width="100px;" alt="Dviejo"/><br /><sub><b>Dviejo</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=Dviejopomata" title="Code">💻</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/issues?q=author%3ADviejopomata" title="Bug reports">🐛</a> <a href="#example-Dviejopomata" title="Examples">💡</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=Dviejopomata" title="Tests">⚠️</a> <a href="#question-Dviejopomata" title="Answering Questions">💬</a> <a href="#maintenance-Dviejopomata" title="Maintenance">🚧</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/pulls?q=is%3Apr+reviewed-by%3ADviejopomata" title="Reviewed Pull Requests">👀</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://kino.codes"><img src="https://avatars3.githubusercontent.com/u/22554212?v=4?s=100" width="100px;" alt="Kino Roy"/><br /><sub><b>Kino Roy</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=kinoroy" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://twitter.com/wwwalkerrun"><img src="https://avatars2.githubusercontent.com/u/457187?v=4?s=100" width="100px;" alt="Nathan Walker"/><br /><sub><b>Nathan Walker</b></sub></a><br /><a href="#maintenance-NathanWalker" title="Maintenance">🚧</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=NathanWalker" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jiarongxu"><img src="https://avatars0.githubusercontent.com/u/502605?v=4?s=100" width="100px;" alt="Jiarong Xu"/><br /><sub><b>Jiarong Xu</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=jiarongxu" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://crutchcorn.dev"><img src="https://avatars.githubusercontent.com/u/9100169?v=4?s=100" width="100px;" alt="Corbin Crutchley"/><br /><sub><b>Corbin Crutchley</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=crutchcorn" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.linkedin.com/in/nayeli-beckham-martínez/"><img src="https://avatars.githubusercontent.com/u/78670199?v=4?s=100" width="100px;" alt="Nayeli Beckham"/><br /><sub><b>Nayeli Beckham</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=NayeBeckham" title="Code">💻</a> <a href="#platform-NayeBeckham" title="Packaging/porting to new platform">📦</a> <a href="#question-NayeBeckham" title="Answering Questions">💬</a> <a href="#maintenance-NayeBeckham" title="Maintenance">🚧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://rushvora.com"><img src="https://avatars.githubusercontent.com/u/602333?v=4?s=100" width="100px;" alt="Rushabh Vora"/><br /><sub><b>Rushabh Vora</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=rushvora" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/KarimTayie"><img src="https://avatars.githubusercontent.com/u/29521303?v=4?s=100" width="100px;" alt="Karim Tayie"/><br /><sub><b>Karim Tayie</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=KarimTayie" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/imadilkhalil"><img src="https://avatars.githubusercontent.com/u/19613930?v=4?s=100" width="100px;" alt="Adil Khalil"/><br /><sub><b>Adil Khalil</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=imadilkhalil" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ambersz"><img src="https://avatars.githubusercontent.com/u/647791?v=4?s=100" width="100px;" alt="Alice Zhao"/><br /><sub><b>Alice Zhao</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=ambersz" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.felipecespedes.co"><img src="https://avatars.githubusercontent.com/u/11846311?v=4?s=100" width="100px;" alt="Felipe Céspedes"/><br /><sub><b>Felipe Céspedes</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=felipecespedes" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/bb-sonam"><img src="https://avatars.githubusercontent.com/u/60337996?v=4?s=100" width="100px;" alt="bb-sonam"/><br /><sub><b>bb-sonam</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=bb-sonam" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/alQlagin"><img src="https://avatars.githubusercontent.com/u/3256488?v=4?s=100" width="100px;" alt="Alex Kulagin"/><br /><sub><b>Alex Kulagin</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=alQlagin" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/subodhyadav712"><img src="https://avatars.githubusercontent.com/u/36027830?v=4?s=100" width="100px;" alt="Subodh Kumar Yadav"/><br /><sub><b>Subodh Kumar Yadav</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=subodhyadav712" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/harshalganbote"><img src="https://avatars.githubusercontent.com/u/60728890?v=4?s=100" width="100px;" alt="harshalganbote"/><br /><sub><b>harshalganbote</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=harshalganbote" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/christianopaets"><img src="https://avatars.githubusercontent.com/u/43338174?v=4?s=100" width="100px;" alt="christianopaets"/><br /><sub><b>christianopaets</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=christianopaets" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/velechva"><img src="https://avatars.githubusercontent.com/u/13340931?v=4?s=100" width="100px;" alt="Victor Velechovsky"/><br /><sub><b>Victor Velechovsky</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=velechva" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.mapianist.com"><img src="https://avatars.githubusercontent.com/u/7777929?v=4?s=100" width="100px;" alt="Heo"/><br /><sub><b>Heo</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=leo6104" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://martin.solos.ventures/"><img src="https://avatars.githubusercontent.com/u/4084527?v=4?s=100" width="100px;" alt="Martin DONADIEU"/><br /><sub><b>Martin DONADIEU</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=riderx" title="Code">💻</a> <a href="#userTesting-riderx" title="User Testing">📓</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/nicolasl-alight"><img src="https://avatars.githubusercontent.com/u/133889962?v=4?s=100" width="100px;" alt="Nico"/><br /><sub><b>Nico</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=nicolasl-alight" title="Code">💻</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=nicolasl-alight" title="Documentation">📖</a> <a href="#platform-nicolasl-alight" title="Packaging/porting to new platform">📦</a> <a href="#userTesting-nicolasl-alight" title="User Testing">📓</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/zaizac"><img src="https://avatars.githubusercontent.com/u/9007583?v=4?s=100" width="100px;" alt="zaizac"/><br /><sub><b>zaizac</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=zaizac" title="Code">💻</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/pulls?q=is%3Apr+reviewed-by%3Azaizac" title="Reviewed Pull Requests">👀</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/nicolasleb"><img src="https://avatars.githubusercontent.com/u/4135062?v=4?s=100" width="100px;" alt="nicolasleb"/><br /><sub><b>nicolasleb</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=nicolasleb" title="Code">💻</a> <a href="#maintenance-nicolasleb" title="Maintenance">🚧</a> <a href="#platform-nicolasleb" title="Packaging/porting to new platform">📦</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/pulls?q=is%3Apr+reviewed-by%3Anicolasleb" title="Reviewed Pull Requests">👀</a> <a href="#userTesting-nicolasleb" title="User Testing">📓</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jljabben"><img src="https://avatars.githubusercontent.com/u/5000255?v=4?s=100" width="100px;" alt="jlj"/><br /><sub><b>jlj</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=jljabben" title="Code">💻</a> <a href="#userTesting-jljabben" title="User Testing">📓</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/issues?q=author%3Ajljabben" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ahmedasif1"><img src="https://avatars.githubusercontent.com/u/5271212?v=4?s=100" width="100px;" alt="Ahmed Asif"/><br /><sub><b>Ahmed Asif</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/issues?q=author%3Aahmedasif1" title="Bug reports">🐛</a> <a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=ahmedasif1" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/snmhinge"><img src="https://avatars.githubusercontent.com/u/10630821?v=4?s=100" width="100px;" alt="snmhinge"/><br /><sub><b>snmhinge</b></sub></a><br /><a href="https://github.com/webcat12345/ngx-intl-tel-input/commits?author=snmhinge" title="Code">💻</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!
