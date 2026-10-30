// Learn more https://docs.expo.io/guides/customizing-metro
const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Drizzle migrations are imported as .sql files.
config.resolver.sourceExts.push('sql');

// expo-sqlite on web runs on WebAssembly and its synchronous API needs
// SharedArrayBuffer, which browsers enable only on cross-origin isolated pages.
config.resolver.assetExts.push('wasm');

// Cross-origin isolation for the dev server. Metro's enhanceMiddleware is not
// enough: with web output "single", Expo CLI serves index.html from a middleware
// that runs before Metro's. This file runs inside the dev server process, so add
// the headers to every response it writes. Production hosting must send the same
// two headers (see README).
const ISOLATION_HEADERS = {
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
const writeHead = http.ServerResponse.prototype.writeHead;
http.ServerResponse.prototype.writeHead = function (...args) {
  if (!this.headersSent) {
    for (const [name, value] of Object.entries(ISOLATION_HEADERS)) {
      if (!this.hasHeader(name)) this.setHeader(name, value);
    }
  }
  return writeHead.apply(this, args);
};

module.exports = config;
