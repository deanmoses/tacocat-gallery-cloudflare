import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { playwright } from '@vitest/browser-playwright';
import path from 'node:path';
import browserslistToEsbuild from 'browserslist-to-esbuild';
import { ESLint } from 'eslint';
import esx from 'eslint-plugin-es-x';
import type { Plugin, ProxyOptions, UserConfig } from 'vite';
import { defaultExclude, defineConfig } from 'vitest/config';
import { BROWSER_FLOOR_RULES_UNTYPED } from '../browser-floor.ts';
import { buildVersion } from './build-version.ts';
import { guestBundle } from './guest-bundle.ts';
import { REPO, compilerOptions } from './svelte-options.ts';

// The Worker, which `npm run dev --workspace api` serves with the app's build. `vite dev` serves the app itself, with
// hot reloading, and passes the Worker's own routes through to it: the list is `run_worker_first` in
// api/wrangler.jsonc. Each key is a path prefix, so the trailing slash keeps `/i/` from also taking the app's
// `/invite/` and `/images/`.
const WORKER = 'http://localhost:8787';
const workerProxy: Record<string, ProxyOptions> = Object.fromEntries(
    ['/api/', '/raw/', '/v/', '/i/', '/debug/', '/upload/'].map((route) => [
        route,
        // wrangler dev rewrites an Origin that matches the request's Host to its own, which would hide the browser's
        // origin from the passkey check, so the request arrives with the Worker's Host instead.
        { target: WORKER, changeOrigin: true },
    ]),
);

/**
 * Under test nothing is passed to the Worker, since a test's media would then load from whatever runs on its port, or
 * log a connection error when nothing does. A URL nothing else serves, such as the media a rendered <img> or <video>
 * asks for, gets a 404 instead: SvelteKit's dev fallback would otherwise render it on the server, loading its SSR
 * runtime as Vitest shuts down and printing "transport was disconnected". The proxy would take those requests before
 * the 404 saw them, so one plugin decides both. Listed before sveltekit() so the 404 runs ahead of that fallback.
 */
function workerRoutes(): Plugin {
    return {
        name: 'worker-routes',
        config: (_config, { mode }): UserConfig =>
            mode === 'test' ? {} : { server: { proxy: workerProxy }, preview: { proxy: workerProxy } },
        configureServer: (server) =>
            server.config.mode === 'test'
                ? (): void => {
                      server.middlewares.use((_request, response) => {
                          response.statusCode = 404;
                          response.end();
                      });
                  }
                : undefined,
    };
}

/**
 * Rolldown lowers the syntax the build target lacks, except a regular expression it cannot rewrite, which it leaves as
 * a `RegExp(source, flags)` call: the browser then throws where it would have refused to parse, and at module level
 * that is before the app starts. A dependency, meanwhile, is bundled as written.
 */
function browserFloor(): Plugin {
    return {
        name: 'browser-floor',
        apply: 'build',
        // The server build's chunks run in Node, where Kit's runtime is free to use what a browser lacks.
        applyToEnvironment: (environment) => environment.config.consumer === 'client',
        async generateBundle(_options, bundle): Promise<void> {
            for (const [fileName, output] of Object.entries(bundle)) {
                if (output.type !== 'chunk') {
                    continue;
                }
                const findings = await browserFloorFindings(output.code, fileName);
                if (findings.length > 0) {
                    throw new Error(
                        `${fileName} uses what the browsers in .browserslistrc lack:\n  ${findings.join('\n  ')}`,
                    );
                }
            }
        },
    };
}

let floorLint: ESLint | undefined;

export async function browserFloorFindings(code: string, fileName: string): Promise<string[]> {
    floorLint ??= new ESLint({
        cwd: import.meta.dirname,
        overrideConfigFile: true,
        overrideConfig: [
            {
                files: ['**/*.js'],
                plugins: { 'es-x': esx },
                settings: { 'es-x': { aggressive: true } },
                languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
                rules: BROWSER_FLOOR_RULES_UNTYPED,
            },
        ],
    });
    const results = await floorLint.lintText(code, { filePath: path.join(import.meta.dirname, 'build', fileName) });
    return results.flatMap((result) =>
        result.messages.map((message) => `${message.ruleId ?? 'parse'}: ${message.message}`),
    );
}

