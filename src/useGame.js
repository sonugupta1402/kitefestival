import { useEffect, useRef, useState } from 'react';

/**
 * Runs the 3D engine inside the element that `hostRef` points at.
 * `game` is what the screens show; `act` holds the things a button can do.
 */
export function useGame() {
  const hostRef = useRef(null);
  const engine = useRef(null);
  const [game, setGame] = useState({ screen: 'loading', lang: /^hi/i.test(navigator.language) ? 'hi' : 'en' });

  useEffect(() => {
    let gone = false;
    const fail = (error) => {
      console.error(error);
      if (!gone) setGame((g) => ({ ...g, screen: 'failed' }));
    };
    // three.js is large, so it is fetched after the loading screen is already visible
    import('./game/engine.js')
      .then(({ createGame }) => {
        if (gone) return;
        engine.current = createGame(hostRef.current, setGame);
        return engine.current.ready;
      })
      .catch(fail);
    return () => {
      gone = true;
      engine.current?.destroy();
      engine.current = null;
    };
  }, []);

  const [act] = useState(
    () =>
      new Proxy(
        {},
        {
          get:
            (_, name) =>
            (...args) =>
              engine.current?.[name](...args),
        },
      ),
  );
  return { hostRef, game, act };
}
