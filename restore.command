#!/bin/bash
# Double-click this file on a Mac. The work is in scripts/start/restore-menu.mjs.
file="$0"
while [ -L "$file" ]; do file="$(readlink "$file")"; done   # the shortcut on the desktop is a link to this file
cd "$(dirname "$file")" || exit 1
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! node -e 'process.exit(parseInt(process.versions.node) >= 20 ? 0 : 1)' 2>/dev/null; then
  echo "חסרה במחשב התוכנה Node, או שהיא ישנה מדי. אפשר להוריד אותה כאן:"
  echo "https://nodejs.org"
  exit 1
fi
exec node scripts/start/restore-menu.mjs
