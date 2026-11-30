import { computed, Injectable, signal } from '@angular/core';
import { QuotationTableModel } from './quotation-table-model';

/**
 * Editing state of the quotations table.
 * No `providedIn: 'root'`: it is registered in the `providers` of `OrderEditComponent`,
 * so the tab component and the save strategy share one instance.
 */
@Injectable()
export class OrderQuotationsStateService {
  readonly quotations = signal<QuotationTableModel[]>([]);
  private readonly initialQuotations = signal<QuotationTableModel[]>([]);

  private readonly toDelete = signal<readonly QuotationTableModel[]>([]);
  private readonly toUpdate = signal<ReadonlyMap<number, QuotationTableModel>>(new Map());

  readonly isDirty = computed(
    () =>
      this.quotations().some(q => q.index === undefined) ||
      this.toDelete().length > 0 ||
      this.toUpdate().size > 0
  );

  /** Resets to the given list (after load/save) or to the last persisted state (revert). */
  resetQuotationList(quotations?: QuotationTableModel[]): void {
    quotations ??= this.initialQuotations();
    this.quotations.set(quotations);
    this.initialQuotations.set(quotations);
    this.toDelete.set([]);
    this.toUpdate.set(new Map());
  }

  addQuotation(quotation: QuotationTableModel): void {
    this.quotations.update(current => [...current, { ...quotation, position: current.length + 1 }]);
  }

  updateQuotation(oldQuotation: QuotationTableModel, updated: QuotationTableModel): void {
    if (oldQuotation.index !== updated.index) {
      throw new Error('Cannot change the index of an existing quotation.');
    }

    const index = updated.index;
    if (index === undefined) {
      // Not saved yet: replace locally only
      this.quotations.update(current =>
        current.map(q => (q === oldQuotation ? { ...q, ...updated } : q))
      );
      return;
    }

    this.toUpdate.update(map => new Map(map).set(index, updated));
    this.quotations.update(current =>
      current.map(q => (q.index === index ? { ...updated, position: q.position } : q))
    );
  }

  removeQuotation(quotation: QuotationTableModel): void {
    const index = quotation.index;
    if (index !== undefined) {
      this.toDelete.update(list => [...list, quotation]);
      this.toUpdate.update(map => {
        const next = new Map(map);
        next.delete(index);
        return next;
      });
    }
    this.quotations.update(current =>
      current.filter(q => q !== quotation).map((q, i) => ({ ...q, position: i + 1 }))
    );
  }

  getPendingCreations(): QuotationTableModel[] {
    return this.quotations().filter(q => q.index === undefined);
  }

  getPendingUpdates(): QuotationTableModel[] {
    return [...this.toUpdate().values()];
  }

  getPendingDeletions(): QuotationTableModel[] {
    return [...this.toDelete()];
  }
}
