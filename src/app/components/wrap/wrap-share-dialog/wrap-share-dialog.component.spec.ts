import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthenticationService } from '../../../services/authentication.service';
import { WrapShareService } from '../../../services/wrap-share.service';
import { buildWrapSlides } from '../wrap-slides';
import { wrapFixture } from '../wrap-test-data';
import { WrapShareDialogComponent } from './wrap-share-dialog.component';

describe('WrapShareDialogComponent', () => {
  const slide = buildWrapSlides(wrapFixture()).find(s => s.id === 'orders')!;
  const file = new File(['x'], 'x.png', { type: 'image/png' });
  let service: jasmine.SpyObj<WrapShareService>;
  let fixture: ComponentFixture<WrapShareDialogComponent>;
  let closed: number;

  beforeEach(() => {
    closed = 0;
    service = jasmine.createSpyObj('WrapShareService', [
      'createImage',
      'canCopy',
      'canShare',
      'copy',
      'save',
      'share',
    ]);
    service.createImage.and.resolveTo(file);
    service.canCopy.and.returnValue(true);
    service.canShare.and.returnValue(true);
    service.copy.and.resolveTo(true);
    service.share.and.resolveTo(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: WrapShareService, useValue: service },
        { provide: AuthenticationService, useValue: { getUsername: () => 'Dana Demo' } },
      ],
    });
  });

  async function open(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(WrapShareDialogComponent);
    fixture.componentRef.setInput('slide', slide);
    fixture.componentRef.setInput('year', 2025);
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.detectChanges();
    await settle();
    return fixture.nativeElement;
  }

  async function settle(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  }

  const button = (text: string) =>
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find(b =>
      b.textContent!.includes(text)
    );
  const status = () => fixture.nativeElement.querySelector('[role="status"]').textContent.trim();

  it('shows a preview of the image in the name of the user', async () => {
    const element = await open();
    expect(service.createImage).toHaveBeenCalledOnceWith(slide, 2025, 'Dana Demo');
    expect(element.querySelector('img')!.src).toMatch(/^blob:/);
    expect(element.querySelector('img')!.alt).toContain(slide.title);
  });

  it('offers to copy, save and share', async () => {
    await open();
    expect(button('Bild kopieren')).toBeDefined();
    expect(button('Speichern')).toBeDefined();
    expect(button('Teilen')).toBeDefined();
  });

  it('copies the image and says so', async () => {
    await open();
    button('Bild kopieren')!.click();
    await settle();
    expect(service.copy).toHaveBeenCalledWith(file);
    expect(status()).toContain('Kopiert');
  });

  it('suggests saving if copying is not allowed', async () => {
    service.copy.and.resolveTo(false);
    await open();
    button('Bild kopieren')!.click();
    await settle();
    expect(status()).toContain('Speichern');
  });

  it('saves the image and says so', async () => {
    await open();
    button('Speichern')!.click();
    await settle();
    expect(service.save).toHaveBeenCalledWith(file);
    expect(status()).toContain('Gespeichert');
  });

  it('hands the image to the share sheet', async () => {
    await open();
    button('Teilen')!.click();
    await settle();
    expect(service.share).toHaveBeenCalledWith(file, 2025);
    expect(status()).toBe('');
  });

  it('reports that sharing failed', async () => {
    service.share.and.resolveTo(false);
    await open();
    button('Teilen')!.click();
    await settle();
    expect(status()).toContain('nicht möglich');
  });

  it('hides what the browser cannot do, but can always save', async () => {
    service.canCopy.and.returnValue(false);
    service.canShare.and.returnValue(false);
    await open();
    expect(button('Bild kopieren')).toBeUndefined();
    expect(button('Teilen')).toBeUndefined();
    expect(button('Speichern')).toBeDefined();
  });

  it('reports if the image cannot be created', async () => {
    service.createImage.and.rejectWith(new Error('canvas'));
    await open();
    expect(status()).toContain('konnte nicht erstellt werden');
    expect(button('Speichern')).toBeUndefined();
  });

  it('closes with escape, with the button and with a click beside it', async () => {
    const element = await open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(1);
    element.querySelector<HTMLElement>('button[aria-label="Schließen"]')!.click();
    expect(closed).toBe(2);
    element.querySelector<HTMLElement>('.backdrop')!.click();
    expect(closed).toBe(3);
  });

  it('stays open for clicks inside', async () => {
    const element = await open();
    element.querySelector<HTMLElement>('img')!.click();
    element.querySelector<HTMLElement>('.panel')!.click();
    expect(closed).toBe(0);
  });

  it('covers the presentation', async () => {
    const element = await open();
    const { zIndex, position } = getComputedStyle(element.querySelector('.backdrop')!);
    expect(position).toBe('fixed');
    expect(Number(zIndex)).toBeGreaterThan(10100);
  });

  it('releases the preview when it is closed', async () => {
    const revoke = spyOn(URL, 'revokeObjectURL').and.callThrough();
    const url = (await open()).querySelector('img')!.src;
    fixture.destroy();
    expect(revoke).toHaveBeenCalledWith(url);
  });

  it('releases the preview even if it is closed before it was ready', async () => {
    let finish!: (file: File) => void;
    service.createImage.and.returnValue(new Promise(resolve => (finish = resolve)));
    const create = spyOn(URL, 'createObjectURL').and.callThrough();
    await open();
    fixture.destroy();
    finish(file);
    await new Promise(resolve => setTimeout(resolve));
    expect(create).not.toHaveBeenCalled();
  });
});
