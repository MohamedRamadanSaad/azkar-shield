/**
 * What the iPhone build changes in app.json (APP_PLATFORM=ios, set by .github/workflows/ios.yml). The
 * Android configuration is never touched: without that variable app.config.js does not come here.
 */
const fs = require('fs');
const path = require('path');

/** Why each permission is asked for, in the phone's own language. */
const PURPOSES = {
  ar: {
    NSLocationWhenInUseUsageDescription: 'نستخدم موقعك على جهازك فقط لحساب مواقيت الصلاة واتجاه القبلة.',
    NSMicrophoneUsageDescription: 'نستخدم الميكروفون في «التسميع» ليتابع التطبيق تلاوتك على جهازك.',
    NSMotionUsageDescription: 'نستخدم حركة الهاتف لنعرف استواءه عند تحديد القبلة.',
    NSAlarmKitUsageDescription: 'ليرن الأذان في وقته كمنبّه، حتى في الوضع الصامت.',
  },
  en: {
    NSLocationWhenInUseUsageDescription: 'Your location is used only on your device, for prayer times and the qibla.',
    NSMicrophoneUsageDescription: 'The microphone is used in the recitation check, so the app can follow your recitation on your device.',
    NSMotionUsageDescription: 'The motion of the phone shows whether it is level while you find the qibla.',
    NSAlarmKitUsageDescription: 'So the adhan rings at its time like an alarm, even in silent mode.',
  },
  fr: {
    NSLocationWhenInUseUsageDescription: 'Votre position est utilisée uniquement sur votre appareil, pour les heures de prière et la qibla.',
    NSMicrophoneUsageDescription: 'Le microphone sert à suivre votre récitation, sur votre appareil.',
    NSMotionUsageDescription: 'Le mouvement du téléphone indique s’il est à plat pendant la recherche de la qibla.',
    NSAlarmKitUsageDescription: 'Pour que l’adhan sonne à l’heure comme une alarme, même en mode silencieux.',
  },
  de: {
    NSLocationWhenInUseUsageDescription: 'Dein Standort wird nur auf deinem Gerät verwendet, für die Gebetszeiten und die Qibla.',
    NSMicrophoneUsageDescription: 'Das Mikrofon wird verwendet, damit die App deiner Rezitation auf deinem Gerät folgen kann.',
    NSMotionUsageDescription: 'Die Bewegung des Telefons zeigt, ob es beim Bestimmen der Qibla waagerecht liegt.',
    NSAlarmKitUsageDescription: 'Damit der Adhan pünktlich wie ein Wecker klingelt, auch im Stummmodus.',
  },
  pt: {
    NSLocationWhenInUseUsageDescription: 'A sua localização é usada apenas no seu aparelho, para os horários das orações e a qibla.',
    NSMicrophoneUsageDescription: 'O microfone é usado para acompanhar a sua recitação, no seu aparelho.',
    NSMotionUsageDescription: 'O movimento do telefone mostra se ele está nivelado ao encontrar a qibla.',
    NSAlarmKitUsageDescription: 'Para que o adhan toque na hora como um alarme, mesmo no modo silencioso.',
  },
  ur: {
    NSLocationWhenInUseUsageDescription: 'آپ کا مقام صرف آپ کے آلے پر نماز کے اوقات اور قبلہ کے لیے استعمال ہوتا ہے۔',
    NSMicrophoneUsageDescription: 'مائیکروفون اس لیے استعمال ہوتا ہے کہ ایپ آپ کے آلے پر آپ کی تلاوت کو سن کر ساتھ چل سکے۔',
    NSMotionUsageDescription: 'فون کی حرکت سے معلوم ہوتا ہے کہ قبلہ معلوم کرتے وقت وہ ہموار ہے یا نہیں۔',
    NSAlarmKitUsageDescription: 'تاکہ اذان اپنے وقت پر الارم کی طرح بجے، خاموش موڈ میں بھی۔',
  },
};

/** An iPhone notification plays wav, caf or aiff of up to 30 seconds, never mp3: the clips. The whole sounds (app.json) go in too, for the app itself to play. */
const clips = () =>
  fs
    .readdirSync(path.join(__dirname, '..', 'assets', 'sounds'))
    .filter((f) => f.endsWith('_ios.wav'))
    .sort()
    .map((f) => `./assets/sounds/${f}`);

const CHANGES = {
  'expo-notifications': (o) => ({ ...o, sounds: [...o.sounds, ...clips()], enableRemoteNotifications: false }),
  // One opening colour in light and dark, as the app draws it.
  'expo-splash-screen': ({ dark: _dark, ...o }) => o,
  'expo-location': () => ({ locationWhenInUsePermission: PURPOSES.ar.NSLocationWhenInUseUsageDescription, locationAlwaysPermission: false, locationAlwaysAndWhenInUsePermission: false }),
  'expo-audio': (o) => ({ ...o, microphonePermission: PURPOSES.ar.NSMicrophoneUsageDescription }),
};
const nameOf = (p) => (Array.isArray(p) ? p[0] : p);

function appleConfig(config, build, version) {
  return {
    ...config,
    version,
    locales: Object.fromEntries(Object.entries(PURPOSES).map(([lang, words]) => [lang, { ios: words }])),
    ios: {
      ...config.ios,
      buildNumber: String(build),
      // The adhan passes a Focus that the person lets time-sensitive notifications through.
      entitlements: { 'com.apple.developer.usernotifications.time-sensitive': true },
      // Only the system's own https: nothing to declare to Apple for each build.
      config: { usesNonExemptEncryption: false },
      infoPlist: {
        CFBundleDevelopmentRegion: 'ar',
        CFBundleLocalizations: Object.keys(PURPOSES),
        UISupportedInterfaceOrientations: ['UIInterfaceOrientationPortrait'],
        NSAlarmKitUsageDescription: PURPOSES.ar.NSAlarmKitUsageDescription,
      },
    },
    plugins: [
      ...config.plugins.map((p) => {
        const change = CHANGES[nameOf(p)];
        return change ? [nameOf(p), change((Array.isArray(p) && p[1]) || {})] : p;
      }),
      'expo-background-task',
      './plugins/withOnnxPod',
      './plugins/withHomeWidgets',
      ['expo-sensors', { motionPermission: PURPOSES.ar.NSMotionUsageDescription }],
    ],
  };
}

module.exports = { appleConfig, PURPOSES };
