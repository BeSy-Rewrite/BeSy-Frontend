import { inject, Injectable } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { concat, map, Observable, of, switchMap, tap, toArray } from 'rxjs';
import { QuotationService } from '../../../../../services/wrapper-services/quotation.service';
import { EditingFormattedOrder } from '../../editing-formatted-order';
import { OrderQuotationsStateService } from '../../tabs/order-edit-quotations/order-quotations-state.service';
import {
  mapResponseToTableModel,
  mapTableModelToRequestDTO,
} from '../../tabs/order-edit-quotations/quotation-table-model';
import { OrderEditTabIdentifier } from '../../tabs/order-edit-tab.config';
import { TabSaveStrategy } from '../tab-save-strategy';

/** Saves added/updated/deleted quotations of an order. */
@Injectable()
export class QuotationsTabSaveStrategy implements TabSaveStrategy {
  readonly tabIdentifier = OrderEditTabIdentifier.QUOTATIONS;

  private readonly state = inject(OrderQuotationsStateService);
  private readonly quotationService = inject(QuotationService);

  save(
    _formGroup: FormGroup,
    order: EditingFormattedOrder
  ): Observable<Partial<EditingFormattedOrder>> {
    const toCreate = this.state.getPendingCreations();
    const toUpdate = this.state.getPendingUpdates();
    const toDelete = this.state.getPendingDeletions().sort((a, b) => b.index! - a.index!);

    if (toCreate.length === 0 && toUpdate.length === 0 && toDelete.length === 0) {
      return of({});
    }

    const requests$ = [
      ...toUpdate.map(q =>
        this.quotationService.updateQuotationOfOrder(
          order.id,
          q.index!,
          mapTableModelToRequestDTO(q)
        )
      ),
      ...toDelete.map(q => this.quotationService.deleteQuotationOfOrder(order.id, q.index!)),
      ...(toCreate.length > 0
        ? [
            this.quotationService.bulkCreateQuotationsForOrder(
              order.id,
              toCreate.map(q => mapTableModelToRequestDTO(q))
            ),
          ]
        : []),
    ];

    return concat(...requests$).pipe(
      toArray(), // wait until all requests have finished
      // reload to get the real indexes of created quotations
      switchMap(() => this.quotationService.getAllQuotationsOfOrder(order.id)),
      map(response => mapResponseToTableModel(response)),
      tap(persisted => this.state.resetQuotationList(persisted)),
      // quotations are not a field of EditingFormattedOrder -> empty patch
      map(() => ({}) as Partial<EditingFormattedOrder>)
    );
  }

  revert(_formGroup: FormGroup): void {
    this.state.resetQuotationList();
  }
}
