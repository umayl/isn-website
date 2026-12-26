#!/bin/sh
set -eu
test "$#" -eq 2
test "$1" = check
test -f "$2"
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
exec docker run --rm --network none --read-only \
  --cap-drop ALL --security-opt no-new-privileges \
  --memory 256m --cpus 1 --pids-limit 64 \
  --user "$(id -u):$(id -g)" \
  --mount "type=bind,src=$root/.cache/community-reader/isn,dst=/isn,readonly" \
  --mount "type=bind,src=$2,dst=/view.isn,readonly" \
  ubuntu:24.04 /usr/bin/timeout 20 /isn check /view.isn
