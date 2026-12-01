// Adds build-time settings on top of app.json.
// EXPO_BASE_URL is the path the web build is served from, for example /fjalo on GitHub Pages.
module.exports = ({ config }) => {
  const baseUrl = (process.env.EXPO_BASE_URL || '').replace(/\/$/, '');
  return {
    ...config,
    experiments: { ...(config.experiments || {}), ...(baseUrl ? { baseUrl } : {}) },
  };
};
