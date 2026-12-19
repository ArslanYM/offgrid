#!/bin/sh
# Builds the OFFGRID engine and llama.cpp for iOS as one static XCFramework:
# a slice for devices (arm64) and a slice for the simulator on Apple-silicon Macs (arm64).
#
#   native/inference-engine/scripts/build-ios.sh
#
# The result is written to apps/mobile/modules/offgrid-inference/ios/Frameworks and is
# not committed. Run this once before `pod install`, and again after changing the engine
# or the pinned llama.cpp.
set -eu

ENGINE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_DIR="$(cd "$ENGINE_DIR/../.." && pwd)"
OUT_DIR="$REPO_DIR/apps/mobile/modules/offgrid-inference/ios/Frameworks"
DEPLOYMENT_TARGET="16.4"

command -v cmake >/dev/null || { echo "cmake is required (brew install cmake)" >&2; exit 1; }
if command -v ninja >/dev/null; then GENERATOR="Ninja"; else GENERATOR="Unix Makefiles"; fi

build_slice() {
    sdk="$1"
    build="$ENGINE_DIR/build-ios-$sdk"
    cmake -S "$ENGINE_DIR" -B "$build" -G "$GENERATOR" \
        -DCMAKE_BUILD_TYPE=Release \
        -DCMAKE_SYSTEM_NAME=iOS \
        -DCMAKE_OSX_SYSROOT="$sdk" \
        -DCMAKE_OSX_ARCHITECTURES=arm64 \
        -DCMAKE_OSX_DEPLOYMENT_TARGET="$DEPLOYMENT_TARGET" \
        -DOFFGRID_BUILD_TOOLS=OFF \
        -DOFFGRID_BUILD_TESTS=OFF \
        -DGGML_METAL=OFF
    cmake --build "$build" --target offgrid_engine --parallel
    # The engine and the llama.cpp libraries it needs, merged into a single archive.
    find "$build" -name '*.a' ! -name 'libOffgridEngine.a' -print0 | xargs -0 libtool -static -o "$build/libOffgridEngine.a"
}

build_slice iphoneos
build_slice iphonesimulator

rm -rf "$OUT_DIR/OffgridEngine.xcframework"
mkdir -p "$OUT_DIR"
xcodebuild -create-xcframework \
    -library "$ENGINE_DIR/build-ios-iphoneos/libOffgridEngine.a" -headers "$ENGINE_DIR/include" \
    -library "$ENGINE_DIR/build-ios-iphonesimulator/libOffgridEngine.a" -headers "$ENGINE_DIR/include" \
    -output "$OUT_DIR/OffgridEngine.xcframework"

echo "Built $OUT_DIR/OffgridEngine.xcframework"
