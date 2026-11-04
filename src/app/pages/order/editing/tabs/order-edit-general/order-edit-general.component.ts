import { Component, DestroyRef, inject, input, OnChanges, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { FormComponent } from '../../../../../components/form-component/form-component.component';
import { NEW_ORDER_GENERAL_FORM_CONFIG } from '../../../../../configs/order/order-config';
import {
  patchAutocompleteOptions,
  patchFormDefaultValues,
} from '../../../../../form-config-patching/form-config-patching.util';
import { CostCenterWrapperService } from '../../../../../services/wrapper-services/cost-centers-wrapper.service';
import { PersonsWrapperService } from '../../../../../services/wrapper-services/persons-wrapper.service';
import { EditingFormattedOrder } from '../../editing-formatted-order';
import { OrderEditTabComponent } from '../order-edit-tab-component.interface';

@Component({
  selector: 'app-order-edit-general',
  imports: [FormComponent],
  templateUrl: './order-edit-general.component.html',
  styleUrl: './order-edit-general.component.scss',
})
export class OrderEditGeneralComponent implements OrderEditTabComponent, OnChanges {
  private readonly costCenterService = inject(CostCenterWrapperService);
  private readonly personsService = inject(PersonsWrapperService);
  private readonly destroyRef = inject(DestroyRef);

  protected generalFormConfig = signal(NEW_ORDER_GENERAL_FORM_CONFIG);

  formGroup = input.required<FormGroup>();
  order = input.required<EditingFormattedOrder>();
  isEditable = input.required<boolean>();

  ngOnChanges() {
    if (!this.formGroup) {
      throw new Error('generalFormGroup input is required');
    }

    patchAutocompleteOptions(
      this.generalFormConfig,
      {
        primary_cost_center_id: this.costCenterService.getAllCostCentersFormattedForAutocomplete(),
        secondary_cost_center_id:
          this.costCenterService.getAllCostCentersFormattedForAutocomplete(),
        person_id: this.personsService.getAllPersonsFormattedForAutocomplete(),
        queries_person_id: this.personsService.getAllPersonsFormattedForAutocomplete(),
      },
      this.destroyRef
    );
    patchFormDefaultValues(this.generalFormConfig, this.order());
  }
}
