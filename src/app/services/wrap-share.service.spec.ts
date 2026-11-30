import { TestBed } from '@angular/core/testing';
import { buildWrapSlides } from '../components/wrap/wrap-slides';
import { wrapFixture } from '../components/wrap/wrap-test-data';
import { WrapShareService } from './wrap-share.service';

describe('WrapShareService', () => {
  const slides = buildWrapSlides(wrapFixture());
  const slide = slides.find(s => s.id === 'orders')!;
  let service: WrapShareService;
  let share: jasmine.Spy;
  let canShare: jasmine.Spy;
  let download: jasmine.Spy;

  beforeEach(() => {
    service = TestBed.inject(WrapShareService);
    share = jasmine.createSpy('share').and.resolveTo();
    canShare = jasmine.createSpy('canShare').and.returnValue(true);
    spyOnProperty(globalThis, 'navigator').and.returnValue({ share, canShare } as any);
    download = spyOn(HTMLAnchorElement.prototype, 'click');
  });

  it('hands a png of the slide to the share sheet', async () => {
    expect(await service.share(slide, 2025, 'Dana Demo')).toBe('shared');
    const file: File = share.calls.mostRecent().args[0].files[0];
    expect(file.type).toBe('image/png');
    expect(file.name).toBe('besy-rueckblick-2025-orders.png');
    const bitmap = await createImageBitmap(file);
    expect([bitmap.width, bitmap.height]).toEqual([1080, 1350]);
    expect(download).not.toHaveBeenCalled();
  });

  it('downloads the image where files cannot be shared', async () => {
    canShare.and.returnValue(false);
    expect(await service.share(slide, 2025, 'Dana Demo')).toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('downloads the image if sharing fails', async () => {
    share.and.rejectWith(new DOMException('no', 'NotAllowedError'));
    expect(await service.share(slide, 2025, 'Dana Demo')).toBe('downloaded');
  });

  it('does not download anything if the user closes the share sheet', async () => {
    share.and.rejectWith(new DOMException('closed', 'AbortError'));
    expect(await service.share(slide, 2025, 'Dana Demo')).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  it('does not download anything while a share sheet is still open', async () => {
    share.and.rejectWith(new DOMException('open', 'InvalidStateError'));
    expect(await service.share(slide, 2025, 'Dana Demo')).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  function drawnTexts(id: string, sharedBy: string | undefined): string[] {
    const fillText = spyOn(CanvasRenderingContext2D.prototype, 'fillText').and.callThrough();
    service.render(slides.find(s => s.id === id)!, 2025, sharedBy);
    return fillText.calls.allArgs().map(args => args[0]);
  }

  it('names the person who shares the image', () => {
    expect(drawnTexts('orders', 'Dana Demo')).toContain('Geteilt von Dana Demo');
  });

  it('leaves the sender out if the name is unknown', () => {
    expect(drawnTexts('orders', undefined).join()).not.toContain('Geteilt von');
  });

  it('draws the whole ranking', () => {
    const texts = drawnTexts('rank-orders', 'Dana Demo');
    for (const name of ['Kollege 1', 'Kollege 2', 'Dana Demo', 'Kollege 4', 'Kollege 5']) {
      expect(texts).toContain(name);
    }
  });

  it('speaks about the sender instead of addressing the recipient', () => {
    const texts = drawnTexts('rank-orders', 'Dana Demo').join(' ');
    expect(texts).toContain('Dana Demo ist auf Platz 3 von 5.');
    expect(texts).not.toContain('Du bist');
  });

  it('does not cut off long names in the first three places', () => {
    const name = 'Sophia-Charlotte Vonundzu-Langname';
    const ranking = [{ place: 1, name, value: '1', me: false }];
    const fillText = spyOn(CanvasRenderingContext2D.prototype, 'fillText').and.callThrough();
    service.render({ ...slides.find(s => s.id === 'rank-orders')!, ranking }, 2025, 'x');
    expect(fillText.calls.allArgs().map(args => args[0])).toContain(name);
  });

  it('says how many entries did not fit', () => {
    const rest = Array.from({ length: 80 }, (_, i) => ({
      place: i + 1,
      name: `Person ${i + 1}`,
      value: '1',
      me: false,
    }));
    const fillText = spyOn(CanvasRenderingContext2D.prototype, 'fillText').and.callThrough();
    service.render({ ...slides.find(s => s.id === 'rank-orders')!, ranking: rest }, 2025, 'x');
    const texts = fillText.calls.allArgs().map(args => args[0]);
    const drawn = texts.filter(t => /^Person \d+$/.test(t)).length;
    expect(texts).toContain(`und ${80 - drawn} weitere`);
  });

  it('draws every slide without errors', () => {
    for (const s of slides) expect(() => service.render(s, 2025, 'Dana Demo')).not.toThrow();
  });
});
