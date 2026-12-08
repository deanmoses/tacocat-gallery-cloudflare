# Album share links

We want admins to be able to send out links to albums to people who are not the usual "inner circle" readers of Tacocat gallery, such as the guests of a party, that show one album and nothing else of the gallery. Our regular 'inner circle' links must continue working as-is.

## Use Cases

- Felix has met people on his travels around the world with whom he wants to share albums of his travels, but he and we don't want those people seeing the rest of the family's stuff. His trips span many albums, he'll send out multiple links if need be. Felix is an admin of the site, and has himself created most of the albums he is sharing.
- After our annual Halloween party we want to send its album to the 60 guests, most of whom are not regular readers. We don't want them shown decades of our lives.

## What a guest sees

When going to an album via this link, the UI mustn't render links to the parent year album, the prev/next albums, search, or anything else. Regular readers keep getting the normal link in the weekly update.

- **Separate domain**. These albums will be served from `album.tacocat.com`, so that users can't trim the link sent to them and get to `pix.tacocat.com`.
- **Album IDs not paths**. An individual album will be served from an opaque unguessable ID: `album.tacocat.com/<id>`. We don't want a URL whose structure means something, such as `album.tacocat.com/2025/10-31`, where people can try different dates by changing the path.
- `album.tacocat.com/<id>/<photo>` is a photo's normal page, with previous and next between the album's photos, and up back to the album.
- I don't want to build a complete new set of rendering templates for this. These guests see the album's normal page, Tacocat's header and logo included, with its photos.
- Things removed:
    - previous and next between albums
    - the link up to the year
    - search
    - login
    - links in a description that lead into the gallery
    - the arrow keys moving between albums.
- If the album is unpublished, it shows the error page a guest sees for it on `pix.tacocat.com` today. Whether an album is published is already something we think about before sending its link.
- Any other path on `album.tacocat.com`, including the root of the domain and a share URL whose ID no album has, shows some sort of Nothing Here page, no links.

### This is only protection against casual snooping

This will be an infrequently used feature so it's not worth building an elaborate system. It should be simple and lightweight to implement and afford privacy only against casual curiosity, not in-depth security. Towards that, it's okay if someone figures out the `pix.tacocat.com` domain or album paths from reading source HTML or CSS. What matters is that nothing on the visible rendered page, and nothing a guest gets by trimming the URL, gets the user to the rest of the gallery.

The feature will be used a few times a year, so it is only worth having if it doesn't add much complexity to the system.

## What an admin sees

In edit mode a day album has a button that copies its share link. It is always there, published or not.

## The ID

8 characters of Crockford's base32 in lowercase: `0-9` and `a-z` without `i`, `l`, `o` and `u`, so it has no look-alike characters and no mixed case. That is 32⁸, about 1.1 trillion IDs. Even if every album and photo had one someday, about 50,000, a guess would find one about once in 22 million tries, and the chance of any two colliding over the gallery's life is about 1 in 1,000. So there is no retry: a collision fails the unique constraint, the click gets a 500, and a second click works.

The Worker makes it with `crypto.getRandomValues`.

## Invariants

- The system MUST NOT generate different derivative images for the album, but instead rely on the same derivative images as the regular album link
- The system MUST send the same HTTP headers on images, such as `tdm-reservation: 1`
- The system MUST include the same HTML no-index meta tags

## How it's built

### Schema

A nullable `share_id` column on `item` with a `uniqueIndex('item_share_id')` beside `item_version_id`'s, starting in `schema.ts` and generated like any other migration. Declared that way the migration is an added column and a new index, as `item_version_id`'s was, and never a rebuild of `item`. Nothing fills it in: an album gets its ID the first time an admin clicks the button, so most never have one. SQLite cannot add a column with a random default to an existing table, so giving every album an ID up front would have needed a backfill or a trigger. `PUT /api/item` overwrites every column of the row it saves, so `share_id` joins the few it keeps, or saving an album whole would break the links already sent.

The column gets a fixture in `api/test/db/migrations.test.ts`, and both queries below get a case in `api/test/db/rows-read.test.ts`.

### API

- `POST /api/share/<album path>`, admin only, answers the album's ID, creating one if it doesn't exist, in one statement: `UPDATE item SET share_id = coalesce(share_id, ?) WHERE <the album> RETURNING share_id`.
- `GET /api/share/<id>` answers the album's path, and 404 for an ID no album has. It does not care whether the album is published: the app then reads the album by its path as it always does, and that read hides an unpublished album from a guest. A link is often opened seconds after it is made, by a reader with no bookmark, so when the nearest replica finds no album the lookup asks the primary before answering 404.

Both go in `API` in `shared/src/api.ts`. `/api/*` is already in `run_worker_first`.

Answering a path rather than the album costs a guest one round trip on the first load, and in return nothing in how the app loads, caches and refreshes an album changes.

### The app

