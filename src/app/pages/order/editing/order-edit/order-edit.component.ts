import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterModule } from '@angular/router';
import { OrderResponseDTO } from '../../../../api-services-v2';
import { ConfirmDialogComponent } from '../../../../components/confirm-dialog/confirm-dialog.component';
import { OrderDocumentsComponent } from '../../../../components/documents/order-documents/order-documents.component';
import { StateDisplayComponent } from '../../../../components/state-display/state-display.component';
import { BesyNumberPipe } from '../../../../utils/besy-number.pipe';
import { EditingFormattedOrder } from '../editing-formatted-order';
import { AddressesTabSaveStrategy } from '../saving/strategies/addresses-tab-save-strategy';
import { ApprovalsTabSaveStrategy } from '../saving/strategies/approvals-tab-save-strategy';
import { ItemsTabSaveStrategy } from '../saving/strategies/items-tab-save-strategy';
import { MainOfferTabSaveStrategy } from '../saving/strategies/main-offer-tab-save-strategy';
import { QuotationsTabSaveStrategy } from '../saving/strategies/quotations-tab-save-strategy';
import { TAB_SAVE_STRATEGY, TabSaveStrategy } from '../saving/tab-save-strategy';
import { OrderAddressesStateService } from '../tabs/order-edit-addresses/order-addresses-state.service';
import { OrderEditAddressesComponent } from '../tabs/order-edit-addresses/order-edit-addresses/order-edit-addresses.component';
import { OrderApprovalsStateService } from '../tabs/order-edit-approvals/order-approvals-state.service';
import { OrderEditApprovalsComponent } from '../tabs/order-edit-approvals/order-edit-approvals/order-edit-approvals.component';
import { OrderEditGeneralComponent } from '../tabs/order-edit-general/order-edit-general.component';
import { OrderEditItemsComponent } from '../tabs/order-edit-items/order-edit-items/order-edit-items.component';
import { OrderItemsStateService } from '../tabs/order-edit-items/order-items-state.service';
import { OrderEditQuotationsComponent } from '../tabs/order-edit-quotations/order-edit-quotations/order-edit-quotations.component';
import { OrderQuotationsStateService } from '../tabs/order-edit-quotations/order-quotations-state.service';
import { ORDER_EDITING_TABS, OrderEditTabIdentifier } from '../tabs/order-edit-tab.config';
import { OrderMainOfferComponent } from '../tabs/order-main-offer/order-main-offer/order-main-offer.component';
import { SupplierChoiceComponent } from '../tabs/order-main-offer/supplier-choice/supplier-choice.component';

type TabFormGroups = Record<OrderEditTabIdentifier, FormGroup>;

@Component({
  selector: 'app-order-edit',
  imports: [
    RouterModule,
    MatDividerModule,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    StateDisplayComponent,
    OrderEditGeneralComponent,
    OrderDocumentsComponent,
    OrderEditItemsComponent,
    OrderMainOfferComponent,
    BesyNumberPipe,
    SupplierChoiceComponent,
    OrderEditQuotationsComponent,
    OrderEditAddressesComponent,
    OrderEditApprovalsComponent,
  ],
  providers: [
    OrderItemsStateService,
    OrderQuotationsStateService,
    OrderAddressesStateService,
    OrderApprovalsStateService,
    { provide: TAB_SAVE_STRATEGY, useClass: ItemsTabSaveStrategy, multi: true },
    { provide: TAB_SAVE_STRATEGY, useClass: MainOfferTabSaveStrategy, multi: true },
    { provide: TAB_SAVE_STRATEGY, useClass: QuotationsTabSaveStrategy, multi: true },
    { provide: TAB_SAVE_STRATEGY, useClass: AddressesTabSaveStrategy, multi: true },
    { provide: TAB_SAVE_STRATEGY, useClass: ApprovalsTabSaveStrategy, multi: true },
  ],
  templateUrl: './order-edit.component.html',
  styleUrl: './order-edit.component.scss',
})
export class OrderEditComponent {
  protected readonly tabIdentifiers = OrderEditTabIdentifier;
  protected readonly tabs = ORDER_EDITING_TABS;

