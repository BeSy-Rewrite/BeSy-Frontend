import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { UsersService } from '../../api-services-v2';
import { UsersWrapperService } from './users-wrapper.service';
import { WrapWrapperService } from './wrap-wrapper.service';

describe('WrapWrapperService', () => {
  let users: jasmine.SpyObj<UsersWrapperService>;
  let service: WrapWrapperService;

  beforeEach(() => {
    users = jasmine.createSpyObj('UsersWrapperService', [
      'getCurrentUserPreferences',
      'addCurrentUserPreference',
    ]);
    TestBed.configureTestingModule({
      providers: [
        { provide: UsersService, useValue: {} },
        { provide: UsersWrapperService, useValue: users },
      ],
    });
    service = TestBed.inject(WrapWrapperService);
  });

  const seen = (year: number) => ({ id: 1, preference_type: 'WRAP_SEEN', preferences: { year } });

  it('knows which years were already presented', () => {
    users.getCurrentUserPreferences.and.returnValue(of([seen(2025)]));
    const results: boolean[] = [];
    service.hasSeen(2025).subscribe(r => results.push(r));
    service.hasSeen(2026).subscribe(r => results.push(r));
    expect(results).toEqual([true, false]);
    expect(users.getCurrentUserPreferences).toHaveBeenCalledWith('WRAP_SEEN');
  });

  it('does not force the presentation on users whose preferences cannot be loaded', () => {
    users.getCurrentUserPreferences.and.returnValue(throwError(() => new Error('offline')));
    let result: boolean | undefined;
    service.hasSeen(2025).subscribe(r => (result = r));
    expect(result).toBeTrue();
  });

  it('remembers a presented year', () => {
    users.addCurrentUserPreference.and.returnValue(of(seen(2026)));
    service.markSeen(2026).subscribe();
    expect(users.addCurrentUserPreference).toHaveBeenCalledWith({
      preference_type: 'WRAP_SEEN',
      preferences: { year: 2026 },
    });
  });
});
