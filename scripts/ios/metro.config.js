// Metro for the gallery on an iPhone simulator: the app's own bundle settings, with the gallery's
// stand-ins for what needs a download (the riwayat, the library, the tasmee engine).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const root = path.resolve(__dirname, '../..');
const screens = path.join(root, 'scripts/screens');
const config = getDefaultConfig(root);
const STAND_INS = [
  [/services\/tasmeeRecordings$/, 'tasmeeRecordingsStub.ts'],
  [/services\/tasmee$/, 'tasmeeStub.ts'],
  [/services\/library$/, 'libraryStub.ts'],
];
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  // Warsh's font is not in the repository.
  if (/KFGQPC Warsh V30\.ttf$/.test(name)) return ctx.resolveRequest(ctx, path.join(root, 'assets/fonts/KFGQPC-Hafs-V30.ttf'), platform);
  // The engine's own trial hears with the real one (checkPage.tsx).
  const s = /checkPage\.tsx$/.test(ctx.originModulePath) ? undefined : STAND_INS.find(([at]) => at.test(name));
  if (s) return { type: 'sourceFile', filePath: path.join(screens, s[1]) };
  return (resolve || ctx.resolveRequest)(ctx, name, platform);
};
module.exports = config;
