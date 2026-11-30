import { inject, Injectable } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { map, Observable, of, tap } from 'rxjs';
import { ApprovalService } from '../../../../../services/wrapper-services/approval.service';
import { EditingFormattedOrder } from '../../editing-formatted-order';
import {
  getChangedApprovalFlags,
  toApprovalFlags,
} from '../../tabs/order-edit-approvals/approval-flags';
import { OrderApprovalsStateService } from '../../tabs/order-edit-approvals/order-approvals-state.service';
import {
  ORDER_EDITING_TAB_STATE_MAP,
  OrderEditTabIdentifier,
} from '../../tabs/order-edit-tab.config';
import { TabSaveStrategy } from '../tab-save-strategy';

@Injectable()
export class ApprovalsTabSaveStrategy implements TabSaveStrategy {
  readonly tabIdentifier = OrderEditTabIdentifier.APPROVALS;

  private readonly state = inject(OrderApprovalsStateService);
  private readonly approvalService = inject(ApprovalService);

  save(
    formGroup: FormGroup,
    order: EditingFormattedOrder
  ): Observable<Partial<EditingFormattedOrder>> {
    const persisted = this.state.persisted();
    const editable =
      !!order.status && ORDER_EDITING_TAB_STATE_MAP[this.tabIdentifier].includes(order.status);

    // Tab never opened (nothing loaded) or order status does not allow approvals
    if (!persisted || !editable) return of({});

    const changes = getChangedApprovalFlags(persisted, toApprovalFlags(formGroup.getRawValue()));
    if (Object.keys(changes).length === 0) return of({});

    return this.approvalService.patchApprovalsOfOrder(order.id, changes).pipe(
      tap(updated => this.state.persisted.set(toApprovalFlags(updated))),
      // approvals are not a field of EditingFormattedOrder -> empty patch
      map(() => ({}) as Partial<EditingFormattedOrder>)
    );
  }

  revert(formGroup: FormGroup): void {
    const persisted = this.state.persisted();
    if (persisted) formGroup.patchValue(persisted);
  }
}
