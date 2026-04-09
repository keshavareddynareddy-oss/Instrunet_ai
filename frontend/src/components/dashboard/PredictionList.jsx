import { clamp } from "../../utils/formatters.js";

export default function PredictionList({ items, threshold }) {
  const t = Number.isFinite(threshold) ? threshold : 50;
  const present = (items || []).filter((p) => (p.confidence || 0) >= t);
  const absent = (items || []).filter((p) => (p.confidence || 0) < t);

  const row = (p, isPresent) => {
    const pct = clamp(p.confidence || 0, 0, 100);
    return (
      <div className={`instItem ${isPresent ? "present" : ""}`} key={p.name}>
        <div className="row">
          <div className="name">{p.name}</div>
          <div className="badge">{isPresent ? "PRESENT" : "ABSENT"}</div>
        </div>
        <div className="confLine">
          <div>Confidence: {pct.toFixed(2)}%</div>
          <div />
        </div>
        <div className="miniTrack">
          <div className="miniFill" style={{ width: `${pct.toFixed(1)}%` }} />
        </div>
      </div>
    );
  };

  return (
    <div className="listCard">
      <div className="groupTitle">
        Present ({present.length}) <span className="tagGreen">PRESENT</span>
      </div>
      {present.slice(0, 3).map((p) => row(p, true))}
      <div className="groupTitle" style={{ marginTop: 10 }}>
        Not Present ({absent.length}) <span className="tagRed">ABSENT</span>
      </div>
      {absent.slice(0, 6).map((p) => row(p, false))}
    </div>
  );
}
