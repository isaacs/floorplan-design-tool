#!/bin/bash

set -e
set -x

bash stop.sh

if [ -f tls/key.pem ] && [ -f tls/cert.pem ]; then
  p=${PORT:-443}
else
  p=${PORT:-80}
fi

PORT=${p} node server.js &

echo $! > server.pid

disown
