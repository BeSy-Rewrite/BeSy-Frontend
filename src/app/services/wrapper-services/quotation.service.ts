import { inject, Injectable } from '@angular/core';
import { OrderControllerService, QuotationRequestDTO } from '../../api-services-v2';

@Injectable({
  providedIn: 'root',
})
export class QuotationService {
  private readonly orderService = inject(OrderControllerService);

  getAllQuotationsOfOrder(orderId: number) {
    return this.orderService.getOrderQuotations(orderId);
  }

  createQuotationForOrder(orderId: number, quotationRequestDTO: QuotationRequestDTO) {
    return this.orderService.createOrderQuotation(orderId, [quotationRequestDTO]);
  }

  updateQuotationOfOrder(
    orderId: number,
    quotationId: number,
    quotationRequestDTO: QuotationRequestDTO
  ) {
    return this.orderService.updateOrderQuotation(orderId, quotationId, quotationRequestDTO);
  }

  deleteQuotationOfOrder(orderId: number, quotationId: number) {
    return this.orderService.deleteOrderQuotation(orderId, quotationId);
  }

  bulkCreateQuotationsForOrder(orderId: number, quotationRequestDTOs: QuotationRequestDTO[]) {
    return this.orderService.createOrderQuotation(orderId, quotationRequestDTOs);
  }
}
