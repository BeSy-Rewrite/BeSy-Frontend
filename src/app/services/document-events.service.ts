import { inject, Injectable, NgZone } from '@angular/core';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import { OAuthService } from 'angular-oauth2-oidc';
import { defer, finalize, merge, Observable, of, share, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { DocumentResponseDTO } from '../api-services-v2';

export type DocumentStreamEvent =
  | { type: 'ready' }
  | { type: 'document'; document: DocumentResponseDTO }
  | { type: 'deleted'; document: DocumentResponseDTO };

class RetriableStreamError extends Error {}
class FatalStreamError extends Error {}

const RETRY_MS = 5000;

/**
 * Live updates of one order's documents. Hand-written because the generated client
 * cannot model SSE. The browser's EventSource cannot send an Authorization header,
 * and the HttpClient interceptor does not apply to fetch, so the token is added here.
 */
@Injectable({ providedIn: 'root' })
export class DocumentEventsService {
  private readonly oauth = inject(OAuthService);
  private readonly zone = inject(NgZone);

  private readonly shared = new Map<
    number,
    { stream: Observable<DocumentStreamEvent>; ready: boolean }
  >();

  /**
   * One connection per order, shared by all subscribers. A subscriber that joins an already
   * open stream immediately gets a "ready", so it reloads its data like after a reconnect.
   */
  connect(orderId: number): Observable<DocumentStreamEvent> {
    return defer(() => {
      let entry = this.shared.get(orderId);
      if (!entry) {
        const created: { stream: Observable<DocumentStreamEvent>; ready: boolean } = {
          stream: undefined as unknown as Observable<DocumentStreamEvent>,
          ready: false,
        };
        created.stream = this.open(orderId).pipe(
          tap(event => {
            if (event.type === 'ready') created.ready = true;
          }),
          finalize(() => this.shared.delete(orderId)),
          share()
        );
        this.shared.set(orderId, created);
        entry = created;
      }
      const current = entry;
      return current.ready
        ? merge(of<DocumentStreamEvent>({ type: 'ready' }), current.stream)
        : current.stream;
    });
  }

  /**
   * Emits `ready` on every (re)connect. Consumers must reload the list then, because events
   * during an outage are not replayed. Unsubscribing closes the connection.
   * The tab being hidden closes it as well and reconnects on return (fetch-event-source default).
   */
  private open(orderId: number): Observable<DocumentStreamEvent> {
    return new Observable<DocumentStreamEvent>(subscriber => {
      const abort = new AbortController();
      const emit = (event: DocumentStreamEvent) => this.zone.run(() => subscriber.next(event));

      const url = `${environment.apiUrl}/api/v2/orders/${orderId}/documents/events`;

      fetchEventSource(url, {
        signal: abort.signal,
        // JSON is listed so that error answers (404) are not rejected by content negotiation
        headers: { Accept: 'text/event-stream, application/json;q=0.5' },
        // read the token on every (re)connect: it may have been refreshed in the meantime
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            headers: { ...init?.headers, Authorization: `Bearer ${this.oauth.getAccessToken()}` },
          }),
        onopen: async response => {
          if (
            response.ok &&
            response.headers.get('content-type')?.startsWith('text/event-stream')
          ) {
            return;
          }
          if (response.status === 401 || response.status === 429 || response.status >= 500) {
            throw new RetriableStreamError(`HTTP ${response.status}`);
          }
          throw new FatalStreamError(`HTTP ${response.status}`); // 403/404: retrying does not help
        },
        onmessage: message => {
          switch (message.event) {
            case 'ready':
              return emit({ type: 'ready' });
            case 'document':
              return emit({ type: 'document', document: JSON.parse(message.data) });
            case 'document-deleted':
              return emit({ type: 'deleted', document: JSON.parse(message.data) });
          }
        },
        // by default the library does NOT retry after a clean close; throwing makes it retry
        onclose: () => {
          throw new RetriableStreamError('closed by server');
        },
        onerror: error => {
          if (error instanceof FatalStreamError) {
            throw error;
          }
          return RETRY_MS;
        },
      }).catch(error => this.zone.run(() => subscriber.error(error)));

      return () => abort.abort();
    });
  }
}
