import { CITIES, DENSITIES } from '../game/cities.js';

export default function Menu({ game, act, t }) {
  const language = game.lang === 'en' ? 'hi' : 'en';
  const isHi = game.lang === 'hi';

  return (
    <main id="menu" className="scr">
      <div className="menu-corner">
        <button
          className="pill-ic"
          onClick={() => act.mute()}
          aria-label={t.sound}
          title={t.sound}
        >
          {game.muted ? '🔇' : '🔊'}
        </button>
        <button id="lang" onClick={() => act.lang(language)}>
          {t.otherLanguage}
        </button>
      </div>

      <div className="top">
        <h1>
          {t.title[0]} <span>{t.title[1]}</span>
        </h1>
        <p className="sub">{t.tagline}</p>
      </div>

      <div className="setup-card">
        <input
          className="name-input"
          type="text"
          maxLength={18}
          value={game.playerName ?? ''}
          onChange={(e) => act.name(e.target.value)}
          placeholder={t.namePlaceholder}
          aria-label={t.namePlaceholder}
        />

        <div className="picker-row">
          <span className="picker-label">{t.cityLabel}</span>
          <div className="chip-group">
            {CITIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip ${game.city === c.id ? 'on' : ''}`}
                onClick={() => act.city(c.id)}
              >
                {isHi ? c.nameHi : c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="picker-row">
          <span className="picker-label">{t.densityLabel}</span>
          <div className="chip-group">
            {DENSITIES.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`chip ${game.density === d.id ? 'on' : ''}`}
                onClick={() => act.density(d.id)}
              >
                {isHi ? d.labelHi : d.labelEn}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="menu-actions">
        <button className="btn" onClick={() => act.play()}>
          {t.play}
        </button>
        <button className="btn two" onClick={() => act.shop()}>
          {t.shop}
        </button>
      </div>

      <p className="sub record-pill">{t.record(game.best ?? 0, game.coins ?? 0)}</p>
    </main>
  );
}
