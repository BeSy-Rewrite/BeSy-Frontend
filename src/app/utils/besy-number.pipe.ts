import { Pipe, PipeTransform } from '@angular/core';
import { OrderResponseDTO } from '../api-services-v2';
import { getOrderNumber } from './formatting';

@Pipe({
  name: 'besyNumber',
})
export class BesyNumberPipe implements PipeTransform {
  transform(order: OrderResponseDTO): string | undefined {
    return getOrderNumber(order);
  }
}
