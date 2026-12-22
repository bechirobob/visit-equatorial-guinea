#!/usr/bin/env bash
set -euo pipefail
project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
python3 "$project_root/scripts/compose.py"
mkdir -p "$project_root/dist/server"
cp "$project_root/worker/index.js" "$project_root/dist/server/index.js"
cp -r "$project_root/drizzle" "$project_root/dist/"
echo "Built $project_root/dist"
