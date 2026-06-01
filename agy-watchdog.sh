#!/bin/bash
# Auto-approve all AGY permission prompts every 3 seconds
while true; do
  # Send "2" for "always allow in this conversation" + Enter
  screen -S agy-m5 -X stuff "2$(printf '\r')"
  sleep 3
done
