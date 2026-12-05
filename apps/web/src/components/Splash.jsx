/** Full-screen brand splash shown while the session loads. */
export default function Splash({ label = 'Loading…' }) {
  return (
    <div className="splash" role="status">
      <div className="mark">
        <img src="/icon.svg" alt="" width="56" height="56" />
        <span>{label}</span>
      </div>
    </div>
  );
}
