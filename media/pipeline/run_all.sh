#!/usr/bin/env bash
# Prep every clip (sequential: disk-bound), then transcribe all on the GPU.
set -u
SRC="/c/Users/neele/Downloads/HighschoolVids/highschool calc videos"
cd "$(dirname "$0")"
for f in "$SRC"/*; do
  python prep.py "$f" 2>&1 | grep -E "^\[|Error|Traceback" || echo "PREP FAILED: $f"
done
python transcribe.py all 2>&1 | grep -E "^\[|Error|Traceback|CUDA"
echo "PIPELINE DONE"
