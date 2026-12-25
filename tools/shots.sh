#!/bin/sh
# Desktop and 375px phone screenshots of every page, for a look before a merge.
# Run from the repo root in Git Bash: sh tools/shots.sh <output folder>
# Needs Python with playwright and its chromium, and internet for the fonts, icons and video still.
set -e
out=${1:?usage: sh tools/shots.sh <output folder>}
mkdir -p "$out"
python -m http.server 8123 --bind 127.0.0.1 >/dev/null 2>&1 &
server=$!
trap 'kill $server' EXIT
sleep 2
for page in home mixes process about booking; do
  path=$page/
  [ "$page" = home ] && path=
  for size in desktop:1280,800 phone:375,812; do
    python -m playwright screenshot --full-page --wait-for-timeout 5000 \
      --viewport-size "${size#*:}" "http://127.0.0.1:8123/$path" "$out/$page-${size%%:*}.png"
  done
done
