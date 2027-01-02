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

  const createResultImage = () => new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const c = canvas.getContext('2d');

    const gradient = c.createLinearGradient(0, 0, 1080, 1080);
    gradient.addColorStop(0, '#d9773f');
    gradient.addColorStop(1, '#7b3551');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 1080);

    c.fillStyle = '#ffc21a';
    c.beginPath();
    c.arc(920, 130, 190, 0, Math.PI * 2);
    c.fill();

    c.save();
    c.translate(205, 190);
    c.rotate(-0.12);
    c.fillStyle = '#ffc21a';
    c.beginPath();
    c.moveTo(0, -125);
    c.lineTo(135, 0);
    c.lineTo(0, 125);
    c.lineTo(-135, 0);
    c.closePath();
    c.fill();
    c.fillStyle = '#e6217a';
    c.fillRect(-135, 0, 270, 125);
    c.strokeStyle = '#fff3d6';
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(0, -125);
    c.lineTo(0, 125);
    c.moveTo(-135, 0);
    c.lineTo(135, 0);
    c.stroke();
    c.restore();

    c.fillStyle = '#fff3d6';
    c.textAlign = 'center';
    c.font = '800 74px sans-serif';
    c.fillText(lang === 'hi' ? 'स्निप द स्काई' : 'SNIP THE SKY', 540, 390);
    c.fillStyle = '#ffc21a';
    c.font = '800 230px sans-serif';
    c.fillText(String(score), 540, 610);
    c.fillStyle = '#fff';
    c.font = '700 48px sans-serif';
    c.fillText(lang === 'hi' ? 'अंक' : 'POINTS', 540, 680);

    c.fillStyle = 'rgba(26,23,48,.82)';
    c.beginPath();
    c.roundRect(125, 760, 830, 210, 30);
    c.fill();

    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = '800 58px sans-serif';
    c.fillText(String(level), 290, 845);
    c.fillText(String(total), 540, 845);
    c.fillText(String(earned), 790, 845);
    c.font = '700 30px sans-serif';
    c.fillText(lang === 'hi' ? 'लेवल' : 'LEVEL', 290, 910);
    c.fillText(lang === 'hi' ? 'पतंगें काटीं' : 'KITES CUT', 540, 910);
    c.fillText(lang === 'hi' ? 'सिक्के' : 'COINS', 790, 910);

    c.fillStyle = '#fff3d6';
    c.font = '700 34px sans-serif';
    c.fillText(lang === 'hi' ? `सर्वश्रेष्ठ: ${best}` : `BEST SCORE: ${best}`, 540, 1018);

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create result image'));
    }, 'image/png');
  });

  const shareWhatsApp = async () => {
    try {
      const blob = await createResultImage();
      const file = new File([blob], 'snip-the-sky-result.png', { type: 'image/png' });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: 'Snip the Sky',
          text: shareText,
          files: [file],
        });
        return;
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const shareResult = async () => {
    try {
      const blob = await createResultImage();
      const file = new File([blob], 'snip-the-sky-result.png', { type: 'image/png' });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: 'Snip the Sky',
          text: shareText,
          url: 'https://snipethesky.vercel.app',
          files: [file],
        });
        return;
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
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