Two rules carry the whole app. **A `reroute` hook maps a share URL to the album's existing route**, so the pages that render a day album and a photo render a shared one, unchanged. **In isolated mode every gallery link goes through one function that maps a gallery path to its share URL, and answers nothing for a path outside the album.** The album maps to `/<id>`, a photo in it to `/<id>/<photo>`, and anything else, the year, another album, the root, to nothing, so its link is not drawn. Hiding a link and rewriting one are the same call, and no component needs a list of what to leave out.

- **Isolated mode** is set when the first label of `location.hostname` is `album` or `staging-album`, which covers production, staging and `album.localhost`, and is fixed for the life of the page.
- **The `reroute` hook**, `web/src/hooks.ts`, the app's first. SvelteKit asks it which route a URL means, and what it answers changes neither the address bar nor `page.url`. Outside isolated mode it answers nothing and every URL means what it does today. In isolated mode a path of one or two segments whose first has the shape of an ID is looked up with `GET /api/share/<id>` and answered as the album's own path, `/2025/10-31` or `/2025/10-31/<photo>`; every other path, and an ID the lookup answers 404 for, is answered as a path no route matches. The hook keeps each ID's lookup, since SvelteKit caches its answer per URL and each photo is a new URL.
- **No new routes, pages or matchers.** The day album and photo routes run as they do on the gallery, with `page.params` holding the real year, day and photo, so the year's colours, the photo preloads and the album cache need nothing.
- **Every other path is Nothing Here.** A path no route matches gets `+error.svelte`'s "Page not found" from SvelteKit itself: the root, an unknown ID, `/2025/10-31`, `/search`, `/login`, a photo's `/crop`. So does a share photo URL that carries a file extension, which the photo route sends on to a gallery path; no share link has that form. There is no check in the root layout and none per route. A lookup that fails for another reason, the network say, shows the same page, and a refresh asks again.
- **`shareHref(galleryPath)`** is the mapping above, in `web/src/lib/utils/`. Outside isolated mode it answers the path unchanged, so a caller uses it the same way on both hosts, with no branch of its own. In isolated mode the ID is the first segment of `page.url.pathname` and the album is `page.params`' year and day, so there is nothing to look up or store. The mapping itself is a pure function of the path, the ID and the album, which is what the tests call.
- **No parent album.** The day album route also fetches the year, whose children give the previous and next albums. In isolated mode its `+page.ts` leaves that fetch out: a guest's first load makes one request fewer, the year's list of albums never reaches their browser, and the arrow keys have no previous or next album to point at before `shareHref` maps them away.
- **No nav row on the album.** All three of the album page's nav buttons lead out of the album, and a nav button without an href is drawn greyed out, not left out, as previous is on the first photo. Mapped away, they would be a row of three dead buttons, the middle one still naming the year. So in isolated mode `DayAlbumPageLayout` draws no nav row and gives the header the bottom border it otherwise leaves to the row, and so does `BlankAlbumPageLayout`, the loading and error pages' layout, so the row does not come and go as the album loads. How the header sits without the row is Lucie's call.
- **Links** pass their gallery path through `shareHref` in the `pages/` components and routes that draw them: the thumbnails, the previous, next and up buttons on the photo page, the day album route's `preloadCode` of the first photo, and the "Go back home" links in `DayAlbumRouting`, `MediaRouting` and `+error.svelte`. So "Go back home" vanishes, while the photos, their previous and next, and the photo page's up button lead to share URLs. The `site/` components take an href as a prop and still know nothing of where it came from.
- **A missed link fails closed.** A gallery path left unmapped is a path the hook answers as no route, so following it reloads the page into Nothing Here.
- **Search** is not a gallery path: `Header` draws no search in isolated mode, nor the family's names, which covers the loading and error pages too, Nothing Here among them.
- **Login** needs nothing. Its control is drawn only in a browser that has logged in on this host, and nobody can on the share host, where `/login` is Nothing Here. The root layout still asks `/api/auth/status` there and is told guest: skipping it would save one request, at the cost of a branch and a test.
- **The logo** has no link today, so it needs nothing either.
- **Keyboard navigation.** The root layout hands `handleKeyboardNavigation` the page's URL path as the gallery path. In isolated mode it hands it the gallery path built from `page.params` instead, and passes the path it answers through `shareHref`. Nothing in `web/src/lib/utils/keyboard-navigation.ts` changes: left and right on a photo reach its neighbours, up reaches the album, down on the album reaches its first photo, and every other key on the album lands outside it and goes nowhere.
- **Descriptions.** In isolated mode each link in an album's or photo's description that leads into the gallery, root-relative or naming `pix.tacocat.com` or `staging-pix.tacocat.com`, is replaced by its text. Links to other sites stay. The filter has the browser parse the description into a `<template>` and judges each `<a>` by the host its href resolves to against the page, so there is one rule for both forms, no parsing of the HTML string by hand, and no moment when the link is on the page. A link to a photo in the same album is unwrapped like the rest: it is rare, and one rule is less to build and test than two.
- **The button** in the day album's edit mode calls `POST /api/share/<path>` and copies the share link, built from the current host and port, with `pix` swapped for `album` in the hostname, or `album.` put in front of a `localhost` that has no `pix` to swap: `album.tacocat.com` on production, `staging-album.tacocat.com` on staging, and `album.localhost:8787` or `album.localhost:5173` locally. It is the isolated mode rule run the other way, and the e2e journey can follow the link the button copies.
- **Copying** has to work in Safari, on the desktop and the phone, which refuses a clipboard write made after an awaited request: by then the click no longer counts as the user's. So the click handler itself, before anything is awaited, calls `navigator.clipboard.write` with a `ClipboardItem` whose `text/plain` is a promise of the link, and the request settles inside that promise. A toast says the link was copied, or shows the link to copy by hand if the write was refused.

