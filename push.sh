#!/usr/bin/env bash

scp -r *.json !(dev-tls).sh plans public server.js *.db floorplans:server
ssh floorplans 'cd server ; nohup bash start.sh >/dev/null 2>&1 &'
