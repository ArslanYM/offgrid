// Build native code for arm64-v8a only. The inference engine is only built and tested for 64-bit ARM,
// so shipping other ABIs would produce an app that installs and then cannot run a model.
const { withGradleProperties } = require('expo/config-plugins');

module.exports = function withArm64Only(config) {
  return withGradleProperties(config, (cfg) => {
    const key = 'reactNativeArchitectures';
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === 'property' && item.key === key));
    cfg.modResults.push({ type: 'property', key, value: 'arm64-v8a' });
    return cfg;
  });
};
