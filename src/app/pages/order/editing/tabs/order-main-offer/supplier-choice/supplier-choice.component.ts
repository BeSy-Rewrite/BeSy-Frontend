import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import {
  FormComponent,
  FormConfig,
} from '../../../../../../components/form-component/form-component.component';
import {
  ORDER_SUPPLIER_CHOICE_FORM_CONFIG,
  ORDER_SUPPLIER_CHOICE_OTHER_REASONS_FIELD,
  OTHER_REASONS_DESCRIPTION,
  OTHER_REASONS_FLAG,
} from '../../../../../../configs/order/order-supplier-choice.formconfig';
import { applyDefaultValues } from '../../../../../../form-config-patching/form-config-patching.util';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';

@Component({
  selector: 'app-supplier-choice',
  imports: [FormComponent],
  templateUrl: './supplier-choice.component.html',
  styleUrl: './supplier-choice.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierChoiceComponent implements OrderEditTabComponent {
  readonly order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup<any>>();
  readonly isEditable = input.required<boolean>();

  private readonly otherReasonsChecked = linkedSignal(
    () => this.order().flag_decision_other_reasons === true
  );
  private readonly otherReasonsText = linkedSignal(
    () => this.order().decision_other_reasons_description ?? ''
  );

  readonly formConfig = computed<FormConfig>(() => {
    const base = applyDefaultValues(ORDER_SUPPLIER_CHOICE_FORM_CONFIG, this.order());

    if (!this.otherReasonsChecked()) return base;

    return {
      ...base,
      fields: [
        ...base.fields,
        { ...ORDER_SUPPLIER_CHOICE_OTHER_REASONS_FIELD, defaultValue: this.otherReasonsText() },
      ],
    };
  });

  handleValueChanges({ field, value }: { field: string; value: unknown }): void {
    if (field !== OTHER_REASONS_FLAG) return;

    const formControl = this.formGroup().get(OTHER_REASONS_DESCRIPTION);
    const checked = value === true;
    if (!checked) {
      this.otherReasonsText.set(
        this.formGroup().get(OTHER_REASONS_DESCRIPTION)?.value ?? this.otherReasonsText()
      );
      formControl?.setValue(null);
      formControl?.markAsPristine();
    } else {
      formControl?.setValue(this.otherReasonsText());
    }

    this.otherReasonsChecked.set(checked);
  }
}
