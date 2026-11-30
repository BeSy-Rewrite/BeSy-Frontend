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
    expect(await service.share(slide, 2025)).toBe('shared');
    const file: File = share.calls.mostRecent().args[0].files[0];
    expect(file.type).toBe('image/png');
    expect(file.name).toBe('besy-rueckblick-2025-orders.png');
    const bitmap = await createImageBitmap(file);
    expect([bitmap.width, bitmap.height]).toEqual([1080, 1350]);
    expect(download).not.toHaveBeenCalled();
  });

  it('downloads the image where files cannot be shared', async () => {
    canShare.and.returnValue(false);
    expect(await service.share(slide, 2025)).toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('downloads the image if sharing fails', async () => {
    share.and.rejectWith(new DOMException('no', 'NotAllowedError'));
    expect(await service.share(slide, 2025)).toBe('downloaded');
  });

  it('does not download anything if the user closes the share sheet', async () => {
    share.and.rejectWith(new DOMException('closed', 'AbortError'));
    expect(await service.share(slide, 2025)).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  it('does not download anything while a share sheet is still open', async () => {
    share.and.rejectWith(new DOMException('open', 'InvalidStateError'));
    expect(await service.share(slide, 2025)).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  it('draws every slide without errors', () => {
    for (const s of slides) expect(() => service.render(s, 2025)).not.toThrow();
  });
});
