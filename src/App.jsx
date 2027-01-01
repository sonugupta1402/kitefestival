import { useEffect } from 'react';
import TEXT from './i18n.js';
import { useGame } from './useGame.js';
import Hud from './components/Hud.jsx';
import Menu from './components/Menu.jsx';
import GameOver from './components/GameOver.jsx';
import Paused from './components/Paused.jsx';
import Cities from './components/Cities.jsx';
import Shop from './components/Shop.jsx';
import Loading from './components/Loading.jsx';

export default function App() {
  const { hostRef, game, act } = useGame();
  const { screen, lang } = game;
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <>
      <div ref={hostRef} role="application" aria-label={t.title.join(' ')} />
      {(screen === 'play' || screen === 'paused') && <Hud game={game} act={act} t={t} />}
      {screen === 'menu' && <Menu game={game} act={act} t={t} />}
      {screen === 'paused' && <Paused act={act} t={t} />}
      {screen === 'over' && <GameOver game={game} act={act} t={t} />}
      {screen === 'cities' && <Cities game={game} act={act} t={t} />}
      {screen === 'shop' && <Shop game={game} act={act} t={t} />}
      {(screen === 'loading' || screen === 'failed') && <Loading failed={screen === 'failed'} t={t} />}
    </>
  );
}
