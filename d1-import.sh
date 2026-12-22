#!/usr/bin/env bash

# Copy the items in the local <plan id>.db files into D1, replacing
# what D1 has for those plans.
# Usage: bash d1-import.sh --local | --remote

set -e

sql=$(mktemp)
trap 'rm -f "$sql"' EXIT

for db in *.db; do
  plan=${db%.db}
  echo "DELETE FROM items WHERE plan = '$plan';" >> "$sql"
  sqlite3 "$db" "SELECT 'INSERT INTO items (plan, kind, data) VALUES ('
    || quote('$plan') || ', ' || quote(kind) || ', ' || quote(data) || ');'
    FROM items ORDER BY id" >> "$sql"
done

npx wrangler d1 execute floorplan "${1:---local}" --file="$sql"
