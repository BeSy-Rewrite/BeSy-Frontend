import { WrapShareService } from '../../services/wrap-share.service';
import { WrapSlide } from './wrap-slides';

/** Shares a slide and returns what to tell the user, if the share sheet did not already do so. */
export async function shareWrapSlide(
  service: WrapShareService,
  slide: WrapSlide,
  year: number
): Promise<string | undefined> {
  try {
    const result = await service.share(slide, year);
    return result === 'downloaded' ? 'Das Bild wurde heruntergeladen.' : undefined;
  } catch {
    return 'Das Bild konnte nicht erstellt werden.';
  }
}
