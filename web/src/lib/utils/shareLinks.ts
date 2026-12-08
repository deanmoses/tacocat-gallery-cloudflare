import { page } from '$app/state';
import { albumPath, parentPathOf, parsePath, pathOfUrl } from '@tacocat-gallery/shared';

// A share host shows one day album, at `/<share ID>`, and its photos, at `/<share ID>/<photo>`, to a reader who is
// shown nothing else of the gallery. The pages are the gallery's own, so every link they draw is mapped here to its
// share URL, or to nothing when it leads out of the album.

const SHARE_HOST_LABELS = new Set(['album', 'staging-album']);
const GALLERY_HOSTS = new Set(['pix.tacocat.com', 'staging-pix.tacocat.com']);

/** Whether `hostname` is a share host: `album.tacocat.com`, `staging-album.tacocat.com` or `album.localhost`. */
export function isShareHost(hostname: string): boolean {
    const [label = ''] = hostname.split('.', 1);
    return SHARE_HOST_LABELS.has(label);
}

/** Which kind of host the page is on, which holds for as long as the page lives. Node has no page and so no host. */
export const shareHost = { isolated: typeof location !== 'undefined' && isShareHost(location.hostname) };

/** The share URL of `galleryPath` for a reader of the album at `sharedPath` under `shareId`, if it is in that album. */
export function sharePathOf(galleryPath: string, shareId: string, sharedPath: string): string | undefined {
    const path = pathOfUrl(galleryPath);
    if (path === sharedPath) {
        return `/${shareId}`;
    }
    const parsed = parsePath(path);
    return parsed?.kind === 'media' && parentPathOf(path) === sharedPath ? `/${shareId}/${parsed.name}` : undefined;
}

/** The album the page's route shows, or nothing on a page that shows none, such as an error. */
function routedAlbumPath(): string | undefined {
    const { year, day } = page.params;
    return year === undefined || day === undefined ? undefined : albumPath(albumPath('/', year), day);
}

/**
 * Where a link to `galleryPath` leads on this host: the path itself on the gallery, and on a share host its share URL,
 * or nothing for a path outside the shared album, whose link is then not drawn.
 */
export function shareHref(galleryPath: string | undefined): string | undefined {
    if (galleryPath === undefined || !shareHost.isolated) {
        return galleryPath;
    }
    // The route's params are the gallery's while the URL stays the share URL, so the two together say which album is
    // shared under which ID.
    const sharedPath = routedAlbumPath();
    const [, shareId = ''] = page.url.pathname.split('/', 2);
    return sharedPath === undefined ? undefined : sharePathOf(galleryPath, shareId, sharedPath);
}

/** The gallery path of the page being shown, whatever its URL, or nothing on a share host's page that shows no album. */
export function currentGalleryPath(): string | undefined {
    if (!shareHost.isolated) {
        return page.url.pathname;
    }
    const sharedPath = routedAlbumPath();
    const { media } = page.params;
    return sharedPath === undefined || media === undefined ? sharedPath : `${sharedPath}${media}`;
}

/** `html` with each link that leads into the gallery replaced by its text; a link to any other site stays. */
export function withoutGalleryLinks(html: string, pageUrl: string): string {
    const template = document.createElement('template');
    template.innerHTML = html;
    for (const link of template.content.querySelectorAll('a[href]')) {
        if (leadsIntoGallery(link.getAttribute('href') ?? '', pageUrl)) {
            link.replaceWith(...link.childNodes);
        }
    }
    return template.innerHTML;
}

/** Whether `href`, as a link on the page at `pageUrl`, names that page's own site or the gallery's. */
function leadsIntoGallery(href: string, pageUrl: string): boolean {
    try {
        const url = new URL(href, pageUrl);
        return url.origin === new URL(pageUrl).origin || GALLERY_HOSTS.has(url.hostname);
    } catch {
        // Not a URL at all, so it leads nowhere
        return false;
    }
}

/** A description as this host shows it: on a share host, without its links into the gallery. */
export function descriptionHtml(html: string): string {
    return shareHost.isolated ? withoutGalleryLinks(html, location.href) : html;
}

/**
 * The link that shows the album with `shareId` on the share host beside the gallery at `site`: `pix` in the first
 * label of the host becomes `album`, and a host with no `pix`, `localhost`, gets `album.` in front, the port kept.
 */
export function shareUrl(site: Pick<URL, 'protocol' | 'hostname' | 'port'>, shareId: string): string {
    const [label = '', ...rest] = site.hostname.split('.');
    const shareLabel = label.endsWith('pix') ? `${label.slice(0, -'pix'.length)}album` : `album.${label}`;
    const port = site.port === '' ? '' : `:${site.port}`;
    return `${site.protocol}//${[shareLabel, ...rest].join('.')}${port}/${shareId}`;
}
