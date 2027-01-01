import { useState } from 'react';
import { KITES } from '../game/kites.js';

export default function GameOver({ game, act, t }) {
  const { score, level, total, earned, isRecord, best, coins, owned, lang } = game;
  const [pick] = useState(() => Math.floor(Math.random() * t.lost.length));
  const next = KITES.find((_, i) => !owned.includes(i));
  const tip = !next
    ? t.best(best)
    : coins >= next.price
      ? t.canBuy(next.name[lang])
      : t.coinsTo(next.name[lang], next.price - coins);
  return (
    <div className="scr dim" id="over">
      <div className="card">
        <h2>{isRecord ? t.won : t.lost[pick]}</h2>
        <div className="big">{score}</div>
        {isRecord && <div className="new">{t.newBest}</div>}
        <div className="row">
          <div>
            <b>{t.level(level)}</b>
            {t.reached}
          </div>
          <div>
            <b>{total}</b>
            {t.kitesCut}
          </div>
          <div>
            <b>{earned}</b>
            {t.coins}
          </div>
        </div>
        <div>{tip}</div>
        <button className="btn" onClick={() => act.start()}>
          {t.again}
        </button>
        <button className="btn two" onClick={() => act.openShop()}>
          {t.shop}
        </button>
      </div>
    </div>
  );
}
