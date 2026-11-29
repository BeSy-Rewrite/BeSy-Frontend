import { Component, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, finalize, merge, Observable, of, startWith, switchMap, tap } from 'rxjs';
import {
  DocumentControllerService,
  DocumentRequestDTO,
  DocumentResponseDTO,
  OrderResponseDTO,
} from '../../../api-services-v2';
import { DOCUMENT_UPLOAD_FORM_CONFIG } from '../../../configs/document-upload-config';
import { DocumentUploadTrackerService } from '../../../services/document-upload-tracker.service';
import { ToastService } from '../../../services/toast.service';
import { FileInputComponent } from '../../file-input/file-input.component';
import { FormComponent, FormConfig } from '../../form-component/form-component.component';
import { LinkableToastMessageComponent } from '../../linkable-toast-message/linkable-toast-message.component';
import { describeHttpError, toIsoDate } from '../document-helpers';

export interface DocumentUploadData {
  order: OrderResponseDTO;
  /** Set to upload or replace the file of an existing document. */
  document?: DocumentResponseDTO;
  /** Called with every state the backend returned, so the list can update immediately. */
  onComplete?: (document: DocumentResponseDTO) => void;
}

@Component({
  selector: 'app-document-upload',
  imports: [
    MatDialogModule,
    MatButtonModule,
    ReactiveFormsModule,
    FormsModule,
    MatInputModule,
    MatRadioModule,
    FormComponent,
    FileInputComponent,
  ],
  templateUrl: './document-upload.component.html',
  styleUrl: './document-upload.component.scss',
})
export class DocumentUploadComponent {
  private readonly api = inject(DocumentControllerService);
  private readonly tracker = inject(DocumentUploadTrackerService);
  private readonly toasts = inject(ToastService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialogRef = inject(MatDialogRef<DocumentUploadComponent>);
  readonly data = inject<DocumentUploadData>(MAT_DIALOG_DATA);

  /** What Paperless can consume (PDF, images, plain text). Paperless remains the authority; it rejects the rest. */
  readonly accept = '.pdf,.png,.jpg,.jpeg,.tif,.tiff,.gif,.webp,.txt';

  documentFormConfig: FormConfig = DOCUMENT_UPLOAD_FORM_CONFIG;
  documentFormGroup = new FormGroup({});

  readonly linkExistingDocument = new FormControl<boolean>(false);
  readonly existingDocumentId = new FormControl<number | null>(null, Validators.min(1));
  readonly selectedFile = signal<File | undefined>(undefined);
  readonly isValid = signal(false);
  readonly busy = signal(false);

  constructor() {
    merge(
      this.documentFormGroup.valueChanges,
      this.linkExistingDocument.valueChanges,
      this.existingDocumentId.valueChanges
    )
      .pipe(startWith([]))
      .subscribe(() => this.updateValidity());
  }

  updateValidity(): void {
    if (this.data.document) {
      this.isValid.set(this.selectedFile() !== undefined);
      return;
    }
    const existingIdValid = (this.existingDocumentId.value ?? 0) > 0;
    const sourceValid = this.linkExistingDocument.value
      ? existingIdValid
      : this.selectedFile() !== undefined;
    this.isValid.set(this.documentFormGroup.valid && sourceValid);
  }

  onFileSelected(file: File | undefined): void {
    this.selectedFile.set(file);
    this.updateValidity();
  }

  onUpload(): void {
    if (!this.isValid()) {
      this.snackBar.open('Bitte fülle alle erforderlichen Felder aus.', 'Schließen', {
        duration: 3000,
      });
      return;
    }
    const file = this.selectedFile();
    const request$ = this.data.document
      ? this.sendFile(this.data.document, file!)
      : this.createDocument(this.linkExistingDocument.value ? undefined : file);

    this.busy.set(true);
    request$.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.dialogRef.close(true),
      error: err =>
        this.notify(
          'error',
          `Fehler beim Hochladen von ${this.getDocumentInfo()} für Bestellung {LINK}\n${describeHttpError(err, 'Bitte versuchen Sie es erneut.')}`
        ),
    });
  }

  /** Metadata first, so a failing upload never loses what the user typed: the document stays and can be retried. */
  private createDocument(file: File | undefined): Observable<DocumentResponseDTO> {
    return this.api.createDocument(this.data.order.id!, this.buildRequest()).pipe(
      tap(created => this.data.onComplete?.(created)),
      switchMap(created => {
        if (!file) {
          this.notify(
            'success',
            `Das Dokument (Paperless-ID ${created.paperless_id}) wurde mit Bestellung {LINK} verknüpft.`,
            5000
          );
          return of(created);
        }
        return this.sendFile(created, file).pipe(
          catchError(err => {
            this.notify(
              'error',
              `Das Dokument wurde für Bestellung {LINK} angelegt, die Datei konnte aber nicht hochgeladen werden:\n` +
                `${describeHttpError(err, 'Unbekannter Fehler.')}\nSie können den Upload in der Dokumentliste wiederholen.`
            );
            return of(created);
          })
        );
      })
    );
  }

  private sendFile(document: DocumentResponseDTO, file: File): Observable<DocumentResponseDTO> {
    return this.api.uploadFile(document.order_id, document.id, file).pipe(
      tap(updated => {
        this.data.onComplete?.(updated);
        this.tracker.track(updated, file.name);
      })
    );
  }

  private buildRequest(): DocumentRequestDTO {
    const form = this.documentFormGroup.value as { comment?: string; date?: unknown };
    return {
      comment: form.comment ?? '',
      document_date: toIsoDate(form.date),
      paperless_id: this.linkExistingDocument.value
        ? (this.existingDocumentId.value ?? undefined)
        : undefined,
    };
  }

  getDocumentInfo(): string {
    return this.linkExistingDocument.value && !this.data.document
      ? `Paperless-ID ${this.existingDocumentId.value}`
      : (this.selectedFile()?.name ?? 'Unbekannte Datei');
  }

  private notify(type: 'success' | 'error', message: string, duration?: number): void {
    this.toasts.addToast({
      message: LinkableToastMessageComponent,
      inputs: {
        message,
        links: [{ text: String(this.data.order.id), url: `/orders/${this.data.order.id}` }],
      },
      type,
      duration,
    });
  }
}