  private readonly strategies = inject(TAB_SAVE_STRATEGY) as TabSaveStrategy[]; // multi -> Array
  private readonly formBuilder = inject(FormBuilder);
  private readonly dialog = inject(MatDialog);

  protected readonly order = input.required<OrderResponseDTO>();
  /**
   * Formatted for use in FormGroups.
   * Autocompletable values are formatted as {@link AutocompleteOption}.
   */
  protected readonly formattedOrder = input.required<EditingFormattedOrder>();

  protected readonly selectedTabIndex = signal(0);
  private readonly selectedTabIdentifier = computed(
    () => this.tabs[this.selectedTabIndex()].identifier
  );

  protected readonly formGroup: FormGroup<TabFormGroups>;
  protected readonly tabFormGroups: TabFormGroups;

  constructor() {
    this.formGroup = this.formBuilder.group(
      Object.fromEntries(
        this.tabs.map(({ identifier }) => [identifier, this.formBuilder.group({})])
      ) as TabFormGroups
    );

    this.tabFormGroups = this.formGroup.controls;
  }

  protected isTabEditable(tabIdentifier: OrderEditTabIdentifier): boolean {
    const state = this.formattedOrder().status;
    if (!state) {
      console.error('Order status is undefined.');
      throw new Error('Order status is undefined.');
    }

    return (
      this.tabs.find(t => t.identifier === tabIdentifier)?.enabledStates.includes(state) ?? false
    );
  }

  protected saveTab(identifier: OrderEditTabIdentifier = this.selectedTabIdentifier()): void {
    const strategy = this.strategies.find(s => s.tabIdentifier === identifier);
    if (!strategy) {
      console.error(`Keine Save-Strategy für Tab "${identifier}" registriert.`);
      return;
    }

    const tabFormGroup = this.formGroup.get(identifier) as FormGroup;
    strategy.save(tabFormGroup, this.formattedOrder()).subscribe({
      next: patch => this.applyOrderPatch(patch),
      error: err => console.error(`Speichern von Tab "${identifier}" fehlgeschlagen:`, err),
    });
    tabFormGroup.markAsPristine();
  }

  protected saveAll(): void {
    // Hinweis: Für echte Atomarität ggf. concatMap/forkJoin statt sequenziellem Aufruf verwenden.
    for (const tab of this.tabs) {
      this.saveTab(tab.identifier);
    }
    this.formGroup.markAsPristine();
  }

  private applyOrderPatch(patch: Partial<EditingFormattedOrder>): void {
    if (Object.keys(patch).length === 0) return;
    // z. B. formattedOrder-Signal neu befüllen / betroffene Felder in den Form-Groups patchen
  }

  protected revertTab(identifier: OrderEditTabIdentifier = this.selectedTabIdentifier()): void {
    const strategy = this.strategies.find(s => s.tabIdentifier === identifier);
    if (!strategy) {
      console.error(`Keine Revert-Strategy für Tab "${identifier}" registriert.`);
      return;
    }

    const tabFormGroup = this.formGroup.get(identifier) as FormGroup;
    strategy.revert(tabFormGroup);
    tabFormGroup.markAsPristine();
  }

  protected revertAll(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Alle Änderungen zurücksetzen',
        message:
          'Möchten Sie wirklich alle Änderungen zurücksetzen? Alle ungespeicherten Änderungen gehen verloren.',
        confirmButtonText: 'Zurücksetzen',
        cancelButtonText: 'Abbrechen',
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        for (const tab of this.tabs) {
          this.revertTab(tab.identifier);
        }
      }
    });
  }

  protected startTour(): void {
    console.log('Starting tour...');
  }
}
