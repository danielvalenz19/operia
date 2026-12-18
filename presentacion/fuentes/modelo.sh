#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p trabajo
cd trabajo
url=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
curl -fSL --retry 3 "$url/kokoro-v1.0.onnx" -o model.onnx
curl -fSL --retry 3 "$url/voices-v1.0.bin" -o voces.bin
shasum -a 256 -c <<'SUM'
7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5  model.onnx
bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d  voces.bin
SUM
