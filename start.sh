#!/bin/bash

set -e
set -x

bash stop.sh

p=${PORT:-80}

PORT=${p} node server.js &

echo $! > server.pid

disown
