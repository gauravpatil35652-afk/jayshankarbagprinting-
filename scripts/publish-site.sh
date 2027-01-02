#!/usr/bin/env bash
# Copies the website files to a clone of jayshankarbags/jayshankarbags.github.io, which publishes them on
# https://jayshankarbags.github.io. Look at the changes there, then commit and push them.
# Usage: scripts/publish-site.sh PATH_TO_THE_CLONE
set -euo pipefail
from="$(cd "$(dirname "$0")/.." && pwd)"
to="$(cd "${1:?Give the path to the clone}" && pwd)"
git -C "$to" remote get-url origin | grep -q "jayshankarbags.github.io" || { echo "That is not the website's clone."; exit 1; }
cd "$from"
# only files that git knows; the server, tests and notes stay here
# never publish a half-finished merge
if [ -n "$(git ls-files -u)" ] || git grep -qE '^(<<<<<<<|>>>>>>>) '; then echo "A merge is not finished. Nothing was published." >&2; exit 1; fi
git ls-files -z | grep -zvE '^(backend|scripts|tests|worker|\.github)/|^(README|SECURITY)\.md$|^(package(-lock)?\.json|render\.yaml|wrangler\.jsonc|.*\.sql|\.gitignore)$' > "$to/.git/site-files"
git -C "$to" ls-files -z | grep -zvxF README.md | (cd "$to" && xargs -0 -r rm -f --)
xargs -0 cp --parents -t "$to" < "$to/.git/site-files"
touch "$to/.nojekyll"
git -C "$to" add -A
git -C "$to" status --short | tail -n 40
