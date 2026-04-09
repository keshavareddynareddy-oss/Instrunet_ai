import { clamp } from "../../utils/formatters.js";

const colors = [
  "var(--a3)", // violet
  "var(--a1)", // cyan  
  "var(--a2)", // rose
  "var(--good)", // green
  "#fb923c", // orange
];

export default function PieChart({ items = [] }) {
  const total = items.reduce((sum, item) => sum + (item.avgConf || 0), 0) || 1;
  const validItems = items.slice(0, 5); // Show top 5
  
  let gradient = "conic-gradient(";
  let currentPercent = 0;
  
  for (let i = 0; i < validItems.length; i++) {
    const item = validItems[i];
    const value = item.avgConf || 0;
    const pct = (value / total) * 100;
    const nextPercent = currentPercent + pct;
    const color = colors[i % colors.length];
    gradient += `${color} ${currentPercent.toFixed(2)}% ${nextPercent.toFixed(2)}%${i < validItems.length - 1 ? ", " : ""}`;
    currentPercent = nextPercent;
  }
  gradient += ")";

  const style = { background: gradient };
  const topItem = validItems[0];
  const topPct = topItem ? ((topItem.avgConf || 0) / total) * 100 : 0;

  return (
    <div className="donutWrap">
      <div className="donut" style={style}>
        <div className="donutCenter">
          {topItem?.name || "-"}
          <div className="muted" style={{ fontSize: 10, marginTop: 4 }}>
            {topPct.toFixed(1)}%
          </div>
        </div>
      </div>
      <div className="muted" style={{ fontSize: 11, marginTop: 10, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center" }}>
        {validItems.map((item, idx) => (
          <span key={item.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 10, height: 10, background: colors[idx % colors.length], borderRadius: 3 }} />
            {item.name}
          </span>
        ))}
      </div>
    </div>
  );
}
