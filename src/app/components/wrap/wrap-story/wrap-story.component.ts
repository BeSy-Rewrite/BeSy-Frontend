import { A11yModule } from '@angular/cdk/a11y';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AuthenticationService } from '../../../services/authentication.service';
import { WrapMusicService } from '../../../services/wrap-music.service';
import { WrapShareService } from '../../../services/wrap-share.service';
import { shareWrapSlide } from '../wrap-share-feedback';
import { WrapSlideComponent } from '../wrap-slide/wrap-slide.component';
import { WrapSlide } from '../wrap-slides';

const TICK_MS = 100;

/** Time a slide stays on screen in milliseconds. Rankings and lists take longer to read. */
export function slideDuration(slide: WrapSlide): number {
  if (slide.ranking) return 9000;
  return slide.list || slide.bars ? 6500 : 5000;
}

/** Full screen presentation that plays the slides one after the other. */
@Component({
  selector: 'app-wrap-story',
  imports: [A11yModule, MatIconModule, WrapSlideComponent],
  templateUrl: './wrap-story.component.html',
  styleUrl: './wrap-story.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
})
export class WrapStoryComponent implements OnInit {
  readonly slides = input.required<WrapSlide[]>();
  readonly year = input.required<number>();
  readonly closed = output<void>();

  readonly index = signal(0);
  readonly paused = signal(false);
  /** Snack bars would be hidden behind the presentation. */
  protected readonly message = signal<string | undefined>(undefined);
  protected readonly elapsed = signal(0);
  protected readonly slide = computed(() => this.slides()[this.index()]);
  protected readonly isLast = computed(() => this.index() === this.slides().length - 1);
  /** Share of the current slide that has been played, in percent. */
  protected readonly progress = computed(() =>
    Math.min(100, (this.elapsed() / slideDuration(this.slide())) * 100)
  );

  protected readonly music = inject(WrapMusicService);
  private readonly auth = inject(AuthenticationService);
  private readonly shareService = inject(WrapShareService);
  private readonly document = inject(DOCUMENT);

  private timer?: ReturnType<typeof setInterval>;
  private previousOverflow = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.timer);
      this.music.stop();
      this.document.body.style.overflow = this.previousOverflow;
    });
  }

  ngOnInit(): void {
    this.previousOverflow = this.document.body.style.overflow;
    this.document.body.style.overflow = 'hidden';
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.music.autoplay();
  }

  protected go(step: number): void {
    const target = this.index() + step;
    if (target < 0 || target >= this.slides().length) return;
    this.index.set(target);
    this.elapsed.set(0);
    this.message.set(undefined);
  }

  protected togglePause(): void {
    this.paused.update(paused => !paused);
  }

  protected async share(): Promise<void> {
    this.paused.set(true);
    const sharedBy = this.auth.getUsername();
    this.message.set(await shareWrapSlide(this.shareService, this.slide(), this.year(), sharedBy));
  }

  protected onKey(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowRight':
        return this.go(1);
      case 'ArrowLeft':
        return this.go(-1);
      case 'Escape':
        return this.closed.emit();
      case ' ':
        // space on a focused button or link must trigger that element
        if ((event.target as Partial<Element>).closest?.('button, a')) return;
        event.preventDefault();
        return this.togglePause();
    }
  }

  private tick(): void {
    if (this.paused() || this.document.hidden) return;
    if (this.elapsed() < slideDuration(this.slide()))
      this.elapsed.update(elapsed => elapsed + TICK_MS);
    else this.go(1);
  }
}
