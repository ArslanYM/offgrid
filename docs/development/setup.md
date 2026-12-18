# Development setup

## All platforms

- Node.js 22.13 or newer
- pnpm 10 (`corepack enable` will provide it)

```sh
git clone --recurse-submodules https://github.com/ArslanYM/offgrid.git
cd offgrid
pnpm install
```

The website and the TypeScript packages need nothing else.

## Android

The app contains native C++ code (llama.cpp), so it cannot run in Expo Go. You need a full Android toolchain.

On macOS with Homebrew:

```sh
brew install cmake ninja
brew install --cask temurin@17 android-commandlinetools

export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
export ANDROID_HOME="$(brew --prefix)/share/android-commandlinetools"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
```

These versions match React Native 0.88. If a build asks for different ones, install what it names. Android Studio also works; point `ANDROID_HOME` at its SDK.

The first build compiles llama.cpp for arm64 and takes several minutes. Later builds are incremental.

Then, with a device connected (USB debugging on) or an emulator running:

```sh
pnpm android
```

### Putting a model on the device

The Models tab downloads catalog models and verifies their checksums. To use a file you already have, copy it into the app's models folder over USB:

```sh
adb push Qwen3-0.6B-Q8_0.gguf /sdcard/Android/data/ai.offgrid.app/files/models/
```

Open the Chat tab and tap "Check again". The files OFFGRID is tested with, and their checksums, are in `models/model-catalog.json`.

Use an arm64 device or an arm64 emulator image. Performance on an emulator does not represent real phones.

## iOS

Requires macOS with Xcode and CocoaPods. iOS inference is not implemented yet.
