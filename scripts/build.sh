#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
fnpack="${FNPACK:-fnpack}"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
export COPYFILE_DISABLE=1
cp -R fpk/. "$stage/"
mkdir -p "$stage/wizard"
npm --prefix web run build
cp -R web/dist/build/h5 "$stage/app/www"
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o "$stage/app/mantoupt" ./server
"$fnpack" build --nosign -d "$stage"
