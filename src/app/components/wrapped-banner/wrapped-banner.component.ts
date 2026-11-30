import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthenticationService } from '../../services/authentication.service';
import { WrapMusicService } from '../../services/wrap-music.service';
import { WrapWrapperService } from '../../services/wrapper-services/wrap-wrapper.service';

/** Announces the year in review: full screen on the home page, as a small link everywhere else. */
@Component({
  selector: 'besy-wrapped-banner',
  imports: [A11yModule, MatIconModule, RouterLink],
  templateUrl: './wrapped-banner.component.html',
  styleUrl: './wrapped-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'dismiss()' },
})
export class WrappedBannerComponent {
  protected readonly wrappedUrl = environment.wrappedUrl;
  protected readonly year = new Date().getFullYear();

  private readonly auth = inject(AuthenticationService);
  private readonly music = inject(WrapMusicService);
  private readonly router = inject(Router);
  private readonly wraps = inject(WrapWrapperService);

  private readonly path = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );
  private readonly available = signal(false);
  private readonly dismissed = signal(this.wasDismissed());

  protected readonly view = computed<'overlay' | 'pill' | undefined>(() => {
    const path = this.path().split(/[?#]/)[0];
    if (!this.available() || path === this.wrappedUrl) return undefined;
    const overlay = path === '/' && environment.wrappedBannerEnabled && !this.dismissed();
    return overlay ? 'overlay' : 'pill';
  });

  constructor() {
    this.checkAvailability();
    this.auth.authStateChanged.pipe(takeUntilDestroyed()).subscribe(() => this.checkAvailability());
  }

  protected start(withMusic: boolean): void {
    this.music.setEnabled(withMusic);
    // within the click, because browsers do not allow audio otherwise
    this.music.autoplay();
    this.dismiss();
    void this.router.navigate([this.wrappedUrl], { queryParams: { play: true } });
  }

  protected dismiss(): void {
    if (this.view() !== 'overlay') return;
    this.dismissed.set(true);
    try {
      localStorage.setItem(this.dismissKey(), 'true');
    } catch {
      // without storage it only stays away until the next reload
    }
  }

  /** Only asks the backend if there could be something to announce. */
  private checkAvailability(): void {
    const isWrapMonth = environment.wrappedBannerMonths.includes(new Date().getMonth());
    if (!environment.wrappedEnabled || !isWrapMonth || !this.auth.hasValidToken()) {
      this.available.set(false);
      return;
    }
    if (this.available()) return;
    this.wraps.getYears().subscribe({
      next: years => this.available.set(years.includes(this.year)),
      error: () => this.available.set(false),
    });
  }

  private wasDismissed(): boolean {
    try {
      return localStorage.getItem(this.dismissKey()) !== null;
    } catch {
      return false;
    }
  }

  private dismissKey(): string {
    const now = new Date();
    return `besy-wrapped-banner-dismissed-${now.getFullYear()}-${now.getMonth()}`;
  }
}
