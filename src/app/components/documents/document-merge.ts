import { DocumentResponseDTO } from '../../api-services-v2';

type Doc = DocumentResponseDTO;
const byId = (a: Doc, b: Doc) => a.id - b.id;

/** Applies a pushed document; ignores it if the list already has the same or a newer version. */
export function mergeDocument(list: Doc[], incoming: Doc): Doc[] {
  const current = list.find(d => d.id === incoming.id);
  if (!current) {
    return [...list, incoming].sort(byId);
  }
  return current.version >= incoming.version
    ? list
    : list.map(d => (d.id === incoming.id ? incoming : d));
}

export function removeDocument(list: Doc[], removed: Doc): Doc[] {
  return list.filter(d => d.id !== removed.id);
}

/** Adopts a freshly loaded list, but keeps entries that are already newer (events can overtake the GET). */
export function replaceList(current: Doc[], fresh: Doc[]): Doc[] {
  const known = new Map(current.map(d => [d.id, d]));
  return fresh
    .map(f => (known.get(f.id) && known.get(f.id)!.version > f.version ? known.get(f.id)! : f))
    .sort(byId);
}
