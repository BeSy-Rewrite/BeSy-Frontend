import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TrackingService } from '../../services/tracking.service';
import { UserWrap, UserWrapService } from '../../services/user-wrap.service';
import { WrapPageComponent } from './wrap-page.component';

describe('WrapPageComponent', () => {
  it('links highlighted orders to the order page', () => {
    const snapshot = { id: 'IT4711/26/003', label: 'Monitore', orderIdNumeric: 42 };
    const wrap = {
      id: 'wrap-year-2026',
      period: 'year',
      generatedAt: '2026-12-10T10:00:00Z',
      metrics: {
        priciestOrder: snapshot,
        mostItemsOrder: snapshot,
        mostMailsOrder: snapshot,
        timeOnPageMs: 0,
      },
    } as unknown as UserWrap;
    TestBed.configureTestingModule({
      imports: [WrapPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: UserWrapService,
          useValue: { getHistory: () => of([wrap]), generateWrap: () => of(wrap) },
        },
        {
          provide: TrackingService,
          useValue: { getTrackingSettings: () => of({ disableTracking: false }) },
        },
      ],
    });

    const fixture = TestBed.createComponent(WrapPageComponent);
    fixture.detectChanges();

    const anchors: HTMLAnchorElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('a[href]')
    );
    expect(anchors.length).toBe(5);
    expect(new Set(anchors.map(a => a.getAttribute('href')))).toEqual(new Set(['/orders/42']));
  });
});
