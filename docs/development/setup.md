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
brew install openjdk@17 cmake ninja
brew install --cask android-commandlinetools

export JAVA_HOME="$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$(brew --prefix)/share/android-commandlinetools"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"

sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
```

The exact SDK, build-tools and NDK versions the app is built with are recorded in `apps/mobile/android/build.gradle` after prebuild; install those if they differ.

Then, with a device connected (USB debugging on) or an emulator running:

```sh
pnpm android
```

Use an arm64 device or an arm64 emulator image. Performance on an emulator does not represent real phones.

## iOS

Requires macOS with Xcode and CocoaPods. iOS inference is not implemented yet.
