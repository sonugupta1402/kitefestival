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

    const sky = c.createLinearGradient(0, 0, 0, 1080);
    sky.addColorStop(0, '#4a75d1');
    sky.addColorStop(0.48, '#f2a369');
    sky.addColorStop(1, '#ef6a45');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1080);

    c.fillStyle = 'rgba(255, 248, 218, .24)';
    c.beginPath();
    c.arc(900, 178, 115, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff1b5';
    c.beginPath();
    c.arc(900, 178, 82, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#355e82';
    c.beginPath();
    c.moveTo(0, 760);
    c.bezierCurveTo(170, 650, 300, 800, 470, 700);
    c.bezierCurveTo(660, 588, 820, 760, 1080, 650);
    c.lineTo(1080, 1080);
    c.lineTo(0, 1080);
    c.closePath();
    c.fill();
    c.fillStyle = '#24485f';
    c.beginPath();
    c.moveTo(0, 835);
    c.bezierCurveTo(220, 730, 390, 850, 590, 760);
    c.bezierCurveTo(800, 668, 920, 790, 1080, 725);
    c.lineTo(1080, 1080);
    c.lineTo(0, 1080);
    c.closePath();
    c.fill();

    const drawKite = (x, y, scale, color, second) => {
      c.save();
      c.translate(x, y);
      c.rotate(-0.18);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, -125 * scale);
      c.lineTo(110 * scale, 0);
      c.lineTo(0, 125 * scale);
      c.lineTo(-110 * scale, 0);
      c.closePath();
      c.fill();
      c.fillStyle = second;
      c.beginPath();
      c.moveTo(-110 * scale, 0);
      c.lineTo(0, 125 * scale);
      c.lineTo(110 * scale, 0);
      c.lineTo(0, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.78)';
      c.lineWidth = 7 * scale;
      c.beginPath();
      c.moveTo(0, -125 * scale);
      c.lineTo(0, 125 * scale);
      c.moveTo(-110 * scale, 0);
      c.lineTo(110 * scale, 0);
      c.stroke();
      c.restore();
    };
    drawKite(150, 230, 0.62, '#e6217a', '#ffc21a');
    drawKite(955, 420, 0.42, '#12a05c', '#fff6e0');

    c.strokeStyle = 'rgba(255,255,255,.58)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(150, 270);
    c.bezierCurveTo(330, 330, 280, 530, 435, 615);
    c.stroke();

    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.font = '800 62px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(lang === 'hi' ? 'असली पेंच' : 'SNIP THE SKY', 540, 150);

    c.fillStyle = 'rgba(26,23,48,.72)';
    c.beginPath();
    c.roundRect(230, 210, 620, 430, 42);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.22)';
    c.lineWidth = 3;
    c.stroke();

    c.fillStyle = '#ffc21a';
    c.font = '800 210px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(String(score), 540, 410);
    c.fillStyle = '#fff';
    c.font = '800 38px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(lang === 'hi' ? 'आपके अंक' : 'YOUR SCORE', 540, 475);

    c.fillStyle = '#e6217a';
    c.beginPath();
    c.roundRect(390, 520, 300, 72, 36);
    c.fill();
    c.fillStyle = '#fff';
    c.font = '800 30px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(isRecord
      ? (lang === 'hi' ? 'नया रिकॉर्ड!' : 'NEW RECORD!')
      : (lang === 'hi' ? 'बहुत बढ़िया!' : 'GREAT FIGHT!'), 540, 566);

    c.fillStyle = 'rgba(255,243,214,.96)';
    c.beginPath();
    c.roundRect(90, 695, 900, 260, 34);
    c.fill();

    c.strokeStyle = 'rgba(26,23,48,.14)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(390, 730);
    c.lineTo(390, 920);
    c.moveTo(690, 730);
    c.lineTo(690, 920);
    c.stroke();

    c.fillStyle = '#1a1730';
    c.textAlign = 'center';
    c.font = '800 66px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(String(level), 240, 815);
    c.fillText(String(total), 540, 815);
    c.fillText(String(earned), 840, 815);
    c.fillStyle = '#7a5a46';
    c.font = '700 28px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(lang === 'hi' ? 'लेवल' : 'LEVEL', 240, 875);
    c.fillText(lang === 'hi' ? 'पतंगें काटीं' : 'KITES CUT', 540, 875);
    c.fillText(lang === 'hi' ? 'सिक्के' : 'COINS', 840, 875);

    c.fillStyle = '#fff';
    c.font = '800 34px "Baloo 2", "Noto Sans Devanagari", sans-serif';
    c.fillText(lang === 'hi' ? `सर्वश्रेष्ठ ${best}` : `BEST SCORE  ${best}`, 540, 1015);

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
