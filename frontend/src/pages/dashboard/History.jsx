import React, { useEffect, useMemo, useState } from "react";
import Card from "../../components/ui/Card.jsx";
import StatsGrid from "../../components/dashboard/StatsGrid.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import PieChart from "../../components/charts/PieChart.jsx";
import LineChart from "../../components/charts/LineChart.jsx";
import { useApp } from "../../hooks/useApp.js";
import { fmtTime } from "../../utils/formatters.js";
import { toCsv } from "../../services/predictionService.js";
import { clearHistoryBackend, fetchHistory } from "../../services/historyService.js";

function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function History() {
  const { pushToast } = useApp();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("time_desc");
  const [limit, setLimit] = useState(10);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const res = await fetchHistory({ limit: 200, sort });
        if (cancelled) return;
        setItems(res.items || []);
      } catch {
        if (cancelled) return;
        setErr("Could not load history from backend. Make sure you're logged in and the API is running.");
        setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sort]);

  const onClear = async () => {
    try {
      const res = await clearHistoryBackend();
      setItems([]);
      pushToast("Cleared", `${res.cleared || 0} item(s) removed.`);
    } catch {
      pushToast("Clear failed", "Could not clear backend history.");
    }
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const toTop = (h) => ({ name: h.top_instrument || "-", confidence: (h.top_confidence || 0) * 100 });
    const src = needle ? items.filter((h) => `${h.file} ${toTop(h).name}`.toLowerCase().includes(needle)) : items.slice();
    const s = src.slice();
    if (sort === "conf_desc") s.sort((a, b) => (b.top_confidence || 0) - (a.top_confidence || 0));
    else if (sort === "conf_asc") s.sort((a, b) => (a.top_confidence || 0) - (b.top_confidence || 0));
    else if (sort === "time_asc") s.sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
    else s.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    return s;
  }, [items, q, sort]);

  const rows = filtered.slice(0, Math.max(1, Number(limit) || 10));
  const totalPred = items.length;
  const avgConf01 = totalPred ? items.reduce((a, b) => a + (b.top_confidence || 0), 0) / totalPred : 0;
  const avgConf = avgConf01 * 100;
  const uniqueFiles = new Set(items.map((x) => x.file)).size;

  const counts = useMemo(() => {
    const m = new Map();
    for (const h of items) m.set(h.top_instrument || "Unknown", (m.get(h.top_instrument || "Unknown") || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);

  const top1 = counts[0]?.[0] || "-";
  const top2 = counts[1]?.[0] || "-";
  const n1 = counts[0]?.[1] || 0;
  const n2 = counts[1]?.[1] || 0;

  const trend = useMemo(() => items.slice(0, 18).reverse().map((x) => (x.top_confidence || 0) * 100), [items]);

  // Calculate average confidence for each instrument across all predictions
  const instrConfidence = useMemo(() => {
    const map = new Map();
    for (const h of items) {
      const ins = h.instruments || [];
      const conf = h.confidences || [];
      for (let i = 0; i < ins.length; i++) {
        const name = ins[i] || "Unknown";
        const existing = map.get(name) || { sum: 0, count: 0 };
        existing.sum += (conf[i] || 0) * 100;
        existing.count += 1;
        map.set(name, existing);
      }
    }
    const items = Array.from(map.entries())
      .map(([name, { sum, count }]) => ({ name, avgConf: sum / count }))
      .sort((a, b) => b.avgConf - a.avgConf)
      .slice(0, 5); // Get top 5 instruments by average confidence
    return items;
  }, [items]);

  return (
    <div className="panel">
      <div className="sectionTitle">SESSION PREDICTION HISTORY</div>
      <StatsGrid>
        <MetricCard label="Total Predictions" value={String(totalPred)} sub="This session" />
        <MetricCard label="Avg Confidence" value={`${avgConf.toFixed(1)}%`} sub="Top class" />
        <MetricCard label="Unique Files" value={String(uniqueFiles)} sub="Uploaded" />
        <MetricCard label="Most Predicted" value={top1} sub="Top instrument" />
      </StatsGrid>

      {err ? (
        <div className="banner" role="alert" style={{ marginTop: 12 }}>
          <span className="x" aria-hidden="true">
            x
          </span>
          {err}
        </div>
      ) : null}

      {loading ? (
        <div className="emptyCard" style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>Loading history...</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            Fetching saved predictions from the backend database.
          </div>
        </div>
      ) : totalPred ? (
        <>
          <div className="twoCol" style={{ marginTop: 14 }}>
            <Card>
              <div className="chartTitle">Prediction Distribution</div>
              <PieChart items={instrConfidence} />
            </Card>
            <Card>
              <div className="chartTitle">Confidence Trend</div>
              <LineChart points={trend} label="Confidence (%)" />
            </Card>
          </div>

          <div className="sectionTitle">DETAILED RESULTS</div>
          <div className="toolbarRow">
            <div className="toolbarLeft">
              <input
                className="inputSm"
                placeholder="Search by filename or instrument..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <select className="selectSm" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="time_desc">Newest first</option>
                <option value="time_asc">Oldest first</option>
                <option value="conf_desc">Confidence (desc)</option>
                <option value="conf_asc">Confidence (asc)</option>
              </select>
              <select className="selectSm" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                <option value={10}>Show 10</option>
                <option value={25}>Show 25</option>
                <option value={50}>Show 50</option>
              </select>
            </div>
            <div className="toolbarRight">
              <button
                className="btnSm primary"
                type="button"
                onClick={() => {
                  const rowsForCsv = [...filtered].reverse().map((h) => ({
                    timestamp: h.timestamp,
                    file: h.file,
                    top: { name: h.top_instrument || "-", confidence: (h.top_confidence || 0) * 100 },
                    durationS: 0,
                    frequencyHz: null,
                  }));
                  downloadText("instrunet-history.csv", toCsv(rowsForCsv), "text/csv");
                  pushToast("Download started", "Exported history as CSV.");
                }}
              >
                Export CSV
              </button>
              <button
                className="btnSm"
                type="button"
                onClick={() => {
                  downloadText("instrunet-history.json", JSON.stringify([...filtered].reverse(), null, 2), "application/json");
                  pushToast("Download started", "Exported history as JSON.");
                }}
              >
                Export JSON
              </button>
              <button className="btnSm danger" type="button" onClick={onClear}>
                Clear
              </button>
            </div>
          </div>
          <table className="table light">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Filename</th>
                <th>Top Instrument</th>
                <th>Top Confidence (%)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => (
                <tr key={`${h.timestamp}-${h.file}`}>
                  <td className="muted">{fmtTime(h.timestamp)}</td>
                  <td>{h.file}</td>
                  <td>{h.top_instrument || "-"}</td>
                  <td>{((h.top_confidence || 0) * 100).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <div className="emptyCard">
          <div style={{ fontWeight: 900, marginBottom: 6 }}>No history yet</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            Run a Live or Batch prediction to populate charts, detailed results, and exports.
          </div>
        </div>
      )}
    </div>
  );
}