export default defineConfig({
    plugins: [
        workerRoutes(),
        sveltekit({
            compilerOptions,
            adapter: adapter({ fallback: 'index.html' }),
            // No timer: SvelteKit already asks for the build's version whenever a tab regains focus or becomes visible,
            // so its hourly default would only add requests from tabs left open in the background.
            version: { name: buildVersion(REPO), pollInterval: 0 },
        }),
        browserFloor(),
        guestBundle(),
    ],
    // The browsers in .browserslistrc: Rolldown lowers the syntax they lack and Lightning CSS the CSS, media query
    // ranges included.
    build: { target: browserslistToEsbuild() },
    test: {
        // Undoes vi.spyOn() after each test, so no test needs an afterEach hook for it.
        restoreMocks: true,
        // Undoes vi.stubGlobal() after each test in the same way.
        unstubGlobals: true,
        // Files and the tests in them run in a random order, so a test that passes only because of what ran before it
        // fails. Each run prints its seed; rerun a failure in the same order with --sequence.seed=<seed>.
        sequence: { shuffle: true },
        // A test that asserts nothing fails.
        expect: { requireAssertions: true },
        // Which runtime a test gets is decided by its name: `.svelte.test.ts` compiles runes in the test itself and
        // needs the client build, where $effect runs. Everything else stays in Node, which starts far faster.
        projects: [
            {
                extends: true,
                test: {
                    name: 'node',
                    include: ['src/**/*.test.ts'],
                    // Setting exclude replaces Vitest's default rather than adding to it.
                    exclude: [...defaultExclude, 'src/**/*.svelte.test.ts'],
                    // An IndexedDB, which Node has none of, so idb-keyval itself runs and a test covers what a version
                    // bump would change, and the structured-clone rules that decide what the cache can hold.
                    setupFiles: ['fake-indexeddb/auto', 'src/lib/test-support/setup.ts'],
                },
            },
            {
                extends: true,
                test: {
                    name: 'browser',
                    include: ['src/**/*.svelte.test.ts'],
                    // The site's stylesheet, so toBeVisible() means what it says.
                    setupFiles: ['src/lib/test-support/globalStyles.ts', 'src/lib/test-support/setup.ts'],
                    // expect.element retries until the test's own deadline, which in browser mode defaults to 15s, so
                    // a wrong assertion would sit for 15s before failing. Nothing here loads from anywhere slower
                    // than memory.
                    testTimeout: 3000,
                    browser: {
                        enabled: true,
                        headless: true,
                        provider: playwright(),
                        instances: [{ browser: 'chromium' }],
                        // The default is a phone's width, at which the site hides headers and navigation. A test
                        // about what a phone shows sets its own viewport and says so.
                        viewport: { width: 1280, height: 800 },
                    },
                },
            },
        ],
        // For finding what no test reaches, not a gate, so no thresholds. Istanbul rather than V8 to match api/, whose
        // tests run in workerd, where V8 coverage is not supported.
        coverage: {
            provider: 'istanbul',
            // Globbed from the source tree, so a file no test imports shows at 0% instead of not at all.
            include: ['src/**/*.{ts,svelte}'],
            exclude: ['src/**/*.test.ts', 'src/lib/test-support/**', 'src/**/*.d.ts'],
            // Set explicitly because Vitest changes its defaults when it detects an AI agent running it. skipFull lists
            // only the files with something uncovered.
            reporter: [['text', { skipFull: true }], 'text-summary', 'html'],
        },
    },
    // `vite dev` finds a dependency that is only imported dynamically when the page first imports it, then bundles it
    // under a new version hash, and the import the page already asked for fails. Bundled at startup instead.
    optimizeDeps: { include: ['@simplewebauthn/browser'] },
});
