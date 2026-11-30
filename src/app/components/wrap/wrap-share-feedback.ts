import { WrapShareService } from '../../services/wrap-share.service';
import { WrapSlide } from './wrap-slides';

/** Shares a slide and returns what to tell the user, if the share sheet did not already do so. */
export async function shareWrapSlide(
  service: WrapShareService,
  slide: WrapSlide,
  year: number,
  sharedBy: string | undefined
): Promise<string | undefined> {
  try {
    const result = await service.share(slide, year, sharedBy);
    return result === 'downloaded' ? 'Das Bild wurde heruntergeladen.' : undefined;
  } catch {
    return 'Das Bild konnte nicht erstellt werden.';
  }
}
