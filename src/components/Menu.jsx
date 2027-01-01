import { cityById } from '../game/cities.js';

export default function Menu({ game, act, t }) {
  return (
    <div className="scr" id="menu">
      <div className="top">
        <h1>
          {t.title[0]}
          <br />
          {t.title[1]}
        </h1>
      </div>
      <p className="sub">{t.tagline}</p>
      <button className="btn" onClick={() => act.start()}>
        {t.play}
      </button>
      <button className="btn two" onClick={() => act.openCities()}>
        {t.city(cityById(game.city).name[game.lang])}
      </button>
      <button className="btn two" onClick={() => act.openShop()}>
        {t.shop}
      </button>
      {game.best > 0 && <p className="sub">{t.record(game.best, game.coins)}</p>}
      <button id="lang" onClick={() => act.toggleLang()}>
        {t.otherLanguage}
      </button>
    </div>
  );
}
