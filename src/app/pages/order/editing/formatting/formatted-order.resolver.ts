import { inject } from '@angular/core';
import { ResolveFn, Router } from '@angular/router';
import { catchError, Observable, switchMap, throwError } from 'rxjs';
import { OrdersWrapperService } from '../../../../services/wrapper-services/orders/orders-wrapper.service';
import { EditingFormattedOrder } from '../editing-formatted-order';
import { EditOrderFormattingService } from './edit-order-formatting.service';

export const formattedOrderResolver: ResolveFn<EditingFormattedOrder> = (
  route
): Observable<EditingFormattedOrder> => {
  const ordersService = inject(OrdersWrapperService);
  const orderFormattingService = inject(EditOrderFormattingService);
  const router = inject(Router);

  const id = route.paramMap.get('id')!;

  return ordersService.getOrderByIdOrOrderNumber(id).pipe(
    catchError(error => {
      console.error(`Failed to fetch order with id ${id}:`, error);
      void router.navigate(['/not-found'], { skipLocationChange: true });
      return throwError(
        () => new Error(`Failed to fetch order with id ${id} with error: ${error.message}`)
      );
    }),
    switchMap(order => orderFormattingService.formatOrderData(order))
  );
};
