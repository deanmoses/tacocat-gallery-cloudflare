const TO_BASE64URL = { alphabet: 'base64url', omitPadding: true } as const;

/**
 * A session cookie signed as the Worker signs one, for a script to call the admin routes as `name`, who has to be one
 * of the users the migrations seed when the call records who asked. Good for an hour.
 */
export async function adminCookie(secret: string, name: string): Promise<string> {
    if (secret === '') {
        throw new Error('SESSION_SECRET is not set in api/.dev.vars');
    }
    const encoder = new TextEncoder();
    const now = Date.now();
    const body = encoder.encode(JSON.stringify({ name, iat: now, exp: now + 3_600_000 })).toBase64(TO_BASE64URL);
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
        'sign',
    ]);
    const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(body)));
    return `__Host-admin_session=${body}.${signature.toBase64(TO_BASE64URL)}`;
}
