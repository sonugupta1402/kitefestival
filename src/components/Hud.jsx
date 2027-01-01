const Life = () => (
  <svg viewBox="-12 -12 24 26">
    <path d="M0-11 11 0 0 10-11 0z" fill="#e6217a" stroke="#1a1730" strokeWidth="2" />
    <path d="M0-11 11 0 0 10z" fill="#ffc21a" />
  </svg>
);

export default function Hud({ game, act, t }) {
  const { score, metres, level, cuts, need, lives, strength, zoom, muted } = game;
  const color = strength > 50 ? '#12a05c' : strength > 25 ? '#e8920c' : '#e01f1f';
  return (
    <>
      <div id="hud">
        <div>
          <b>{score}</b>
          <small>{t.metres(metres)}</small>
          <div id="life">
            {Array.from({ length: Math.max(0, lives) }, (_, i) => (
              <Life key={i} />
            ))}
          </div>
        </div>
        <div className="mid">
          <small>{t.goal(level, cuts, need)}</small>
          <div id="bar">
            <span style={{ width: `${strength}%`, background: color }} />
            <em>{t.string}</em>
          </div>
        </div>
        <div className="btns">
          <button className="ic" aria-label={t.sound} aria-pressed={!muted} onClick={() => act.toggleMute()}>
            <svg viewBox="0 0 24 24">
              <path d="M3 9v6h4l6 5V4L7 9z" />
              {muted ? (
                <path d="M16 8l6 8M22 8l-6 8" stroke="currentColor" strokeWidth="2.4" />
              ) : (
                <path d="M16 8q4 4 0 8M19 5q6 7 0 14" stroke="currentColor" strokeWidth="2.2" fill="none" />
              )}
            </svg>
          </button>
          <button className="ic" aria-label={t.pause} onClick={() => act.pause()}>
            <svg viewBox="0 0 24 24">
              <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
            </svg>
          </button>
        </div>
      </div>
      <button id="zoom" className={zoom ? 'on' : ''} aria-pressed={zoom} onClick={() => act.toggleZoom()}>
        {t.zoom}
      </button>
    </>
  );
}
