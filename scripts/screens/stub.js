// Native-only modules the gallery's screens never call. «التسميع» asks expo-audio for the
// microphone: the gallery says yes.
module.exports = {
  getRecordingPermissionsAsync: async () => ({ granted: true }),
  requestRecordingPermissionsAsync: async () => ({ granted: true }),
};
