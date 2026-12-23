#!/usr/bin/env bash
# Readies a worktree to commit and to run the site locally, which a new one cannot: git gives it the code and nothing
# git ignores. Run it in the worktree. It takes from the main checkout what the worktree lacks:
#
#   - node_modules, installed afresh. A worktree sits inside the main checkout, so without its own Node finds the main
#     checkout's packages in a parent folder, and @tacocat-gallery/shared there is the main checkout's source: tests
#     pass or fail on code this branch does not hold.
#   - api/.dev.vars, linked, without which `wrangler dev` refuses to start. Linked and never copied: it also holds the
#     deployed Workers' session secrets, which scripts/secrets.sh uploads from whichever checkout it runs in, so a copy
#     gone stale would put back a secret that had been rotated.
#   - the local database and buckets, copied, so that what is tried here leaves the main checkout's gallery alone, and
#     brought up to this branch's migrations.
#
# Idempotent: it leaves alone whatever is already there. To start over with the main checkout's gallery as it is now,
# remove api/.wrangler/state and run it again.
#
# Every checkout serves on the same ports, so one runs the dev server at a time.
#
# Usage: scripts/worktree-setup.sh [--if-new]
#
# --if-new does nothing in a worktree that has a current install and its .dev.vars, and nothing in the main checkout,
# so it costs no wait on Wrangler where there is nothing to do.

set -euo pipefail

IF_NEW=0
case "${1:-}" in
--if-new) IF_NEW=1 ;;
'') ;;
*)
    echo "Usage: scripts/worktree-setup.sh [--if-new]" >&2
    exit 2
    ;;
esac

HERE="$(git rev-parse --show-toplevel)"
MAIN="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
if [ "$HERE" = "$MAIN" ]; then
    if [ "$IF_NEW" = 1 ]; then exit 0; fi
    echo "This is the main checkout, which needs no setting up from itself: see Getting started in README.md." >&2
    exit 2
fi
cd "$HERE"

# A node_modules folder alone says nothing: Vite, Vitest and ESLint each make one for their caches when run before this
# script. What says an install finished is npm's own record of it, and it is current while no older than the lockfile.
installed() {
    [ -f node_modules/.package-lock.json ] && [ ! package-lock.json -nt node_modules/.package-lock.json ]
}

if [ "$IF_NEW" = 1 ] && installed && [ -e api/.dev.vars ]; then
    exit 0
fi

# `npm ci` also runs each workspace's prepare script, which writes the types lint and the type check read: the Worker's
# bindings and SvelteKit's routes.
echo "node_modules"
if installed; then
    echo "  already there"
else
    npm ci --silent --no-audit --no-fund || {
        echo "  npm ci failed: run it by hand to see why" >&2
        exit 1
    }
    echo "  installed"
fi

# A main checkout without the file has never run the site, so there is no gallery to copy either: the worktree still
# commits and runs every test, which need neither.
echo "api/.dev.vars"
if [ -e api/.dev.vars ]; then
    echo "  already there"
elif [ -f "$MAIN/api/.dev.vars" ]; then
    ln -s "$MAIN/api/.dev.vars" api/.dev.vars
    echo "  linked"
else
    echo "  the main checkout has none, so this worktree cannot run the site: Getting started in README.md writes it"
    exit 0
fi

# The buckets hold every photo uploaded locally, so the copy is a clone where the file system makes one, which takes
# no room until a file changes: APFS with -c, and on Linux whatever --reflink finds.
echo "The local database and buckets"
if [ -d api/.wrangler/state ]; then
    echo "  already there"
elif [ -d "$MAIN/api/.wrangler/state" ]; then
    mkdir -p api/.wrangler
    if [ "$(uname)" = Darwin ]; then
        cp -cR "$MAIN/api/.wrangler/state" api/.wrangler/state
    else
        cp -R --reflink=auto "$MAIN/api/.wrangler/state" api/.wrangler/state
    fi
    echo "  copied"
else
    echo "  the main checkout has none: starting empty"
fi
# The main checkout's database has only the migrations it had when its dev server last started, and this branch may
# hold newer ones.
if ! output=$(cd api && npm exec --no -- wrangler d1 migrations apply DB --local --force 2>&1); then
    echo "$output" >&2
    exit 1
fi
echo "  migrations applied"
