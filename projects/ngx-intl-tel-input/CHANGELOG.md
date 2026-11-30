# @moddi3/ngx-intl-tel-input

## 22.1.0

### Minor Changes

- a36d601: Add the `dropdownPlacement` input. `top` opens the country list above the field when it fits there, with the search
  box next to the field, and below the field otherwise.

## 22.0.0

### Major Changes

- Requires Angular 22. The library is built and tested against Angular 22.2; peer dependencies are now
  `@angular/common`, `@angular/core` and `@angular/forms` `^22.0.0`.
- The country dropdown uses the Angular Aria combobox (`@angular/aria`) instead of ngx-bootstrap `BsDropdown`.
  `ngx-bootstrap` is no longer a peer dependency, and `dropdownModuleForRoot` is no longer exported.
  Add `@angular/aria` `~22.2.0` to your app. The peer is pinned to the minor the library is built against because the
  Aria combobox API has changed between releases.
- `NgxIntlTelInputComponent` and `NativeElementInjectorDirective` are standalone. Import them directly, or keep
  importing `NgxIntlTelInputModule`, which now re-exports both.
- The bundled copy of the Bootstrap dropdown CSS was removed; the component styles its own dropdown. The `iti__*`
  and `dropdown-menu` classes are kept, but custom CSS that relied on ngx-bootstrap's dropdown markup or state
  classes may need updating.
- `intl-tel-input` `^17.0.0 || ^19.0.0` is accepted as a peer (16.0.0 required `^19.0.0`).

### Patch Changes

- With `separateDialCode`, a typed Ukrainian number is validated as typed. Before, the hard-coded `+380 31 123 4567`
  placeholder example replaced it in the formatted value, so validation checked the example instead of the input.
- Picking a country from the list re-validates the current number against it, and the search field stays in sync
  with `ngModelChange`. Keyboard navigation scrolls the country list itself instead of the page.
