#!/bin/bash

d=$(node -p 'new Date().toISOString().replace(/[^0-9]/g, "-").slice(0,-1)')

mkdir -p backups/$d
for db in *.db; do
  cp $db backups/$d/$db
done
