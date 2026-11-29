import { NgClass } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableDataSource } from '@angular/material/table';
import { DomSanitizer } from '@angular/platform-browser';
import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  filter,
  map,
  mergeMap,
  Observable,
  switchMap,
  tap,
} from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  DocumentControllerService,
  DocumentResponseDTO,
  OrderResponseDTO,
  OrderStatus,
} from '../../../api-services-v2';
import { DOCUMENT_FIELD_NAMES } from '../../../display-name-mappings/document-names';
import { ButtonColor, TableActionButton, TableColumn } from '../../../models/generic-table';
import {
  DocumentEventsService,
  DocumentStreamEvent,
} from '../../../services/document-events.service';
import { OrderSubresourceResolverService } from '../../../services/order-subresource-resolver.service';
import { ConfirmDialogComponent } from '../../confirm-dialog/confirm-dialog.component';
import { GenericTableComponent } from '../../generic-table/generic-table.component';
import { DocumentEditComponent } from '../document-edit/document-edit.component';
import { describeHttpError, documentStatusText, documentStatusTooltip } from '../document-helpers';
import { mergeDocument, removeDocument, replaceList } from '../document-merge';
import { DocumentPreviewComponent } from '../document-preview/document-preview.component';
import { DocumentUploadComponent } from '../document-upload/document-upload.component';

/** What the table shows. The original DTO travels along for the actions. */
type DocumentRow = DocumentResponseDTO & {
  status: string;
  dto: DocumentResponseDTO;
  tooltips: Record<string, string | undefined>;
};

@Component({
  selector: 'app-order-documents',
  imports: [MatButtonModule, MatIconModule, GenericTableComponent, NgClass],
  templateUrl: './order-documents.component.html',
  styleUrl: './order-documents.component.scss',
})
export class OrderDocumentsComponent {
  /** The order for which to display documents. */
  order = input.required<OrderResponseDTO>();
  orderStatus = OrderStatus;

