import { inject } from '@angular/core';
import { ResolveFn, Router } from '@angular/router';
import { catchError, Observable, throwError } from 'rxjs';
import { OrderResponseDTO } from '../api-services-v2';
import { OrdersWrapperService } from '../services/wrapper-services/orders/orders-wrapper.service';

export const orderResolver: ResolveFn<OrderResponseDTO> = (route): Observable<OrderResponseDTO> => {
  const ordersService = inject(OrdersWrapperService);
  const router = inject(Router);

  const id = route.paramMap.get('id')!;

  return ordersService.getOrderByIdOrOrderNumber(id).pipe(
    catchError(error => {
      console.error(`Failed to fetch order with id ${id}:`, error);
      void router.navigate(['/not-found'], { skipLocationChange: true });
      return throwError(
        () => new Error(`Failed to fetch order with id ${id} with error: ${error.message}`)
      );
    })
  );
};
