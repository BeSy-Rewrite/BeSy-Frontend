import { inject, Injectable } from '@angular/core';
import { ApprovalRequestDTO, OrderControllerService } from '../../api-services-v2';

@Injectable({ providedIn: 'root' })
export class ApprovalService {
  private readonly orderService = inject(OrderControllerService);

  getApprovalsOfOrder(orderId: number) {
    return this.orderService.getOrderApprovals(orderId);
  }

  patchApprovalsOfOrder(orderId: number, approvals: Partial<ApprovalRequestDTO>) {
    return this.orderService.updateOrderApprovals(orderId, approvals as ApprovalRequestDTO);
  }
}
