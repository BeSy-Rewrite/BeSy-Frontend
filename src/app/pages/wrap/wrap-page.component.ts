import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, forkJoin, of, Subject, switchMap } from 'rxjs';
import { WrapResponseDTO } from '../../api-services-v2';
import { shareWrapSlide } from '../../components/wrap/wrap-share-feedback';
import { WrapSlideComponent } from '../../components/wrap/wrap-slide/wrap-slide.component';
import { buildWrapSlides, WrapSlide } from '../../components/wrap/wrap-slides';
import { WrapStoryComponent } from '../../components/wrap/wrap-story/wrap-story.component';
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

  private readonly wraps = inject(WrapWrapperService);
  private readonly shareService = inject(WrapShareService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly requestedYear = new Subject<number>();

  constructor() {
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
        if (!result) {
          this.state.set('error');
          return;
        }
        this.wrap.set(result.wrap);
        this.state.set(this.slides().length > 0 ? 'ready' : 'empty');
        if (!result.seen && this.state() === 'ready') this.startFirstTime(result.wrap.year);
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
        else this.state.set('empty');
      },
      error: () => this.state.set('error'),
    });
  }

  protected select(year: number): void {
    this.year.set(year);
    this.state.set('loading');
    this.requestedYear.next(year);
  }

  protected async share(slide: WrapSlide): Promise<void> {
    const message = await shareWrapSlide(this.shareService, slide, this.wrap()!.year);
    if (message) this.snackBar.open(message, 'Schließen', { duration: 5000 });
  }

  private startFirstTime(year: number): void {
    this.playing.set(true);
    // only the replay protection is lost if this fails, so there is nothing to tell the user
    this.wraps.markSeen(year).subscribe({ error: () => undefined });
  }
}
