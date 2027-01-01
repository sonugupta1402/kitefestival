import { CITIES } from '../game/cities.js';

const PICTURES = import.meta.glob('../assets/cities/*.jpg', { eager: true, query: '?url', import: 'default' });
const picture = (id) => PICTURES[`../assets/cities/${id}.jpg`];

export default function Cities({ game, act, t }) {
  const { city, moving, lang } = game;
  return (
    <div className="scr dim" id="cities">
      <div className="card">
        <h2>{t.chooseCity}</h2>
        <div id="places" aria-busy={!!moving}>
          {CITIES.map((c) => (
            <button
              key={c.id}
              className={c.id === (moving || city) ? 'on' : ''}
              aria-pressed={c.id === city}
              disabled={!!moving}
              onClick={() => act.pickCity(c.id)}
            >
              <img src={picture(c.id)} alt="" width="320" height="200" />
              <b>{c.name[lang]}</b>
              <span>{moving === c.id ? t.travelling : c.place[lang]}</span>
            </button>
          ))}
        </div>
        <button className="btn" disabled={!!moving} onClick={() => act.closeCities()}>
          {t.back}
        </button>
      </div>
    </div>
  );
}
