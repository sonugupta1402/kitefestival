export default function Hud({ game, act, t }) {
  const lives = Math.max(0, game.lives ?? 3);
  const percent = Math.max(0, Math.min(100, game.string ?? 100));
  const pech = game.pech;
  const callouts = game.callouts ?? [];

  return (
    <>
      <div id="hud">
        <div className="hud-left">
          <b>{game.score ?? 0} m</b>
          <small>{t.goal(game.level ?? 1, game.levelCuts ?? 0, game.need ?? 4)}</small>
          <div id="life" aria-label="Lives">
            {'♥'.repeat(lives)}
            <span className="empty">{'♡'.repeat(Math.max(0, 3 - lives))}</span>
          </div>
        </div>

        <div className="mid">
          <small>
            {t.string} · <span className="wind-tag">{t.wind(game.wind ?? 0)}</span>
          </small>
          <div id="bar">
            <span
              style={{
                width: `${percent}%`,
                background: percent < 25 ? '#ff4d6d' : '#e6217a',
              }}
            />
            <em>{t.metres(percent)}</em>
          </div>
        </div>

        <div className="btns">
          <button
            className={`ic ${game.muted ? 'off' : ''}`}
            onClick={() => act.mute()}
            aria-label={t.sound}
            title={t.sound}
          >
            {game.muted ? '🔇' : '🔊'}
          </button>
          <button
            className={`ic ${game.zoomed ? 'on' : ''}`}
            onClick={() => act.zoom()}
            aria-label={t.zoom}
            title={t.zoom}
          >
            {game.zoomed ? '−' : '＋'}
          </button>
          <button className="ic" onClick={() => act.pause()} aria-label={t.pause} title={t.pause}>
            Ⅱ
          </button>
        </div>
      </div>

      {/* Live Pech Duel Tension Gauge */}
      {pech && (
        <div
          className="pech-bar-wrap"
          style={{
            left: `${Math.max(22, Math.min(78, pech.x * 100))}%`,
            top: `${Math.max(18, Math.min(62, pech.y * 100 - 10))}%`,
          }}
        >
          <div className="pech-title">{t.pech}</div>
          <div className="pech-track">
            <div className="pech-fill" style={{ width: `${pech.meter}%` }} />
            <div className="pech-mid" />
          </div>
          <div className="pech-tip">
            {pech.rivalState === 'pull' ? t.pechTipPull : t.pechTipDrift}
          </div>
        </div>
      )}

      {/* Floating Sky Callouts (Kai Po Che!, Lapet!, etc.) */}
      <div className="callout-layer" aria-hidden="true">
        {callouts.map((c) => {
          const label = c.text ?? t[c.key] ?? '';
          return (
            <div
              key={c.id}
              className="sky-callout"
              style={{
                left: `${c.x * 100}%`,
                top: `${c.y * 100}%`,
                color: c.color,
              }}
            >
              {label}
            </div>
          );
        })}
      </div>

      {/* Compact Control Pills (great for both touch and mouse/keyboard clarity) */}
      <div className="controls-bar">
        <button
          type="button"
          className={`ctrl-btn slack ${game.slacking ? 'active' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            act.setSlack(true);
          }}
          onPointerUp={() => act.setSlack(false)}
          onPointerLeave={() => act.setSlack(false)}
          onPointerCancel={() => act.setSlack(false)}
        >
          <b>{t.slack}</b>
          <span>{t.slackSub}</span>
        </button>

        {!game.firstCutDone && <div className="ctrl-hint">{t.hint}</div>}

        <button
          type="button"
          className={`ctrl-btn pull ${game.pulling ? 'active' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            act.setPull(true);
          }}
          onPointerUp={() => act.setPull(false)}
          onPointerLeave={() => act.setPull(false)}
          onPointerCancel={() => act.setPull(false)}
        >
          <b>{t.pull}</b>
          <span>{t.pullSub}</span>
        </button>
      </div>
    </>
  );
}
