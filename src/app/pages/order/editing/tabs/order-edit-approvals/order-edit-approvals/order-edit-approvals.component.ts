import { Component, computed, DestroyRef, inject, input, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { FormComponent } from '../../../../../../components/form-component/form-component.component';
import { ORDER_APPROVAL_FORM_CONFIG } from '../../../../../../configs/order/order-config';
import { applyDefaultValues } from '../../../../../../form-config-patching/form-config-patching.util';
import { ApprovalService } from '../../../../../../services/wrapper-services/approval.service';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';
import { toApprovalFlags } from '../approval-flags';
import { OrderApprovalsStateService } from '../order-approvals-state.service';

@Component({
  selector: 'app-order-edit-approvals',
  imports: [FormComponent],
  templateUrl: './order-edit-approvals.component.html',
  styleUrl: './order-edit-approvals.component.scss',
})
export class OrderEditApprovalsComponent implements OrderEditTabComponent, OnInit {
  private readonly state = inject(OrderApprovalsStateService);
  private readonly approvalService = inject(ApprovalService);
  private readonly destroyRef = inject(DestroyRef);

  readonly order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup>();
  readonly isEditable = input.required<boolean>();

  protected readonly formConfig = computed(() => {
    const config = applyDefaultValues(ORDER_APPROVAL_FORM_CONFIG, this.state.persisted() ?? {});
    const editable = this.isEditable();
    return { ...config, fields: config.fields.map(field => ({ ...field, editable })) };
  });

  ngOnInit(): void {
    this.approvalService
      .getApprovalsOfOrder(this.order().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(approvals => this.state.persisted.set(toApprovalFlags(approvals)));
  }
}
