#!/usr/bin/env bash
# Deletes the local branches whose work has reached main, which GitHub deletes on its side at the merge and nothing
# deletes on this one. Worktrees are left to whoever made them: the desktop app removes a session's with the session.
#
# A branch has landed when merging it into origin/main would change nothing, which holds for a squash merge too. One
# with no commits of its own has landed once main has moved past it, and until then is kept as one just made. A branch
# checked out in any worktree is kept, landed or not. What a deleted branch held is all on main, so a deletion loses no
# work.
#
# Usage: scripts/clean-branches.sh [--dry-run]
#
# --dry-run changes nothing, so it can list fewer than a run would delete: a worktree whose folder is gone still holds
# its branch until the run prunes it.

set -uo pipefail

DRY=0
case "${1:-}" in
--dry-run) DRY=1 ;;
'') ;;
*)
    echo "Usage: scripts/clean-branches.sh [--dry-run]" >&2
    exit 2
    ;;
esac

COMMON="$(git rev-parse --path-format=absolute --git-common-dir)" || exit 1
cd "$(dirname "$COMMON")" || exit 1

git fetch --quiet --prune origin main 2>/dev/null || {
    echo "clean-branches: cannot reach origin; nothing deleted"
    exit 0
}
MAIN="$(git rev-parse origin/main)"
MAIN_TREE="$(git rev-parse "$MAIN^{tree}")"

# Whether all of $1's changes are on main: it is behind main, or merging it would change nothing.
landed() {
    if [ "$(git rev-list --count "$MAIN..$1")" = 0 ]; then
        [ "$(git rev-parse "$1")" != "$MAIN" ]
    else
        [ "$(git merge-tree --write-tree "$MAIN" "$1" 2>/dev/null)" = "$MAIN_TREE" ]
    fi
}

run() {
    if [ "$DRY" = 1 ]; then
        echo "would run: $*"
    else
        "$@"
    fi
}

# A worktree whose folder is gone still holds its branch until pruned.
run git worktree prune

checked_out="$(git worktree list --porcelain | sed -n 's|^branch refs/heads/||p')"
git for-each-ref --format='%(refname:lstrip=2)' refs/heads | while IFS= read -r branch; do
    [ "$branch" = main ] && continue
    printf '%s\n' "$checked_out" | grep -qxF "$branch" && continue
    if landed "refs/heads/$branch"; then
        echo "clean-branches: deleting $branch, which has reached main"
        run git branch --quiet -D "$branch"
    fi
done
