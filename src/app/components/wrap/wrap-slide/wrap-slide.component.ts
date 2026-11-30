import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatWrapValue } from '../wrap-format';
import { WrapSlide } from '../wrap-slides';

const COUNT_UP_DELAY_MS = 500;
const COUNT_UP_MS = 1100;

/** A statistic printed on an order slip. */
@Component({
  selector: 'app-wrap-slide',
  imports: [RouterLink],
  templateUrl: './wrap-slide.component.html',
  styleUrl: './wrap-slide.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.animated]': 'animated()', '[class.ranked]': 'dense()' },
})
export class WrapSlideComponent {
  readonly slide = input.required<WrapSlide>();
  /** Prints the slip and counts the number up, used by the presentation. */
  readonly animated = input(false);

  private readonly progress = signal(1);

  protected readonly finalValue = computed(() => this.format(1));
  protected readonly shownValue = computed(() => this.format(this.progress()));
  protected readonly longValue = computed(() => {
    const value = this.finalValue() ?? '';
    return value.length > 22 || value.split(/\s/).some(word => word.length > 13);
  });
  /** More content than a single number needs a smaller font to fit on the screen. */
  protected readonly dense = computed(() => {
    const { ranking, matrix, list } = this.slide();
    return !!ranking || !!matrix || (list?.length ?? 0) > 4;
  });
  protected readonly podium = computed(() => this.slide().ranking?.slice(0, 3) ?? []);
  protected readonly rest = computed(() => this.slide().ranking?.slice(3) ?? []);
  /** Names that would not fit into two columns. */
  protected readonly longNames = computed(() => this.rest().some(row => row.name.length > 34));
  protected readonly maxCell = computed(() =>
    Math.max(1, ...(this.slide().matrix?.rows ?? []).flatMap(row => row.cells))
  );
  protected readonly maxBar = computed(() =>
    Math.max(1, ...(this.slide().bars ?? []).map(bar => bar.value))
  );

  constructor() {
    effect(onCleanup => {
      const reducedMotion = globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!this.slide().value || !this.animated() || reducedMotion) {
        this.progress.set(1);
        return;
      }
      this.progress.set(0);
      const start = performance.now() + COUNT_UP_DELAY_MS;
      const step = (now: number) => {
        const elapsed = Math.min(1, Math.max(0, (now - start) / COUNT_UP_MS));
        this.progress.set(1 - (1 - elapsed) ** 3);
        if (elapsed < 1) frame = requestAnimationFrame(step);
      };
      let frame = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  private format(progress: number): string | undefined {
    const { value, headline } = this.slide();
    return value ? formatWrapValue(value, progress) : headline;
  }
}
