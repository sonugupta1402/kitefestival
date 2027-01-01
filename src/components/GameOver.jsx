import { getCity } from '../game/cities.js';
import KITES from '../game/kites.js';

export default function GameOver({ game, act, t }) {
  const isHi = game.lang === 'hi';
  const city = getCity(game.city);
  const cityName = isHi ? city.nameHi : city.name;
  const coins = game.coins ?? 0;
  const unlocked = game.unlocked ?? [0];
  const nextKite = KITES.find((k) => !unlocked.includes(k.id));

  return (
    <main id="over" className="scr dim">
      <div className="card">
        {game.newBest && <div className="new">{t.newBest}</div>}
        <h2>{game.won ? t.won : t.lost[(game.lostIndex ?? 0) % t.lost.length]}</h2>
        <p className="over-meta">{t.byPlayer(game.playerName, cityName)}</p>
        <div className="big">{game.score ?? 0} m</div>
        <div className="row">
          <div>
            {t.reached}
            <b>{t.level(game.level ?? 1)}</b>
          </div>
          <div>
            {t.kitesCut}
            <b>{game.cuts ?? 0}</b>
          </div>
          <div>
            {t.caught}
            <b>{game.caught ?? 0}</b>
          </div>
          <div>
            {t.coins}
            <b>+{game.coinsEarned ?? 0}</b>
          </div>
        </div>
        {nextKite && (
          <p className="unlock-hint">
            {coins >= nextKite.price
              ? t.canBuy(isHi ? nextKite.nameHi : nextKite.name)
              : t.coinsTo(isHi ? nextKite.nameHi : nextKite.name, nextKite.price - coins)}
          </p>
        )}
        <button className="btn" onClick={() => act.play()}>
          {t.again}
        </button>
        <button className="btn two" onClick={() => act.quit()}>
          {t.back}
        </button>
      </div>
    </main>
  );
}
