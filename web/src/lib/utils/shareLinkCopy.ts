import { API, parseShareLink } from '@tacocat-gallery/shared';
import { callApi, failureMessage } from './adminApi';
import { shareUrl } from './shareLinks';

/**
 * The link to send a reader who is to see the day album at `albumPath` and nothing else of the gallery. Asking gives
 * the album its share ID if it had none.
 */
export async function fetchShareLink(albumPath: string): Promise<string> {
    const response = await callApi(API.shareAlbum, albumPath);
    if (!response.ok) {
        throw new Error(await failureMessage(response));
    }
    const { shareId } = parseShareLink(await response.json());
    return shareUrl(location, shareId);
}

/**
 * Puts the text `link` settles to on the clipboard. Safari takes a clipboard write only while the click that asked
 * for it is being handled, and by the time a request has answered that click is over. So the click handler calls this
 * with the request still under way, and the clipboard is handed a promise of the text rather than the text.
 */
export async function copyOnceKnown(link: Promise<string>): Promise<void> {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': asPlainText(link) })]);
}

async function asPlainText(text: Promise<string>): Promise<Blob> {
    return new Blob([await text], { type: 'text/plain' });
}
