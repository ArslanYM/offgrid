---
title: Building from source
description: Build the Android app, the engine and this website yourself.
section: Project
order: 9
---

Everything in OFFGRID can be built from the repository. Building it yourself is also the way to confirm that what runs on your phone is what the source says.

## Requirements

- Node.js 22.13 or newer and pnpm 10
- Git
- For Android: JDK 17, the Android SDK and NDK, CMake and Ninja

## Get the code

```sh
git clone --recurse-submodules https://github.com/ArslanYM/offgrid.git
cd offgrid
pnpm install
pnpm typecheck
pnpm test
```

The `--recurse-submodules` flag fetches llama.cpp. If you forgot it, run `git submodule update --init --recursive`.

## Android app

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

Android Studio's SDK works as well; point `ANDROID_HOME` at it.

Connect a phone with USB debugging enabled, then:

```sh
pnpm android
```

The first build compiles llama.cpp for ARM and takes several minutes. The app cannot run in Expo Go, because it contains native code.

## The engine on its own

The engine builds and runs on a computer, which is the fastest way to try a model:

```sh
pnpm engine:build
native/inference-engine/build/offgrid-cli -m /path/to/model.gguf
```

To run its end-to-end tests against a real model:

```sh
OFFGRID_TEST_MODEL=/path/to/Qwen3-0.6B-Q8_0.gguf pnpm engine:test
```

## This website

```sh
pnpm web          # development server
pnpm web:build    # static files in apps/website/out
```

The site is published to GitHub Pages by `.github/workflows/website.yml` on every push to `main` that touches it. To serve it from a sub-path, set `SITE_BASE_PATH` (for example `/offgrid`) and `SITE_URL` (the origin, for example `https://example.org`) when building.

The output is plain static files with no server component. Fonts are downloaded at build time and served from the site itself.

## iOS

Experimental. Needs an Apple-silicon Mac with Xcode, CocoaPods and CMake.

```sh
native/inference-engine/scripts/build-ios.sh   # engine and llama.cpp for iOS, a few minutes
cd apps/mobile
npx expo prebuild --platform ios
cd ios && pod install && cd ..
npx expo run:ios                               # builds and opens the simulator
```

The app runs in the iOS Simulator: loading a model, chat, downloads and the library were tested there. It has not been run on a real iPhone yet, inference is CPU only, and speed in the simulator is the speed of your Mac, not of a phone.
