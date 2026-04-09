export default function ResultCard({ top }) {
  if (!top) return null;
  return (
    <div className="resultHero">
      <div className="top">
        <span className="spark" />
        Detected Instrument
      </div>
      <div className="inst">{top.name}</div>
      <div className="conf">{top.confidence.toFixed(2)}% Confidence</div>
    </div>
  );
}

