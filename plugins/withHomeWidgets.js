/**
 * The home-screen widgets' own target in the iPhone project: its Swift is in modules/home-widgets/ios (Extension, and
 * Shared, which the app uses too), its letters in assets/fonts. The app and the widgets share one app group.
 */
const fs = require('fs');
const path = require('path');
const { withXcodeProject, withEntitlementsPlist, withDangerousMod } = require('expo/config-plugins');
const plist = require('@expo/plist').default;

const NAME = 'MuslimShieldWidgets';
const GROUP = 'group.com.mramadan.muslimshield';
const ROOT = '../modules/home-widgets/ios';
const SWIFT = ['Shared/WidgetTree.swift', 'Shared/WidgetSvg.swift', 'Shared/WidgetStore.swift', 'Shared/WidgetPicture.swift', 'Extension/HomeWidgets.swift'];
const FONTS = ['IBMPlexSansArabic.ttf', 'IBMPlexSansArabicBold.ttf'];

const entitlements = { 'com.apple.security.application-groups': [GROUP] };

const withFiles = (config) =>
  withDangerousMod(config, [
    'ios',
    (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, NAME);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'Info.plist'),
        plist.build({
          CFBundleDevelopmentRegion: 'ar',
          CFBundleDisplayName: config.name,
          CFBundleExecutable: '$(EXECUTABLE_NAME)',
          CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)',
          CFBundleInfoDictionaryVersion: '6.0',
          CFBundleName: '$(PRODUCT_NAME)',
          CFBundlePackageType: '$(PRODUCT_BUNDLE_PACKAGE_TYPE)',
          CFBundleShortVersionString: config.version,
          CFBundleVersion: config.ios.buildNumber,
          NSExtension: { NSExtensionPointIdentifier: 'com.apple.widgetkit-extension' },
        }),
      );
      fs.writeFileSync(path.join(dir, `${NAME}.entitlements`), plist.build(entitlements));
      return c;
    },
  ]);

const withTarget = (config) =>
  withXcodeProject(config, (c) => {
    const project = c.modResults;
    if (project.pbxTargetByName(NAME)) return c;
    // Without these two sections the library adds no dependency of the app on its new target.
    project.hash.project.objects.PBXTargetDependency ??= {};
    project.hash.project.objects.PBXContainerItemProxy ??= {};
    const target = project.addTarget(NAME, 'app_extension', NAME, `${config.ios.bundleIdentifier}.widgets`);
    project.addBuildPhase(SWIFT.map((f) => `${ROOT}/${f}`), 'PBXSourcesBuildPhase', 'Sources', target.uuid);
    project.addBuildPhase(['WidgetKit.framework', 'SwiftUI.framework'], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);
    project.addBuildPhase(FONTS.map((f) => `../assets/fonts/${f}`), 'PBXResourcesBuildPhase', 'Resources', target.uuid);
    const configs = project.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configs)) {
      const s = configs[key].buildSettings;
      if (!s || String(s.PRODUCT_NAME).replace(/"/g, '') !== NAME) continue;
      Object.assign(s, {
        INFOPLIST_FILE: `${NAME}/Info.plist`,
        CODE_SIGN_ENTITLEMENTS: `${NAME}/${NAME}.entitlements`,
        PRODUCT_BUNDLE_IDENTIFIER: `"${config.ios.bundleIdentifier}.widgets"`,
        IPHONEOS_DEPLOYMENT_TARGET: '16.4',
        SWIFT_VERSION: '5.0',
        TARGETED_DEVICE_FAMILY: '"1"',
        GENERATE_INFOPLIST_FILE: 'NO',
        APPLICATION_EXTENSION_API_ONLY: 'YES',
        SKIP_INSTALL: 'YES',
        CURRENT_PROJECT_VERSION: config.ios.buildNumber,
        MARKETING_VERSION: config.version,
        LD_RUNPATH_SEARCH_PATHS: '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
      });
    }
    return c;
  });

module.exports = (config) =>
  withTarget(
    withFiles(
      withEntitlementsPlist(config, (c) => {
        Object.assign(c.modResults, entitlements);
        return c;
      }),
    ),
  );
