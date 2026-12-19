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

Requires an Apple-silicon Mac with Xcode, CocoaPods, CMake and (optionally) Ninja.

```sh
# 1. Build the engine and llama.cpp for iOS (devices and the simulator). Takes a few minutes.
native/inference-engine/scripts/build-ios.sh

# 2. Generate the Xcode project and install pods.
cd apps/mobile
npx expo prebuild --platform ios
cd ios && pod install && cd ..

# 3. Build and run in the simulator.
npx expo run:ios
```

Step 1 writes `apps/mobile/modules/offgrid-inference/ios/Frameworks/OffgridEngine.xcframework`, which is not
committed; `pod install` stops with a message if it is missing. Run step 1 again after changing the engine or the
pinned llama.cpp.

To give the simulator a model without downloading it in the app, copy a `.gguf` file into the app's
`Documents/models` folder:

```sh
cp model.gguf "$(xcrun simctl get_app_container booted ai.offgrid.app data)/Documents/models/"
```

On a real iPhone the same folder appears in the Files app under On My iPhone → OFFGRID → models.

State of the iOS app: it runs in the simulator, where loading a model, chat, in-app download (pause, resume, checksum), delete and the library were tested. Importing a model with the file picker is written but untested. It has not been run on a real iPhone yet, which needs an Apple
developer account to sign the build. Inference is CPU only (Metal is switched off in the build script). The
simulator slice is arm64 only, so Intel Macs cannot run it. Speed in the simulator is the speed of the Mac and says
nothing about phones.

## Signed release builds

`./gradlew :app:assembleRelease` signs with the debug key unless a release key is supplied. Official APKs are signed
with a key that is kept outside the repository. To sign with your own key, set these before building:

```sh
export ORG_GRADLE_PROJECT_OFFGRID_RELEASE_STORE_FILE=/absolute/path/to/your.keystore
export ORG_GRADLE_PROJECT_OFFGRID_RELEASE_STORE_PASSWORD=...
export ORG_GRADLE_PROJECT_OFFGRID_RELEASE_KEY_ALIAS=...
export ORG_GRADLE_PROJECT_OFFGRID_RELEASE_KEY_PASSWORD=...
```

An APK signed with a different key cannot update an official install; Android requires uninstalling first.

Official releases are signed with the certificate whose SHA-256 fingerprint is
`C7:B8:61:AF:D0:84:25:52:C4:A3:9F:B5:63:01:AB:15:48:2F:B7:5F:4D:D7:5B:74:7E:9A:FB:60:3B:B2:94:FF`.
