import { goto } from '$app/navigation';
import { page } from '$app/state';

/** Opens the login page, which comes back to this page, query string and all, once logged in. */
export function goToLogin(): void {
    void goto(`/login?returnPath=${encodeURIComponent(page.url.pathname + page.url.search)}`);
}
