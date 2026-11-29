import { DocumentResponseDTO } from '../../api-services-v2';
import { mergeDocument, removeDocument, replaceList } from './document-merge';

const doc = (id: number, version: number, comment = 'c'): DocumentResponseDTO => ({
  order_id: 1,
  id,
  comment,
  created_at: '2026-01-01T00:00:00Z',
  state: 'NONE',
  version,
});

describe('document merge', () => {
  it('adds unknown documents sorted by id', () => {
    expect(mergeDocument([doc(2, 0)], doc(1, 0)).map(d => d.id)).toEqual([1, 2]);
  });
  it('ignores events that are not newer', () => {
    const list = [doc(1, 5, 'neu')];
    expect(mergeDocument(list, doc(1, 5, 'alt'))).toBe(list);
    expect(mergeDocument(list, doc(1, 4, 'alt'))).toBe(list);
  });
  it('replaces with a newer version', () => {
    expect(mergeDocument([doc(1, 1)], doc(1, 2, 'neu'))[0].comment).toBe('neu');
  });
  it('removes a document', () => {
    expect(removeDocument([doc(1, 0), doc(2, 0)], doc(1, 9)).map(d => d.id)).toEqual([2]);
  });
  it('replaceList keeps newer entries and drops unknown ones', () => {
    const result = replaceList([doc(1, 7, 'neuer'), doc(3, 1)], [doc(1, 6), doc(2, 0)]);
    expect(result.map(d => d.id)).toEqual([1, 2]);
    expect(result[0].comment).toBe('neuer');
  });
});
