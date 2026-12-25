#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
fnpack="${FNPACK:-fnpack}"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
export COPYFILE_DISABLE=1
cp -R fpk/. "$stage/"
chmod +x "$stage"/cmd/*
mkdir -p "$stage/wizard"
npm --prefix web run build
cp -R web/dist/build/h5 "$stage/app/www"
version="$(awk -F= '$1=="version"{print $2; exit}' fpk/manifest)"
ldflags="-s -w -X main.appVersion=${version}"
if [[ -n "${UPDATE_REPO:-}" ]]; then
    ldflags="${ldflags} -X main.updateRepo=${UPDATE_REPO}"
fi
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="${ldflags}" -o "$stage/app/mantoupt" ./server
fnpack_args=(--nosign)
if [[ "${FNPACK_SIGN:-}" == "1" ]]; then
    fnpack_args=()
fi
"$fnpack" build "${fnpack_args[@]}" -d "$stage"
