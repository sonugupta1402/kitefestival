export default function Loading({ failed, t }) {
  return (
    <div id="load" role="status">
      <b>{t.title.join(' ')}</b>
      <span>{failed ? t.failed : t.loading}</span>
    </div>
  );
}
