const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Ignore the backend directory so Metro Bundler doesn't reload the app when files are uploaded
config.resolver.blockList = [
    /backend\/.*/,
];

module.exports = config;
