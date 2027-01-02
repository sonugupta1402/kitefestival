// Talks to the CrazyGames SDK. Its script is only on the page in the `npm run build:crazygames` version,
// so everywhere else these functions do nothing.
let sdk = null;

const call = (name) => {
  try {
    sdk?.game[name]();
  } catch {
    /* the portal must never stop the game */
  }
};

/* Waits for the SDK, but not for more than 1.5 seconds. onMute(true) means the site wants silence. */
export async function joinPortal({ onMute, onLanguage }) {
  const kit = window.CrazyGames?.SDK;
  if (!kit) return;
  const joined = kit
    .init()
    .then(() => {
      if (kit.environment === 'disabled') return;
      sdk = kit;
      call('loadingStart');
      const hear = (settings) => onMute(!!settings?.muteAudio);
      hear(kit.game.settings);
      kit.game.addSettingsChangeListener?.(hear);
      const locale = kit.user?.systemInfo?.locale;
      if (locale) onLanguage(/^hi/i.test(locale) ? 'hi' : 'en');
    })
    .catch(() => {});
  await Promise.race([joined, new Promise((done) => setTimeout(done, 1500))]);
}

export const loaded = () => call('loadingStop');
export const celebrate = () => call('happytime');

let playing = false;
export function tellPlaying(now, quiet) {
  if (now === playing) return;
  playing = now;
  if (!quiet) call(now ? 'gameplayStart' : 'gameplayStop');
}
