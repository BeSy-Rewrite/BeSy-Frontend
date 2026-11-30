import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, forkJoin, of, Subject, switchMap } from 'rxjs';
import { WrapResponseDTO } from '../../api-services-v2';
import { shareWrapSlide } from '../../components/wrap/wrap-share-feedback';
import { WrapSlideComponent } from '../../components/wrap/wrap-slide/wrap-slide.component';
import { buildWrapSlides, WrapSlide } from '../../components/wrap/wrap-slides';
import { WrapStoryComponent } from '../../components/wrap/wrap-story/wrap-story.component';
import { AuthenticationService } from '../../services/authentication.service';
import { WrapMusicService } from '../../services/wrap-music.service';
import { WrapShareService } from '../../services/wrap-share.service';
import { WrapWrapperService } from '../../services/wrapper-services/wrap-wrapper.service';

type PageState = 'loading' | 'ready' | 'empty' | 'error';

@Component({
  selector: 'app-wrap-page',
  imports: [MatIconModule, MatProgressBarModule, WrapSlideComponent, WrapStoryComponent],
  templateUrl: './wrap-page.component.html',
  styleUrl: './wrap-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WrapPageComponent implements OnInit {
  /** Query parameter: start the presentation even if it was already seen. */
  readonly play = input<string>();

  protected readonly state = signal<PageState>('loading');
  protected readonly years = signal<number[]>([]);
  protected readonly year = signal<number | undefined>(undefined);
  protected readonly wrap = signal<WrapResponseDTO | undefined>(undefined);
  protected readonly playing = signal(false);

  protected readonly slides = computed(() => {
    const wrap = this.wrap();
    return wrap ? buildWrapSlides(wrap) : [];
  });
  protected readonly sections = computed(() => {
    const cards = this.slides().filter(slide => slide.shareable);
    return [
      { title: 'Deine Statistiken', slides: cards.filter(s => s.section === 'own') },
      { title: 'Rankings', slides: cards.filter(s => s.section === 'ranking') },
    ].filter(section => section.slides.length > 0);
  });

  private readonly auth = inject(AuthenticationService);
  private readonly music = inject(WrapMusicService);
  private readonly router = inject(Router);
  private readonly wraps = inject(WrapWrapperService);
  private readonly shareService = inject(WrapShareService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly requestedYear = new Subject<number>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.music.stop());
    // switchMap drops the answer for a year the user has already switched away from
    this.requestedYear
      .pipe(
        switchMap(year =>
          forkJoin({ wrap: this.wraps.getWrap(year), seen: this.wraps.hasSeen(year) }).pipe(
            catchError(() => of(undefined))
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(result => {
        if (!result) return this.showNothing('error');
        this.wrap.set(result.wrap);
        if (this.slides().length === 0) return this.showNothing('empty');
        this.state.set('ready');
        this.autostart(result.wrap.year, result.seen);
      });
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.wraps.getYears().subscribe({
      next: years => {
        this.years.set(years);
        if (years.length > 0) this.select(this.year() ?? years[0]);
        else this.showNothing('empty');
      },
      error: () => this.showNothing('error'),
    });
  }

  protected select(year: number): void {
    this.year.set(year);
    this.state.set('loading');
    this.requestedYear.next(year);
  }

  protected async share(slide: WrapSlide): Promise<void> {
    const message = await shareWrapSlide(
      this.shareService,
      slide,
      this.wrap()!.year,
      this.auth.getUsername()
    );
    if (message) this.snackBar.open(message, 'Schließen', { duration: 5000 });
  }

  private autostart(year: number, seen: boolean): void {
    const requested = this.play() !== undefined;
    if (seen && !requested) return;
    this.playing.set(true);
    if (!seen) {
      // only the replay protection is lost if this fails, so there is nothing to tell the user
      this.wraps.markSeen(year).subscribe({ error: () => undefined });
    }
    if (requested) {
      // otherwise a reload or a change of the year would start it again
      void this.router.navigate([], {
        queryParams: { play: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  /** The music may already have been started together with the presentation. */
  private showNothing(state: 'empty' | 'error'): void {
    this.state.set(state);
    this.music.stop();
  }
}
