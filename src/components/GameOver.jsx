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
  const shareText = lang === 'hi'
    ? `मैंने Snip the Sky में ${score} अंक हासिल किए!\nलेवल: ${level}\nपतंगें काटीं: ${total}\nसिक्के: ${earned}\nसर्वश्रेष्ठ: ${best}\n\nखेलो: https://snipethesky.vercel.app`
    : `I scored ${score} points in Snip the Sky!\nLevel: ${level}\nKites cut: ${total}\nCoins earned: ${earned}\nBest score: ${best}\n\nPlay: https://snipethesky.vercel.app`;

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const shareResult = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Snip the Sky',
          text: shareText,
          url: 'https://snipethesky.vercel.app',
        });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    shareWhatsApp();
  };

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
        <div className="share-row">
          <button className="btn share-whatsapp" onClick={shareWhatsApp}>
            {t.whatsapp}
          </button>
          <button className="btn share" onClick={shareResult}>
            {t.share}
          </button>
        </div>
        <button className="btn" onClick={() => act.start()}>
          {t.again}
        </button>
        <button className="btn two" onClick={() => act.quit()}>
          {t.quit}
        </button>
        <button className="btn two" onClick={() => act.openShop()}>
          {t.shop}
        </button>
      </div>
    </div>
  );
}
