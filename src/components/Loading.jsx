export default function Loading({ failed, t }) {
  return (
    <div id="load" role="status">
      <b>{failed ? t.failed : t.title.join(' ')}</b>
      <div>{failed ? '' : t.loading}</div>
    </div>
  );
}
