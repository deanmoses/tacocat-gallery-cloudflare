#!/usr/bin/env bash
# Prepare a Claude Code session. On a developer's machine that is scripts/worktree-setup.sh, for a session that starts
# in a new worktree. On the web it is the rest of this file: select the Node version .nvmrc pins, install dependencies,
# then the lint's system tools, which the cloud image lacks and a developer's machine has.
#
# The Node version is the point. package.json sets engines.node to >=26.13.0 <27 and .npmrc makes that strict, so on
# the older Node the cloud image ships `npm install` refuses to run at all. Forcing it through would do quiet damage:
# the npm bundled with Node 22 rewrites package-lock.json, stripping the `libc` fields that newer npm records for
# optional platform-specific packages (sharp has one per platform, through miniflare), so an unrelated change arrives
# with a few dozen lines of lockfile churn.
#
# Registered as a SessionStart hook in .claude/settings.json. The timeout there has to stay comfortably above the worst
# cold-start total (a cold image downloads a Node tarball before npm even starts), so bump both together if the
# `done total=` line below creeps toward it.
#
# Each stage prints `[session-start] <step> elapsed=Ns`, and an ERR trap names the step on the way out, so a hang or a
# nonzero exit is visible in the session banner instead of silent. The lint tools are an extra: that step fails soft,
# with a line saying what lint will skip, because a session without shfmt is still a session.

set -eEuo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}"

script_start=$SECONDS
current_step="startup"
step_t0=$SECONDS
on_err() {
    echo "[session-start] FAILED step=${current_step} elapsed=$((SECONDS - script_start))s exit=$?"
}
trap on_err ERR

step_start() {
    current_step="$1"
    step_t0=$SECONDS
}

step_done() {
    echo "[session-start] ${current_step} elapsed=$((SECONDS - step_t0))s"
}

# A developer on their own machine manages their own Node; the rest of this is only for the cloud image, whose default
# is the one that cannot run the project. What a session there may lack is a worktree's install, since the desktop app
# starts each session in a new worktree: some seconds the first time, and nothing after.
#
# The worktree is where the session works, which Claude Code passes on stdin: for a session in a worktree it runs this
# file from the main checkout, and CLAUDE_PROJECT_DIR names that. A worktree with no install is set up however the
# session began. One whose install is older than the lockfile is installed again only as a session starts, since that
# replaces node_modules, which a session resumed or compacted may have a test or a server running from.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
    if [ -t 0 ]; then
        echo "Not started by Claude Code, which says on stdin where the session works: nothing to set up."
        exit 0
    fi
    step_start "worktree-setup"
    session=$(cat)
    # The source, then the folder, a line each. Without them nothing is set up, and a session that says nothing of it
    # goes on to test against the main checkout's packages.
    if ! fields=$(node -e '
        const { source, cwd } = JSON.parse(process.argv[1]);
        if (typeof source !== "string" || typeof cwd !== "string") process.exit(1);
        console.log(source + "\n" + cwd);' "$session" 2>/dev/null); then
        echo "[session-start] cannot read where the session works, for want of node or of Claude Code's input:" \
            "run scripts/worktree-setup.sh in the worktree" >&2
        exit 1
    fi
    {
        read -r session_source
        read -r session_cwd
    } <<<"$fields"
    setup="$PWD/scripts/worktree-setup.sh"
    if worktree=$(git -C "$session_cwd" rev-parse --show-toplevel 2>/dev/null); then
        if [ "$session_source" = "startup" ] || [ ! -f "$worktree/node_modules/.package-lock.json" ]; then
            (cd "$worktree" && "$setup" --if-new)
        fi
    fi
    step_done
    exit 0
fi

step_start "node-select"

# nvm installs itself somewhere different in every image, and it is a shell function rather than a binary, so it has
# to be sourced before it exists.
nvm_dir=""
for candidate in "${NVM_DIR:-}" /opt/nvm "$HOME/.nvm" /usr/local/nvm; do
    if [ -n "$candidate" ] && [ -s "$candidate/nvm.sh" ]; then
        nvm_dir="$candidate"
        break
    fi
done

if [ -z "$nvm_dir" ]; then
    wanted_major="$(tr -d '[:space:]v' <.nvmrc)"
    actual_major="$(node --version | sed -E 's/^v([0-9]+).*/\1/')"
    echo "No nvm found, so the Node version is whatever the image provides:"
    echo "  node $(node --version), npm $(npm --version)"
    if [ "$actual_major" != "$wanted_major" ]; then
        echo ".nvmrc wants Node $wanted_major, and engine-strict makes npm install refuse any other. Skipping it."
        exit 0
    fi
else
    export NVM_DIR="$nvm_dir"
    # nvm.sh is not written to survive `set -u`, and its own probing (is this version installed yet? what is
    # current?) returns non-zero on the way to installing, which the ERR trap would report as failures that never
    # happened. Both stay off until nvm is done.
    set +eu
    trap - ERR
    # shellcheck disable=SC1091 # sourced from the image at runtime
    . "$NVM_DIR/nvm.sh"
    # Reads .nvmrc, so the pinned version lives in one place
    nvm install
    nvm use
    set -eu
    trap on_err ERR

    # A hook runs in its own shell, so the PATH it sets is gone by the time the session starts. CLAUDE_ENV_FILE is what
    # carries it across.
    if [ -n "${CLAUDE_ENV_FILE:-}" ]; then
        node_bin="$(dirname "$(nvm which current)")"
        {
            echo "export NVM_DIR=\"$NVM_DIR\""
            echo "export PATH=\"$node_bin:\$PATH\""
        } >>"$CLAUDE_ENV_FILE"
    fi
fi

echo "Using node $(node --version), npm $(npm --version)"
step_done

# install rather than ci: the container image is cached after this hook, and install can reuse what is already
# unpacked there.
step_start "npm-install"
npm install --no-audit --no-fund
step_done

# The system tools scripts/lint.sh needs, so `npm run lint` here checks what CI checks instead of skipping six of its
# checks with a warning. scripts/install-lint-tools.sh is CI's pinned, checksummed installer; shellcheck is the one
# it leaves out, because GitHub's runners already have it, so the image's package manager supplies that one.
step_start "lint-tools"
lint_tools_missing=0
for tool in actionlint gitleaks hadolint shellcheck shfmt tofu; do
    command -v "$tool" >/dev/null 2>&1 || lint_tools_missing=1
done
if [ "$lint_tools_missing" = 1 ]; then
    if ! command -v shellcheck >/dev/null 2>&1; then
        if ! apt-get install -y -q shellcheck >/dev/null 2>&1; then
            echo "Could not install shellcheck, so lint will skip its check."
        fi
    fi
    if ! scripts/install-lint-tools.sh; then
        echo "Could not install the lint tools, so lint will skip their checks."
    fi
fi
step_done

echo "[session-start] done total=$((SECONDS - script_start))s"
echo "Session ready: npm test, npm run lint and npm run check should all work."
