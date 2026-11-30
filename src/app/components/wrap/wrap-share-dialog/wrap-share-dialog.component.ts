import { A11yModule } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AuthenticationService } from '../../../services/authentication.service';
import { WrapShareService } from '../../../services/wrap-share.service';
import { WrapSlide } from '../wrap-slides';

/**
 * Preview of the share image with everything the browser can do with it. Not a Material dialog, because those open
 * below the presentation.
 */
@Component({
  selector: 'app-wrap-share-dialog',
  imports: [A11yModule, MatIconModule, MatProgressBarModule],
  templateUrl: './wrap-share-dialog.component.html',
  styleUrl: './wrap-share-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class WrapShareDialogComponent implements OnInit {
  readonly slide = input.required<WrapSlide>();
  readonly year = input.required<number>();
  readonly closed = output<void>();

  protected readonly file = signal<File | undefined>(undefined);
  protected readonly preview = signal<string | undefined>(undefined);
  protected readonly message = signal('');
  protected readonly canShare = signal(false);
  protected readonly service = inject(WrapShareService);
  private readonly auth = inject(AuthenticationService);

  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      const preview = this.preview();
      if (preview) URL.revokeObjectURL(preview);
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      const sharedBy = this.auth.getUsername();
      // created up front, browsers only allow copying and sharing immediately after a click
      const file = await this.service.createImage(this.slide(), this.year(), sharedBy);
      if (this.destroyed) return;
      this.preview.set(URL.createObjectURL(file));
      this.canShare.set(this.service.canShare(file));
      this.file.set(file);
    } catch {
      this.message.set('Das Bild konnte nicht erstellt werden.');
    }
  }

  protected async copy(file: File): Promise<void> {
    const copied = await this.service.copy(file);
    this.message.set(
      copied
        ? 'Kopiert. Du kannst das Bild jetzt einfügen, zum Beispiel in Webex.'
        : 'Kopieren ist hier nicht erlaubt. Nutze stattdessen „Speichern“.'
    );
  }

  protected save(file: File): void {
    this.service.save(file);
    this.message.set('Gespeichert. Du findest das Bild in deinen Downloads.');
  }

  protected async share(file: File): Promise<void> {
    this.message.set('');
    const opened = await this.service.share(file, this.year());
    if (!opened) this.message.set('Teilen ist hier nicht möglich. Nutze „Speichern“.');
  }
}
