import { Injectable, signal } from '@angular/core';
import { ApprovalFlags } from './approval-flags';

/**
 * Last persisted approvals. `undefined` until the tab has loaded them.
 * Provided in `OrderEditComponent`, shared by the tab and `ApprovalsTabSaveStrategy`.
 */
@Injectable()
export class OrderApprovalsStateService {
  readonly persisted = signal<ApprovalFlags | undefined>(undefined);
}
