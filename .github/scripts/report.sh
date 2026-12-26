#!/usr/bin/env bash
# Runs a command. If it fails, the end of its output is copied into a check annotation,
# so the error can be read on the pull request page (handy on a phone).
set -o pipefail
title="$1"
shift
log="$(mktemp)"
if "$@" 2>&1 | tee "$log"; then exit 0; fi
message="$(tail -n 30 "$log" | sed 's/%/%25/g' | awk '{ printf "%s%%0A", $0 }')"
echo "::error title=${title}::${message}"
exit 1
