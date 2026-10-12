#!/bin/bash

set -e
set -x

if [ -f server.pid ]; then
  kill $(cat server.pid)
  rm server.pid
fi
