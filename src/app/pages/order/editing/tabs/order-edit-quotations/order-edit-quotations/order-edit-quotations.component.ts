import { Component, computed, DestroyRef, effect, inject, input, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableDataSource } from '@angular/material/table';
import { GenericTableComponent } from '../../../../../../components/generic-table/generic-table.component';
import {
  ButtonColor,
  TableActionButton,
  TableColumn,
} from '../../../../../../models/generic-table';
import { QuotationService } from '../../../../../../services/wrapper-services/quotation.service';
import { formatDate, formatPriceToGerman } from '../../../../../../utils/formatting';
import { EditingFormattedOrder } from '../../../editing-formatted-order';
import { OrderEditTabComponent } from '../../order-edit-tab-component.interface';
import { OrderQuotationsStateService } from '../order-quotations-state.service';
import { QuotationDialogComponent } from '../quotation-dialog/quotation-dialog.component';
import { mapResponseToTableModel, QuotationTableModel } from '../quotation-table-model';

@Component({
  selector: 'app-order-edit-quotations',
  imports: [GenericTableComponent, MatButtonModule, MatIconModule, MatDialogModule],
  templateUrl: './order-edit-quotations.component.html',
  styleUrl: './order-edit-quotations.component.scss',
})
export class OrderEditQuotationsComponent implements OrderEditTabComponent, OnInit {
  /** Provided in `OrderEditComponent`, shared with `QuotationsTabSaveStrategy`. */
  private readonly quotationsState = inject(OrderQuotationsStateService);
  private readonly quotationService = inject(QuotationService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly order = input.required<EditingFormattedOrder>();
  readonly formGroup = input.required<FormGroup>();
  readonly isEditable = input.required<boolean>();

  protected readonly tableDataSource = computed(
    () => new MatTableDataSource(this.quotationsState.quotations())
  );

  protected readonly columns: TableColumn<QuotationTableModel>[] = [
    { id: 'position', label: 'Pos.' },
    { id: 'company_name', label: 'Anbieter' },
    { id: 'company_city', label: 'Ort' },
    {
      id: 'quote_date',
      label: 'Angebotsdatum',
      formatter: row => (row.has_quote ? formatDate(row.quote_date) : '-'),
    },
    {
      id: 'price',
      label: 'Preis (netto)',
      formatter: row =>
        row.has_quote && row.price != null ? formatPriceToGerman(row.price, 'EUR') : '-',
    },
  ];

  private readonly actionsDisabled = computed(() => !this.isEditable());

  protected readonly actions: TableActionButton<QuotationTableModel>[] = [
    {
      id: 'delete',
      label: 'Löschen',
      type: 'button',
      buttonType: 'filled',
      color: ButtonColor.WARN,
      action: quotation => this.quotationsState.removeQuotation(quotation),
      disabled: this.actionsDisabled,
    },
    {
      id: 'edit',
      label: 'Bearbeiten',
      type: 'button',
      buttonType: 'filled',
      color: ButtonColor.PRIMARY,
      action: quotation => this.openUpdateQuotationDialog(quotation),
      disabled: this.actionsDisabled,
    },
  ];

  constructor() {
    effect(() => {
      if (this.quotationsState.isDirty()) {
        this.formGroup().markAllAsDirty();
      }
    });
  }

  ngOnInit(): void {
    this.quotationService
      .getAllQuotationsOfOrder(this.order().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(response =>
        this.quotationsState.resetQuotationList(mapResponseToTableModel(response))
      );
  }

  openAddQuotationDialog(): void {
    this.openQuotationDialog(undefined, quotation => {
      if (quotation) this.quotationsState.addQuotation(quotation);
    });
  }

  openUpdateQuotationDialog(oldQuotation: QuotationTableModel): void {
    this.openQuotationDialog(oldQuotation, updated => {
      if (updated) this.quotationsState.updateQuotation(oldQuotation, updated);
    });
  }

  private openQuotationDialog(
    data: QuotationTableModel | undefined,
    onClosed: (quotation: QuotationTableModel | undefined) => void
  ): void {
    if (!this.isEditable()) {
      this.snackBar.open('Die Bestellung ist nicht editierbar.', 'OK', { duration: 3000 });
      return;
    }

    const dialogRef = this.dialog.open(QuotationDialogComponent, { width: '60%', data });
    dialogRef.afterClosed().subscribe(onClosed);
    this.destroyRef.onDestroy(() => dialogRef.close());
  }
}
