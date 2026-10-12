#!/bin/bash

bash backup.sh
scp floorplans:server/*.db .
