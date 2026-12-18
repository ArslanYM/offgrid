// Android draws a light scrim behind the three-button navigation bar unless told not to.
// OFFGRID is dark-only, so the bar stays transparent with light buttons and the app shows through.
const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

const ITEMS = {
  'android:enforceNavigationBarContrast': 'false',
  'android:windowLightNavigationBar': 'false',
};

module.exports = function withDarkNavigationBar(config) {
  return withAndroidStyles(config, (cfg) => {
    for (const [name, value] of Object.entries(ITEMS)) {
      cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
        add: true,
        parent: AndroidConfig.Styles.getAppThemeGroup(),
        name,
        value,
        targetApi: name.includes('enforce') ? 'q' : undefined,
      });
    }
    return cfg;
  });
};
