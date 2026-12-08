/**
 * The Worker's secrets for every test, in place of api/.dev.vars, so no test needs that file or sees what is in it.
 * Loaded both in workerd and in Node, so only APIs the two share.
 */
export const TEST_SECRETS = {
    SESSION_SECRET: 'test-session-secret',
    R2_ACCESS_KEY_ID: 'test-access-key',
    R2_SECRET_ACCESS_KEY: 'test-secret-key',
};

const ENCODER = new TextEncoder();
const TO_BASE64URL = { alphabet: 'base64url', omitPadding: true } as const;

/**
 * A session cookie signed the way the Worker signs one, built independently of src/auth/session.ts so a change to the
 * cookie format fails a test. By default a session just logged in, which the Worker has no reason to renew.
 */
export async function adminCookie(
    name = 'moses',
    signedAt = Date.now(),
    expiresAt = signedAt + 30 * 86_400_000,
    secret = TEST_SECRETS.SESSION_SECRET,
): Promise<string> {
    const body = ENCODER.encode(JSON.stringify({ name, iat: signedAt, exp: expiresAt })).toBase64(TO_BASE64URL);
    const key = await crypto.subtle.importKey('raw', ENCODER.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
        'sign',
    ]);
    const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, ENCODER.encode(body)));
    return `__Host-admin_session=${body}.${signature.toBase64(TO_BASE64URL)}`;
}
