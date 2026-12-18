// Sign release builds with the project's release key when one is supplied, and with the debug key otherwise.
//
// The key is never in the repository. Supply it as Gradle properties, for example through the environment:
//   ORG_GRADLE_PROJECT_OFFGRID_RELEASE_STORE_FILE, ..._STORE_PASSWORD, ..._KEY_ALIAS, ..._KEY_PASSWORD
// Builds without these still work, so contributors can build a release variant, but they cannot produce
// an APK that updates an official install.
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING_CONFIG = `
        release {
            if (project.hasProperty('OFFGRID_RELEASE_STORE_FILE')) {
                storeFile file(project.property('OFFGRID_RELEASE_STORE_FILE'))
                storePassword project.property('OFFGRID_RELEASE_STORE_PASSWORD')
                keyAlias project.property('OFFGRID_RELEASE_KEY_ALIAS')
                keyPassword project.property('OFFGRID_RELEASE_KEY_PASSWORD')
            }
        }`;

const RELEASE_LINE = /(release \{[^}]*?)signingConfig signingConfigs\.debug/;
const DEBUG_CONFIG = /(signingConfigs \{\s*debug \{[^}]*\})/;

function applyReleaseSigning(contents) {
  if (contents.includes('OFFGRID_RELEASE_STORE_FILE')) return contents;
  if (!DEBUG_CONFIG.test(contents) || !RELEASE_LINE.test(contents)) {
    throw new Error('with-release-signing: app/build.gradle no longer has the expected signing blocks');
  }
  return contents
    .replace(DEBUG_CONFIG, `$1${SIGNING_CONFIG}`)
    .replace(
      RELEASE_LINE,
      "$1signingConfig project.hasProperty('OFFGRID_RELEASE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.applyReleaseSigning = applyReleaseSigning;
