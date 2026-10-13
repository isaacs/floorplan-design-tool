#!/bin/bash

set -e
set -x

mkdir -p tls
mkcert -install
mkcert -key-file tls/key.pem -cert-file tls/cert.pem localhost 127.0.0.1 ::1
