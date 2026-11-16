import { inject, Injectable } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Observable, switchMap } from 'rxjs';
import { OrdersWrapperService } from '../../../../../services/wrapper-services/orders/orders-wrapper.service';
import { EditingFormattedOrder } from '../../editing-formatted-order';
import { EditOrderFormattingService } from '../../formatting/edit-order-formatting.service';
import { OrderEditTabIdentifier } from '../../tabs/order-edit-tab.config';
import { TabSaveStrategy } from '../tab-save-strategy';

@Injectable()
export class MainOfferTabSaveStrategy implements TabSaveStrategy {
  readonly tabIdentifier = OrderEditTabIdentifier.MAIN_OFFER;
  private readonly orderService = inject(OrdersWrapperService);
  private readonly orderFormattingService = inject(EditOrderFormattingService);

  save(
    formGroup: FormGroup,
    order: EditingFormattedOrder
  ): Observable<Partial<EditingFormattedOrder>> {
    return this.orderService
      .patchOrderById(
        order.id,
        this.orderFormattingService.mapFormattedOrderToRequest(formGroup.value)
      )
      .pipe(switchMap(order => this.orderFormattingService.formatOrderData(order)));
  }

  revert(_formGroup: FormGroup): void {}
}
