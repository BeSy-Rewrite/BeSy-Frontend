import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { UsersService, WrapResponseDTO } from '../../api-services-v2';
import { UsersWrapperService } from './users-wrapper.service';

export const WRAP_SEEN_PREFERENCE_TYPE = 'WRAP_SEEN';

@Injectable({ providedIn: 'root' })
export class WrapWrapperService {
  private readonly usersService = inject(UsersService);
  private readonly usersWrapper = inject(UsersWrapperService);

  /** Years in which the current user created orders, newest first. */
  getYears(): Observable<number[]> {
    return this.usersService.getCurrentUserWrapYears();
  }

  getWrap(year: number): Observable<WrapResponseDTO> {
    return this.usersService.getCurrentUserWrap(year);
  }

  /** Whether the presentation of the year already started once. If unknown, it must not start again. */
  hasSeen(year: number): Observable<boolean> {
    return this.usersWrapper.getCurrentUserPreferences(WRAP_SEEN_PREFERENCE_TYPE).pipe(
      map(preferences => preferences.some(p => p.preferences?.['year'] === year)),
      catchError(() => of(true))
    );
  }

  markSeen(year: number): Observable<void> {
    return this.usersWrapper
      .addCurrentUserPreference({
        preference_type: WRAP_SEEN_PREFERENCE_TYPE,
        preferences: { year },
      })
      .pipe(map(() => undefined));
  }
}
