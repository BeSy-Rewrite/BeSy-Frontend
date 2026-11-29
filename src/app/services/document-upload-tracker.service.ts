import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Subscription } from 'rxjs';
import { DocumentControllerService, DocumentResponseDTO } from '../api-services-v2';
import { documentErrorText } from '../components/documents/document-helpers';
import { LinkableToastMessageComponent } from '../components/linkable-toast-message/linkable-toast-message.component';
import { ToastProcessingIndicatorComponent } from '../components/toast-processing-indicator/toast-processing-indicator.component';
import { ToastResponse } from '../components/toast/toast.component';
import { DocumentEventsService } from './document-events.service';
import { ToastService } from './toast.service';

interface Tracked {
  orderId: number;
  documentId: number;
  fileName: string;
  /** Only results newer than the PROCESSING answer of the PUT count. */
  minVersion: number;
  toast: ToastResponse;
  timer: ReturnType<typeof setTimeout>;
}

const GIVE_UP_MS = 15 * 60 * 1000; // the backend gives up after 10 minutes

/**
 * Follows uploads after the PUT answered 202, and reports the result as a toast,
 * even if the user has left the order page in the meantime.
 */
@Injectable({ providedIn: 'root' })
export class DocumentUploadTrackerService {
  private readonly api = inject(DocumentControllerService);
  private readonly events = inject(DocumentEventsService);
  private readonly toasts = inject(ToastService);

  private readonly pending = new Map<string, Tracked>();
  private readonly streams = new Map<number, Subscription>();

  track(document: DocumentResponseDTO, fileName: string): void {
    if (document.state !== 'PROCESSING') {
      this.report(document, fileName); // e.g. linked immediately because Paperless already had the file
      return;
    }
    const toast = this.toasts.addToast({
      message: ToastProcessingIndicatorComponent,
      isPersistent: true,
      type: 'info',
      inputs: { documentName: fileName, orderId: document.order_id },
    });
    const tracked: Tracked = {
      orderId: document.order_id,
      documentId: document.id,
      fileName,
      minVersion: document.version,
      toast,
      timer: setTimeout(() => this.giveUp(tracked), GIVE_UP_MS),
    };
    this.pending.set(this.key(document.order_id, document.id), tracked);
    this.ensureStream(document.order_id);
  }

  private ensureStream(orderId: number): void {
    if (this.streams.has(orderId)) {
      return;
    }
    this.streams.set(
      orderId,
      this.events.connect(orderId).subscribe({
        next: event => {
          if (event.type === 'ready') {
            this.recheck(orderId); // events between the PUT answer and the stream start would be lost otherwise
          } else if (event.type === 'document') {
            this.settle(event.document);
          } else {
            this.drop(event.document.order_id, event.document.id);
          }
        },
        error: () => this.abandon(orderId),
      })
    );
  }

  private recheck(orderId: number): void {
    for (const t of [...this.pending.values()].filter(p => p.orderId === orderId)) {
      this.api.getDocumentById(t.orderId, t.documentId).subscribe({
        next: doc => this.settle(doc),
        error: (e: unknown) => {
          if (e instanceof HttpErrorResponse && e.status === 404) {
            this.drop(t.orderId, t.documentId);
          }
        },
      });
    }
  }

  private settle(doc: DocumentResponseDTO): void {
    const tracked = this.pending.get(this.key(doc.order_id, doc.id));
    if (!tracked || doc.state === 'PROCESSING' || doc.version <= tracked.minVersion) {
      return;
    }
    this.finish(tracked);
    this.report(doc, tracked.fileName);
  }

  private drop(orderId: number, documentId: number): void {
    const tracked = this.pending.get(this.key(orderId, documentId));
    if (tracked) {
      this.finish(tracked);
    }
  }

  private giveUp(tracked: Tracked): void {
    this.finish(tracked);
    this.notify(
      tracked.orderId,
      'info',
      `Der Status des Dokuments ${tracked.fileName} für Bestellung {LINK} ist noch offen. Bitte prüfen Sie die Dokumentliste der Bestellung.`
    );
  }

  private abandon(orderId: number): void {
    for (const t of [...this.pending.values()].filter(p => p.orderId === orderId)) {
      this.finish(t);
      this.notify(
        orderId,
        'error',
        `Der Verarbeitungsstatus des Dokuments ${t.fileName} für Bestellung {LINK} kann nicht abgerufen werden. Bitte prüfen Sie die Dokumentliste der Bestellung.`
      );
    }
  }

  private finish(tracked: Tracked): void {
    clearTimeout(tracked.timer);
    tracked.toast.cancel(true);
    this.pending.delete(this.key(tracked.orderId, tracked.documentId));
    if (![...this.pending.values()].some(p => p.orderId === tracked.orderId)) {
      this.streams.get(tracked.orderId)?.unsubscribe();
      this.streams.delete(tracked.orderId);
    }
  }

  private report(doc: DocumentResponseDTO, fileName: string): void {
    if (doc.state === 'COMPLETED') {
      this.notify(
        doc.order_id,
        'success',
        `Das Dokument ${fileName} für Bestellung {LINK} wurde erfolgreich verarbeitet.`,
        5000
      );
    } else if (doc.state === 'FAILED') {
      this.notify(
        doc.order_id,
        'error',
        `Fehler beim Verarbeiten des Dokuments ${fileName} für Bestellung {LINK}\n${documentErrorText(doc.error_code)}`
      );
    }
  }

  private notify(
    orderId: number,
    type: 'success' | 'error' | 'info',
    message: string,
    duration?: number
  ): void {
    this.toasts.addToast({
      message: LinkableToastMessageComponent,
      inputs: { message, links: [{ text: String(orderId), url: `/orders/${orderId}` }] },
      type,
      duration,
    });
  }

  private key(orderId: number, documentId: number): string {
    return `${orderId}/${documentId}`;
  }
}
