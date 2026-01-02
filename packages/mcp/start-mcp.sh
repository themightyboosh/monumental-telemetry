#!/bin/bash

# Monumental Telemetry MCP Wrapper Script
#
# This script loads environment variables from .env files and starts the MCP server.
# It allows the MCP to connect to different telemetry services based on the current working directory.

# Find the closest .env file (walk up from current directory)
find_env_file() {
  local dir="$PWD"
  while [[ "$dir" != "/" ]]; do
    if [[ -f "$dir/.env" ]]; then
      echo "$dir/.env"
      return 0
    fi
    dir=$(dirname "$dir")
  done
  return 1
}

# Load .env file if found
ENV_FILE=$(find_env_file)
if [[ -n "$ENV_FILE" ]]; then
  echo "[MCP] Loading environment from: $ENV_FILE" >&2
  export $(grep -v '^#' "$ENV_FILE" | grep -E '^TELEMETRY_URL=|^MCP_SECRET=' | xargs)
else
  echo "[MCP] No .env file found, using defaults" >&2
fi

# Use environment variables or defaults
export TELEMETRY_URL="${TELEMETRY_URL:-http://localhost:8093}"
export MCP_SECRET="${MCP_SECRET:-dev-secret-change-in-production}"

echo "[MCP] Connecting to: $TELEMETRY_URL" >&2

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Start the MCP server
exec node "$SCRIPT_DIR/index.js"
