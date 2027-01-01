import KITES from '../game/kites.js';
import PatangCanvas from './PatangCanvas.jsx';

export default function Shop({ game, act, t }) {
  const isHi = game.lang === 'hi';
  const unlocked = game.unlocked ?? [0];
  const coins = game.coins ?? 0;

  return (
    <main id="shop" className="scr dim">
      <div className="card shop-card">
        <h2>{t.shop}</h2>
        <p className="shop-purse">{t.purse(coins)}</p>
        <div id="list">
          {KITES.map((kite) => {
            const selected = (game.kite ?? 0) === kite.id;
            const isUnlocked = unlocked.includes(kite.id);
            const affordable = coins >= kite.price;
            const sharpPct = Math.round(((kite.sharpness - 0.9) / 0.45) * 100);
            const agilPct = Math.round(((kite.agility - 0.9) / 0.4) * 100);

            return (
              <button
                key={kite.id}
                type="button"
                className={`${selected ? 'on' : ''} ${!isUnlocked && !affordable ? 'no' : ''}`}
                onClick={() => act.buy(kite.id)}
              >
                <b>{isHi ? kite.nameHi : kite.name}</b>
                <PatangCanvas kite={kite} size={74} />
                <div className="mini-stats">
                  <span>{t.statSharp}</span>
                  <div className="ms-bar">
                    <i style={{ width: `${Math.min(100, sharpPct)}%`, background: kite.color }} />
                  </div>
                  <span>{t.statAgil}</span>
                  <div className="ms-bar">
                    <i style={{ width: `${Math.min(100, agilPct)}%`, background: kite.accent }} />
                  </div>
                </div>
                {selected ? (
                  <i className="tag on">{t.flying}</i>
                ) : isUnlocked ? (
                  <i className="tag owned">{t.owned}</i>
                ) : affordable ? (
                  <i className="tag buy">{t.price(kite.price)}</i>
                ) : (
                  <i className="tag lock">{t.short(kite.price - coins)}</i>
                )}
              </button>
            );
          })}
        </div>
        <button className="btn two" onClick={() => act.quit()}>
          {t.back}
        </button>
      </div>
    </main>
  );
}
