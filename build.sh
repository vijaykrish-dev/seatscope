#!/bin/sh
# Build and copy to the scratchpad folder the local preview server serves.
cd "$(dirname "$0")" && npx vite build --logLevel warn && rsync -a --delete dist/ "${SEATSCOPE_PREVIEW_DIR:-/private/tmp/claude-502/-Users-vijay-zsdch1636-Desktop/aade4190-08ff-4b3d-b7a9-d6578e7d338f/scratchpad/seatscope-dist}/"
