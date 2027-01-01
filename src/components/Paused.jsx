export default function Paused({ game, act, t }) {
  return (
    <main className="scr dim">
      <div className="card pause-card">
        <h2>{t.paused}</h2>
        <button className="btn" onClick={() => act.resume()}>
          {t.resume}
        </button>
        <button className="btn two" onClick={() => act.mute()}>
          {game?.muted ? '🔇' : '🔊'} {t.sound}
        </button>
        <button className="btn two" onClick={() => act.quit()}>
          {t.quit}
        </button>
      </div>
    </main>
  );
}