  private readonly api = inject(DocumentControllerService);
  private readonly events = inject(DocumentEventsService);
  private readonly resolver = inject(OrderSubresourceResolverService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly documents = signal<DocumentResponseDTO[]>([]);
  private readonly rows = computed(() => this.documents().map(d => this.toRow(d)));
  dataSource = new MatTableDataSource<DocumentRow>([]);

  columns: TableColumn<DocumentRow>[] = [
    { id: 'id', label: DOCUMENT_FIELD_NAMES.id, isInvisible: true },
    { id: 'comment', label: DOCUMENT_FIELD_NAMES.comment },
    { id: 'document_date', label: DOCUMENT_FIELD_NAMES.document_date },
    { id: 'created_at', label: DOCUMENT_FIELD_NAMES.created_at },
    { id: 'status', label: DOCUMENT_FIELD_NAMES.state },
    {
      id: 'paperless_id',
      label: DOCUMENT_FIELD_NAMES.paperless_id,
      action: row => this.handlePaperlessIdClick(row.dto),
    },
    { id: 'order_id', label: DOCUMENT_FIELD_NAMES.order_id, isInvisible: true },
  ];

  private readonly hasFile = (row: DocumentRow) => !!row.dto.paperless_id;
  private readonly isEditable = () => this.order().status !== OrderStatus.ARCHIVED;
  private readonly isIdle = (row: DocumentRow) =>
    this.isEditable() && row.dto.state !== 'PROCESSING';

  actions: TableActionButton<DocumentRow>[] = [
    {
      id: 'download',
      label: 'Herunterladen',
      buttonType: 'outlined',
      color: ButtonColor.PRIMARY,
      type: 'button',
      showCondition: this.hasFile,
      action: row => this.downloadDocument(row.dto),
    },
    {
      id: 'preview',
      label: 'Vorschau',
      buttonType: 'outlined',
      color: ButtonColor.PRIMARY,
      type: 'button',
      showCondition: this.hasFile,
      action: row => this.openDocumentPreview(row.dto),
    },
    {
      id: 'view',
      label: 'In Paperless anzeigen',
      buttonType: 'filled',
      color: ButtonColor.PRIMARY,
      type: 'button',
      showCondition: this.hasFile,
      action: row =>
        window.open(`${environment.paperlessUrl}/documents/${row.dto.paperless_id}`, '_blank'),
      inMenu: true,
    },
    {
      id: 'upload',
      label: 'Datei hochladen',
      buttonType: 'outlined',
      color: ButtonColor.PRIMARY,
      type: 'button',
      showCondition: row => this.isIdle(row) && !this.hasFile(row),
      action: row => this.openUploadDialog(row.dto),
    },
    {
      id: 'replace',
      label: 'Datei ersetzen',
      buttonType: 'outlined',
      color: ButtonColor.PRIMARY,
      type: 'button',
      showCondition: row => this.isIdle(row) && this.hasFile(row),
      action: row => this.openUploadDialog(row.dto),
      inMenu: true,
    },
    {
      id: 'edit',
      label: 'Bearbeiten',
      buttonType: 'outlined',
      color: ButtonColor.PRIMARY,
      type: 'button',
      showCondition: this.isEditable,
      action: row => this.openEditDialog(row.dto),
      inMenu: true,
    },
    {
      id: 'unlink',
      label: 'Verknüpfung lösen',
      buttonType: 'outlined',
      color: ButtonColor.WARN,
      type: 'button',
      showCondition: row => this.isIdle(row) && this.hasFile(row),
      action: row => this.confirmUnlink(row.dto),
      inMenu: true,
    },
    {
      id: 'delete',
      label: 'Löschen',
      buttonType: 'outlined',
      color: ButtonColor.WARN,
      type: 'button',
      showCondition: this.isEditable,
      action: row => this.confirmDelete(row.dto),
      inMenu: true,
    },
  ];

  constructor() {
    effect(() => {
      this.dataSource.data = this.rows();
    });

    // One stream per order. "ready" (every (re)connect) triggers a full reload, so no change is ever missed.
    toObservable(this.order)
      .pipe(
        map(order => order.id),
        filter((id): id is number => id != null),
        distinctUntilChanged(),
        tap(() => this.documents.set([])),
        switchMap(orderId =>
          this.events.connect(orderId).pipe(
            mergeMap(event =>
              this.handleEvent(orderId, event).pipe(
                catchError(err => {
                  console.error('Loading documents failed', err);
                  this.snackBar.open('Dokumente konnten nicht geladen werden.', 'Schließen', {
                    duration: 4000,
                  });
                  return EMPTY;
                })
              )
            )
          )
        ),
        catchError(() => {
          this.snackBar.open(
            'Die Live-Aktualisierung ist ausgefallen. Bitte laden Sie die Seite neu.',
            'Schließen',
            {
              duration: 6000,
            }
          );
          return EMPTY;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  private handleEvent(orderId: number, event: DocumentStreamEvent): Observable<unknown> {
    switch (event.type) {
      case 'ready':
        return this.api
          .getAllDocuments(orderId)
          .pipe(tap(fresh => this.documents.update(current => replaceList(current, fresh))));
      case 'document':
        this.documents.update(list => mergeDocument(list, event.document));
        return EMPTY;
      case 'deleted':
        this.documents.update(list => removeDocument(list, event.document));
        return EMPTY;
    }
  }

  private toRow(dto: DocumentResponseDTO): DocumentRow {
    return {
      ...dto,
      document_date: this.resolver.formatDate(dto.document_date) ?? '',
      created_at: this.resolver.formatDate(dto.created_at) ?? '',
      status: documentStatusText(dto),
      dto,
      tooltips: {
        status: documentStatusTooltip(dto),
        paperless_id: dto.paperless_id
          ? 'Klicken zum Kopieren der Paperless ID'
          : 'Keine Datei vorhanden. Klicke zum Hochladen.',
      },
    };
  }

  // ------------------------------------------------------------------ actions

  handlePaperlessIdClick(dto: DocumentResponseDTO): void {
    if (dto.paperless_id) {
      navigator.clipboard.writeText(String(dto.paperless_id));
    } else if (this.isEditable() && dto.state !== 'PROCESSING') {
      this.openUploadDialog(dto);
    }
  }

  downloadDocument(dto: DocumentResponseDTO): void {
    this.api.getFile(dto.order_id, dto.id).subscribe({
      next: blob => {
        const link = document.createElement('a');
        const objectUrl = URL.createObjectURL(blob);
        const comment = (dto.comment ?? '')
          .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
          .trim()
          .slice(0, 80);
        link.href = objectUrl;
        link.download = `Dokument-${dto.id}_Bestellung-${dto.order_id}_Paperless-${dto.paperless_id}_${comment}.${blob.type === 'text/plain' ? 'txt' : 'pdf'}`;
        link.click();
        URL.revokeObjectURL(objectUrl);
      },
      error: err =>
        this.snackBar.open(describeHttpError(err, 'Download fehlgeschlagen.'), 'Schließen', {
          duration: 6000,
        }),
    });
  }

  openDocumentPreview(dto: DocumentResponseDTO): void {
    this.api.getPreview(dto.order_id, dto.id).subscribe({
      next: blob => {
        const objectUrl = URL.createObjectURL(blob);
        this.dialog
          .open(DocumentPreviewComponent, {
            data: {
              title: `Vorschau für Dokument ${dto.paperless_id} - Bestellung ${dto.order_id}`,
              comment: dto.comment,
              previewImageURL: this.sanitizer.bypassSecurityTrustUrl(objectUrl),
              onDownload: () => this.downloadDocument(dto),
            },
          })
          .afterClosed()
          .subscribe(() => URL.revokeObjectURL(objectUrl));
      },
      error: err =>
        this.snackBar.open(describeHttpError(err, 'Vorschau nicht verfügbar.'), 'Schließen', {
          duration: 6000,
        }),
    });
  }

  /** Without a document: creates a new one. With a document: uploads or replaces its file. */
  openUploadDialog(document?: DocumentResponseDTO): void {
    this.dialog.open(DocumentUploadComponent, {
      data: {
        order: this.order(),
        document,
        onComplete: (doc: DocumentResponseDTO) => this.merge(doc),
      },
      minWidth: '60%',
    });
  }

  openEditDialog(document: DocumentResponseDTO): void {
    this.dialog.open(DocumentEditComponent, {
      data: { document, onSaved: (doc: DocumentResponseDTO) => this.merge(doc) },
      minWidth: '40%',
    });
  }

  private confirmUnlink(dto: DocumentResponseDTO): void {
    this.confirm(
      {
        title: 'Verknüpfung lösen?',
        message: `Die Datei wird von diesem Dokument getrennt. In Paperless bleibt sie unverändert erhalten.`,
        confirmLabel: 'Lösen',
      },
      () =>
        this.api.unlinkFile(dto.order_id, dto.id).subscribe({
          next: doc => this.merge(doc),
          error: err =>
            this.snackBar.open(describeHttpError(err, 'Fehlgeschlagen.'), 'Schließen', {
              duration: 6000,
            }),
        })
    );
  }

  private confirmDelete(dto: DocumentResponseDTO): void {
    this.confirm(
      {
        title: 'Dokument löschen?',
        message: `„${dto.comment}“ wird aus dieser Bestellung entfernt. Eine verknüpfte Datei bleibt in Paperless erhalten.`,
        confirmLabel: 'Löschen',
        destructive: true,
      },
      () =>
        this.api.deleteDocument(dto.order_id, dto.id).subscribe({
          next: () => this.documents.update(list => removeDocument(list, dto)),
          error: err =>
            this.snackBar.open(describeHttpError(err, 'Löschen fehlgeschlagen.'), 'Schließen', {
              duration: 6000,
            }),
        })
    );
  }

  private confirm(data: object, onConfirm: () => void): void {
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe(confirmed => confirmed && onConfirm());
  }

  private merge(doc: DocumentResponseDTO): void {
    this.documents.update(list => mergeDocument(list, doc));
  }
}
