#!/bin/sh
# Puts the web build of the game repr-comdr into public/repr-comdr/, that is
# https://hondani.com/repr-comdr/. Vercel runs it on every deployment, see
# "build" in package.json. The game comes from the branch web-dist of
# slesinger/repr-comdr, made there by the workflow "Web" (docs/hosting.md).
# Any error stops the deployment, so the previous version stays online.
set -eu

URL=${REPR_COMDR_URL:-https://api.github.com/repos/slesinger/repr-comdr/tarball/web-dist}
cd "$(dirname "$0")/.."
DST=public/repr-comdr

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# The repository of the game is private: REPR_COMDR_TOKEN is a GitHub token that
# can only read its contents, kept in the environment variables of Vercel. curl
# does not pass it on when GitHub redirects to another host.
set --
if [ -n "${REPR_COMDR_TOKEN:-}" ]; then
  set -- -H "Authorization: Bearer $REPR_COMDR_TOKEN"
fi
curl -fsSL --retry 3 "$@" -o "$tmp/game.tar.gz" "$URL" || {
  echo "repr-comdr: download failed; is REPR_COMDR_TOKEN set in Vercel and still valid?" >&2
  exit 1
}

rm -rf "$DST"
mkdir -p "$DST"
tar -xzf "$tmp/game.tar.gz" -C "$DST" --strip-components=1
for f in index.html index.js index.wasm index.side.wasm index.pck repr_godot.wasm; do
  test -s "$DST/$f" || { echo "repr-comdr: $f is missing" >&2; exit 1; }
done

# Vercel serves /repr-comdr without a trailing slash. The relative file names in
# index.html would then point to the root of the site.
sed 's|<head>|<head><base href="/repr-comdr/">|' "$DST/index.html" > "$tmp/index.html"
grep -q '<base href="/repr-comdr/">' "$tmp/index.html"
cat "$tmp/index.html" > "$DST/index.html"
echo "repr-comdr: $(head -n 1 "$DST/VERSION.txt")"
