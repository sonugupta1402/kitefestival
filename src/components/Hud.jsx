const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

export default function Hud({ game, act, t }) {
  const lives = Math.max(0, game.lives ?? 3);
  const percent = Math.max(0, Math.min(100, game.string ?? 100));
  const tangles = game.tangles ?? [];
  const arrows = game.arrows ?? [];
  const callouts = game.callouts ?? [];
  const levelBanner = game.levelBanner;
  const snipBanner = game.snipBanner;

  return (
    <>
      <div id="hud">
        <div className="hud-left">
          <b>{game.score ?? 0}</b>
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

      {/* Off-screen Rival Red Triangle Indicators */}
      {arrows.map((a, idx) => (
        <div
          key={`${a.side}-${idx}`}
          className={`edge-arrow ${a.side}`}
          style={{ top: `${a.y * 100}%` }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" width="26" height="26">
            {a.side === 'left' ? (
              <polygon points="18,3 4,12 18,21" fill="#f04f3d" stroke="#1f1a1c" strokeWidth="2.2" strokeLinejoin="round" />
            ) : (
              <polygon points="6,3 20,12 6,21" fill="#f04f3d" stroke="#1f1a1c" strokeWidth="2.2" strokeLinejoin="round" />
            )}
          </svg>
        </div>
      ))}

      {/* Glowing Circular Tangled! Progress Rings (supports multi-tangle!) */}
      {tangles.map((tg) => {
        const dashOffset = RING_C * (1 - Math.max(0, Math.min(100, tg.progress)) / 100);
        return (
          <div
            key={tg.id}
            className="tangle-ring"
            style={{ left: `${tg.x * 100}%`, top: `${tg.y * 100}%` }}
            aria-hidden="true"
          >
            <div className="tangle-core" />
            <svg viewBox="0 0 64 64" width="70" height="70">
              <circle
                cx="32"
                cy="32"
                r={RING_R}
                fill="none"
                stroke="#4a4a4e"
                strokeWidth="5.5"
              />
              <circle
                cx="32"
                cy="32"
                r={RING_R}
                fill="none"
                stroke="#ef3b2d"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 32 32)"
              />
            </svg>
          </div>
        );
      })}

      {/* Start-of-level bold outlined sky banner ("Level 1 / Cut 4 kites") */}
      {levelBanner && (
        <div key={levelBanner.id} className="level-banner" aria-live="polite">
          <div className="lb-title">{t.level(levelBanner.level)}</div>
          <div className="lb-sub">{t.cutKites(levelBanner.need)}</div>
        </div>
      )}

      {/* Bold golden Snip! + Combo Streak ("+125 2 in a row") */}
      {snipBanner && (
        <div key={snipBanner.id} className="snip-banner" aria-live="polite">
          <div className="sb-title">{t.snipWord}</div>
          <div className="sb-combo">{t.inARow(snipBanner.points, snipBanner.streak)}</div>
        </div>
      )}

      {/* Floating Tangled! / Snapped / Caught sky words */}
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

      {/* Bottom Touch/Desktop Action Controls */}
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
