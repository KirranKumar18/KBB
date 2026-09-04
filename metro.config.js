// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Add 'wasm' to assetExts so Metro handles .wasm files correctly for expo-sqlite web
config.resolver.assetExts.push('wasm');

module.exports = config;
