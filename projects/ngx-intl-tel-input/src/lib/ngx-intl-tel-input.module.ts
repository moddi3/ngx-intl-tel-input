import { NgModule } from '@angular/core';

import { NativeElementInjectorDirective } from './directives/native-element-injector.directive';
import { NgxIntlTelInputComponent } from './ngx-intl-tel-input.component';

@NgModule({
  imports: [NgxIntlTelInputComponent, NativeElementInjectorDirective],
  exports: [NgxIntlTelInputComponent, NativeElementInjectorDirective],
})
export class NgxIntlTelInputModule {}
