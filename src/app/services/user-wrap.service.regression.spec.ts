import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, Subject, timeout } from 'rxjs';
import { OrderResponseDTO, OrderStatus, UserPreferencesResponseDTO } from '../api-services-v2';
import { CachedOrdersService } from './cached-orders.service';
import { MailTrackingService } from './mail-tracking.service';
import { OrderSubresourceResolverService } from './order-subresource-resolver.service';
import { TrackingService } from './tracking.service';
import { UserWrap, UserWrapService, YEAR_WRAP_GENERATION_MONTH } from './user-wrap.service';
import { OrdersWrapperService } from './wrapper-services/orders/orders-wrapper.service';
import { UsersWrapperService } from './wrapper-services/users-wrapper.service';

const IN_GENERATION_MONTH = new Date(2026, YEAR_WRAP_GENERATION_MONTH, 10, 12);
const OUTSIDE_GENERATION_MONTH = new Date(2026, YEAR_WRAP_GENERATION_MONTH - 1, 10, 12);

describe('UserWrapService regressions', () => {
  let orders: OrderResponseDTO[];
  let preferences: Subject<UserPreferencesResponseDTO[]>;

  beforeEach(() => {
    orders = [];
    preferences = new Subject();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: OrdersWrapperService,
          useValue: {
            getOrderItems: () => Promise.resolve([{ item_id: 1, quantity: 2 }]),
            getOrderStatusHistory: () => Promise.resolve([]),
          },
        },
        {
          provide: CachedOrdersService,
          useValue: { getAllOrders: () => of({ content: orders }) },
        },
        {
          provide: OrderSubresourceResolverService,
          useValue: { resolveOrderSubresources: () => of({ besy_number: 'IT1/26/001' }) },
        },
        {
          provide: UsersWrapperService,
          useValue: {
            getCurrentUser: () => of({ id: '1' }),
            getCurrentUserPreferences: () => preferences.asObservable(),
            addCurrentUserPreference: () => of({ id: 1, preferences: {} }),
            updateCurrentUserPreferenceById: () => of({ id: 1, preferences: {} }),
          },
        },
        { provide: TrackingService, useValue: { getTrackingData: () => of([]) } },
        { provide: MailTrackingService, useValue: { getMailsSentForOrder: () => of(0) } },
      ],
    });
  });

  afterEach(() => jasmine.clock().uninstall());

  function serviceAt(date: Date): UserWrapService {
    jasmine.clock().install().mockDate(date);
    return TestBed.inject(UserWrapService);
  }

  function order(id: number, price: number, status: OrderStatus): OrderResponseDTO {
    return {
      id,
      status,
      quote_price: price,
      content_description: `Order ${id}`,
      last_updated_time: new Date(2026, 5, 1).toISOString(),
    };
  }

  function generated(service: UserWrapService): Promise<UserWrap> {
    let result: UserWrap | undefined;
    service.generateWrap('year').subscribe(wrap => (result = wrap));
    preferences.next([]);
    // Orders are resolved through native promises, which the mocked clock does not control.
    return new Promise<void>(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(null);
    }).then(() => {
      if (!result) throw new Error('generateWrap completed without emitting a wrap');
      return result;
    });
  }

  it('generates an empty wrap for a user without orders', async () => {
    const wrap = await generated(serviceAt(IN_GENERATION_MONTH));
    expect(wrap.metrics.orderCount).toBe(0);
  });

  it('returns the stored wrap even if it is requested before the history has loaded', async () => {
    const stored = { id: 'wrap-year-2025', period: 'year', generatedAt: '2025-12-05T10:00:00Z' };
    const service = serviceAt(OUTSIDE_GENERATION_MONTH);
    const pending = firstValueFrom(service.generateWrap('year').pipe(timeout({ first: 1000 })));
    preferences.next([{ id: 1, preference_type: 'BESY_USER_WRAPS', preferences: stored }]);
    expect((await pending).id).toBe('wrap-year-2025');
  });

  it('ignores deleted orders', async () => {
    orders = [order(1, 100, OrderStatus.SENT), order(2, 9999, OrderStatus.DELETED)];
    const wrap = await generated(serviceAt(IN_GENERATION_MONTH));
    expect(wrap.metrics.orderCount).toBe(1);
    expect(wrap.metrics.totalValue).toBe(100);
    expect(wrap.metrics.priciestOrder?.orderIdNumeric).toBe(1);
  });
});
