engine = File.join(__dir__, 'Frameworks', 'OffgridEngine.xcframework')
unless File.exist?(engine)
  raise "The OFFGRID engine has not been built for iOS. Run native/inference-engine/scripts/build-ios.sh from the repository root, then run pod install again."
end

Pod::Spec.new do |s|
  s.name           = 'OffgridInference'
  s.version        = '0.2.0'
  s.summary        = 'On-device inference for OFFGRID'
  s.description    = 'Bridges the OFFGRID inference engine (llama.cpp) to the app. Runs entirely on the device.'
  s.license        = 'Apache-2.0'
  s.author         = 'OFFGRID contributors'
  s.homepage       = 'https://github.com/ArslanYM/offgrid'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/ArslanYM/offgrid.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '*.{h,mm,swift}'
  s.public_header_files = 'OGEngine.h'
  s.vendored_frameworks = 'Frameworks/OffgridEngine.xcframework'
  s.frameworks = 'Accelerate', 'PDFKit'
  s.libraries = 'c++'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++17'
  }
end
