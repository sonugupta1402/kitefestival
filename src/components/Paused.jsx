export default function Paused({ act, t }) {
  return (
    <div className="scr dim">
      <div className="card">
        <h2>{t.paused}</h2>
        <button className="btn" onClick={() => act.resume()}>
          {t.resume}
        </button>
        <button className="btn two" onClick={() => act.quit()}>
          {t.quit}
        </button>
      </div>
    </div>
  );
}
