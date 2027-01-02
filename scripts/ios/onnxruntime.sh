#!/bin/bash
# ONNX Runtime for the iPhone («التسميع» runs on it), from Microsoft's own NuGet package: the address in its CocoaPods
# entry has answered with another host's certificate since December 2026 (github.com/microsoft/onnxruntime/issues/34408).
# The version is Android's (patches/onnxruntime-react-native). The package is used only when its SHA-512 is the one
# nuget.org publishes for it. Makes .ios-pods/onnxruntime-c, which the Podfile points at (plugins/withOnnxPod.js).
set -euo pipefail
V=1.24.3
SHA512='brjMic9KUW3XnGlHlDfc2M6RMqUI3Ykzp6pugj+LeidN08GyWPqXUGgSyRk4UdJ6tEMy9+i0AlHqVwNNkdCynA=='
OUT="$(cd "$(dirname "$0")/../.." && pwd)/.ios-pods/onnxruntime-c"
[ ! -d "$OUT/onnxruntime.xcframework" ] || exit 0
T=$(mktemp -d)
curl -fsSL --retry 3 -o "$T/o.nupkg" "https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/$V/microsoft.ml.onnxruntime.$V.nupkg"
[ "$(openssl dgst -sha512 -binary "$T/o.nupkg" | base64 | tr -d '\n')" = "$SHA512" ] || { echo "The package is not the one nuget.org publishes"; exit 1; }
unzip -qo "$T/o.nupkg" 'runtimes/ios/native/*' -d "$T"
mkdir -p "$OUT/Headers"
unzip -qo "$T/runtimes/ios/native/onnxruntime.xcframework.zip" -d "$OUT"
# Only the iPhone and its simulator.
rm -rf "$OUT"/onnxruntime.xcframework/*maccatalyst "$OUT"/onnxruntime.xcframework/macos*
cp "$OUT"/onnxruntime.xcframework/ios-arm64/onnxruntime.framework/Headers/*.h "$OUT/Headers/"
cat > "$OUT/onnxruntime-c.podspec.json" <<JSON
{
  "name": "onnxruntime-c", "version": "$V", "summary": "ONNX Runtime C/C++ Pod", "license": "MIT",
  "authors": { "ONNX Runtime": "onnxruntime@microsoft.com" }, "homepage": "https://github.com/microsoft/onnxruntime",
  "source": { "http": "https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/$V/microsoft.ml.onnxruntime.$V.nupkg" },
  "platforms": { "ios": "15.1" }, "vendored_frameworks": "onnxruntime.xcframework", "static_framework": true,
  "weak_frameworks": ["CoreML"], "source_files": "Headers/*.h", "libraries": "c++",
  "pod_target_xcconfig": { "OTHER_CPLUSPLUSFLAGS": "-fvisibility=hidden -fvisibility-inlines-hidden" }
}
JSON
rm -rf "$T"