`docs/WebApp.md` gets the hook in its Routes section: what it does on the share host, and that a route's params there are the gallery's while `page.url` is the share URL.

A spike proved the hook before this was written: a throwaway `reroute` with a hard-coded ID and a throwaway Playwright journey on `album.localhost`, against the built app. The album and a photo rendered under their share URLs with the year's colours, on arrival and on an in-app click with no reload; the root, an unknown ID, `/2001`, `/2001/06-15`, `/search`, `/login` and a `/crop` each showed "Page not found" from one document load; and a hook that threw showed the same page, with no reload loop.

### Infra

- `album.tacocat.com` and `staging-album.tacocat.com` as custom domains of the production and staging Workers, beside `pix.tacocat.com` and `staging-pix.tacocat.com` in `api/wrangler.jsonc`, then `npm run types --workspace api`. A custom domain makes its own DNS record, so `infra/` has no record to add, and the note in `docs/Infrastructure.md` that lists the names with no record in the config gains the two.
- The rule that blocks archive crawlers, `archiver_block_hosts` in `infra/main.tf`, names the gallery's hostnames one by one, so the two share hosts are added to it. Without them the Internet Archive could keep a copy of a share page, and a share link is the gallery URL most likely to be posted where a crawler finds it.
- Every header the Worker and `_headers` send applies to the new host unchanged. The session cookie is the host's own, so the share host never has a logged-in admin.
- A share photo URL has the shape of a day album, so `_headers` sends a share photo page two preloads of albums that do not exist. They fail quietly in the background and nothing waits on them. The share album page gets no preload.

### Local development

The browser resolves `album.localhost:8787` to the local Worker, so the share host works locally with nothing configured.

## Tests

- **Worker:** making an ID once and getting the same one back, an ID for an album that has none, the 404 for an unknown ID, and a guest refused the `POST` (the existing admin-endpoint test covers that once it is in `API`).
- **App:** `shareHref` for the album, a photo in it, its year, another album, the root and a path outside isolated mode; the hook answering the album's path for a share URL and a share photo URL, no route for every other shape of path and for an unknown ID, asking once per ID, and nothing at all outside isolated mode; the day album's load leaving out the year in isolated mode; the pages in isolated mode drawing share URLs, leaving out the links that map to nothing and hiding search, and the album page drawing no nav row; the button starting its clipboard write before its request answers, and showing the link when the write is refused; keyboard navigation on a share URL reaching the album's photos and nothing outside it; the description filter keeping outside links and unwrapping the gallery's; the share link built from each of the four hosts.
- **e2e:** a journey on `album.localhost` through the album and a photo, checking nothing leads out, that no request asks for the year album, and that the page carries the year's colours; and the bare root, an unknown ID, a gallery path and `/search` showing Nothing Here.
- **By hand:** nothing here runs Safari, so once staging has the button, copy a link with it in Safari on a Mac and on an iPhone and paste it somewhere.
- **Infra:** nothing local runs the zone's rules, so once staging has the share host, request `staging-album.tacocat.com` with the user agent `archive.org_bot` and check it is blocked.

Tests for the invariants:

- **No new derivative images**: an app test that image URLs built in `isolatedAlbumMode` are the same as on pix.tacocat.com. The same URL means the same stored derivative.
- **Same headers**: an e2e check that a page and an image from album.localhost carry tdm-reservation: 1 and the rest of the set.
- **Noindex meta tags**: the same e2e journey checks for the noindex meta tag on the share page, and that `album.localhost/robots.txt` is the same file `pix.tacocat.com` serves. Locally that is only the repo's file: the zone's settings add Cloudflare's list of AI crawlers to it at the edge and turn those crawlers away. Both settings are zone-wide, so the share host should get them, but only a deployed host shows it, so once staging has the share host, fetch `staging-album.tacocat.com/robots.txt` and check the AI crawler list is there.

## Not in this

- **The image cache's key** takes the request's host, so the share host warms its own copies of images `pix.tacocat.com` has already cached. That costs a read of the derived bucket on a first view, never a new transformation. It is its own small fix, keying on a fixed origin, whenever someone wants it.
- **A preload for the share album page.** `_headers` matches paths by placeholder and cannot tell a share URL from a day album's; host-qualified rules might, but how `! Link` stacks across rules is undocumented, and saving a few hundred milliseconds once a year is not worth finding out.
- **Year albums.** Only day albums get an admin button to get a link.
- **Taking a link back.** There's no 'deactivating' a link. Unpublishing an album _does_ hide it, same as for normal links.
