import { clamp } from "../../utils/formatters.js";

export default function BarChart({ items }) {
  const list = Array.isArray(items) ? items : [];
  return (
    <div>
      {list.map((p) => {
        const pct = clamp(p.value ?? p.confidence ?? 0, 0, 100);
        return (
          <div className="barRow" key={p.label ?? p.name}>
            <div className="lbl">{p.label ?? p.name}</div>
            <div className="track">
              <div className="fill" style={{ width: `${pct.toFixed(1)}%` }} />
            </div>
            <div className="pct">{pct.toFixed(1)}%</div>
          </div>
        );
      })}
    </div>
  );
}

