import { useEffect, useRef, useState } from 'react';
import { KITES, THREADS } from '../game/kites.js';
import { drawKite } from '../game/drawKite.js';

function KitePicture({ index }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current.getContext('2d');
    c.clearRect(0, 0, 140, 128);
    drawKite(c, 70, 56, 46, 0, index, ...KITES[index].colors);
  }, [index]);
  return <canvas ref={ref} width="140" height="128" aria-hidden="true" />;
}

export default function Shop({ game, act, t }) {
  const { coins, owned, kite, thread, ownedThreads, lang } = game;
  const [missing, setMissing] = useState(0);
  return (
    <div className="scr dim" id="shop">
      <div className="card">
        <h2>{t.shop}</h2>
        <div role="status">{missing ? t.short(missing) : t.purse(coins)}</div>
        <div id="list">
          {KITES.map((k, i) => {
            const have = owned.includes(i);
            return (
              <button
                key={i}
                className={i === kite ? 'on' : !have && coins < k.price ? 'no' : ''}
                onClick={() => setMissing(act.pickKite(i) ?? 0)}
              >
                <KitePicture index={i} />
                <b>{k.name[lang]}</b>
                {k.perk[lang]}
                <i>{i === kite ? t.flying : have ? t.select : t.price(k.price)}</i>
              </button>
            );
          })}
        </div>
        <h3 className="thread-heading">{t.threadColors}</h3>
        <div id="threads">
          {THREADS.map((item, i) => {
            const have = ownedThreads?.includes(i);
            return (
              <button
                key={item.name.en}
                className={i === thread ? 'on' : !have && coins < item.price ? 'no' : ''}
                onClick={() => setMissing(act.pickThread(i) ?? 0)}
                aria-label={item.name[lang]}
              >
                <span className="thread-swatch" style={{ background: item.color }} />
                <b>{item.name[lang]}</b>
                <i>{i === thread ? t.flying : have ? t.select : t.price(item.price)}</i>
              </button>
            );
          })}
        </div>
        <button className="btn" onClick={() => act.closeShop()}>
          {t.back}
        </button>
      </div>
    </div>
  );
}
