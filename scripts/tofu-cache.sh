#!/usr/bin/env bash
# Sourced before running `tofu`. Points OpenTofu at one provider cache for every checkout on the machine, so `tofu init`
# links a worktree's providers from it rather than downloading a gigabyte into each. A cached version is used only when
# it matches the lock file's checksums, and one the cache lacks is downloaded into it. OpenTofu never removes a version
# from the cache; delete the directory to shed old ones.
#
# A TF_PLUGIN_CACHE_DIR already in the environment is kept.

export TF_PLUGIN_CACHE_DIR="${TF_PLUGIN_CACHE_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/opentofu/providers}"
# OpenTofu ignores a cache directory that does not exist.
mkdir -p "$TF_PLUGIN_CACHE_DIR"
