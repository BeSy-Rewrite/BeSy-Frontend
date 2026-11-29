import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  DocumentControllerService,
  DocumentResponseDTO,
  DocumentUpdateDTO,
} from '../../../api-services-v2';
import { describeHttpError } from '../document-helpers';

export interface DocumentEditData {
  document: DocumentResponseDTO;
  onSaved?: (document: DocumentResponseDTO) => void;
}

@Component({
  selector: 'app-document-edit',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './document-edit.component.html',
  styleUrl: './document-edit.component.scss',
})
export class DocumentEditComponent {
  private readonly api = inject(DocumentControllerService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialogRef = inject(MatDialogRef<DocumentEditComponent>);
  readonly data = inject<DocumentEditData>(MAT_DIALOG_DATA);

  readonly busy = signal(false);
  readonly form = new FormGroup({
    comment: new FormControl(this.data.document.comment, {
      nonNullable: true,
      validators: Validators.required,
    }),
    document_date: new FormControl(this.data.document.document_date ?? ''),
    paperless_id: new FormControl<number | null>(null, Validators.min(1)),
  });

  save(): void {
    const { document } = this.data;
    const value = this.form.getRawValue();
    const update: DocumentUpdateDTO = {};
    if (value.comment !== document.comment) update.comment = value.comment;
    if (value.document_date && value.document_date !== document.document_date) {
      update.document_date = value.document_date;
    }
    if (value.paperless_id && value.paperless_id !== document.paperless_id) {
      update.paperless_id = value.paperless_id;
    }
    if (Object.keys(update).length === 0) {
      this.dialogRef.close(false);
      return;
    }
    this.busy.set(true);
    this.api.updateDocument(document.order_id, document.id, update).subscribe({
      next: saved => {
        this.data.onSaved?.(saved);
        this.dialogRef.close(true);
      },
      error: err => {
        this.busy.set(false);
        this.snackBar.open(describeHttpError(err, 'Speichern fehlgeschlagen.'), 'Schließen', {
          duration: 6000,
        });
      },
    });
  }
}
