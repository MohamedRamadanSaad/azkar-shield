// Native-only modules the gallery's screens never call. «التسميع» asks expo-audio for the
// microphone: the gallery says yes.
module.exports = {
  getRecordingPermissionsAsync: async () => ({ granted: true }),
  requestRecordingPermissionsAsync: async () => ({ granted: true }),
  // The tasmee player: a silent player, paused at 32 s of 1:35, so the bar and its words show.
  // Only on the tasmee pages: elsewhere the gallery's screens never had a player (and still throw as before).
  createAudioPlayer: () => {
    if (typeof window === 'undefined' || !/tasmee/.test(window.location.hash)) throw new Error('no player in the gallery');
    const listeners = [];
    const status = { currentTime: 3.2, duration: 95, playing: false, didJustFinish: false };
    setTimeout(() => listeners.forEach((f) => f(status)), 300);
    return {
      addListener: (_e, f) => (listeners.push(f), { remove: () => undefined }),
      play: () => undefined,
      pause: () => undefined,
      seekTo: async () => undefined,
      setPlaybackRate: () => undefined,
      remove: () => undefined,
      release: () => undefined,
    };
  },
};
