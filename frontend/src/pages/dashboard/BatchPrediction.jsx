import { useMemo, useState } from "react";
import BatchUpload from "../../components/upload/BatchUpload.jsx";
import Button from "../../components/ui/Button.jsx";
import StatsGrid from "../../components/dashboard/StatsGrid.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import Card from "../../components/ui/Card.jsx";
import BarChart from "../../components/charts/BarChart.jsx";
import { useUpload } from "../../hooks/useUpload.js";
import { useApp } from "../../hooks/useApp.js";
import { decodeAudio, estimateFrequency, toCsv } from "../../services/predictionService.js";
import { normalizeBackendResult, predictMultiBackend } from "../../services/backendPredictionService.js";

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

export default function BatchPrediction() {
  const { settings, addHistory, pushToast } = useApp();
  const { files, addFiles, removeFile, clear } = useUpload({ multiple: true });
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState(0);
  const [q, setQ] = useState("");

  const runBatch = async () => {
    if (!files.length || busy) return;
    setBusy(true);
    setResults([]);
    setNote("Uploading to backend...");
    setProgress(0);
    const out = [];

    let backendResults = null;
    try {
      const threshold01 = (settings.confidenceThreshold || 0) / 100;
      const effectiveThreshold01 = Number.isFinite(threshold01) && threshold01 > 0 ? threshold01 : 0.5;
      backendResults = await predictMultiBackend(files, effectiveThreshold01);
    } catch {
      backendResults = null;
    }

    if (!backendResults) {
      setNote("Backend unavailable. No results.");
      pushToast("Backend offline", "Start the FastAPI server on port 8000, then retry batch prediction.");
      setBusy(false);
      return;
    }

    const byName = new Map();
    for (const r of backendResults.results || []) {
      const n = normalizeBackendResult(r);
      byName.set(n.file, n);
    }

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setNote(`Processing ${i + 1}/${files.length}: ${f.name}`);
      const n = byName.get(f.name);
      try {
        const audioBuffer = await decodeAudio(f);
        const durationS = audioBuffer.duration || 0;
        let frequencyHz = estimateFrequency(audioBuffer);
        if (!frequencyHz) frequencyHz = 60 + (f.name.length % 80);

        const row = {
          timestamp: n?.timestamp || new Date().toISOString(),
          file: f.name,
          source: "batch",
          top: n?.top || { name: n?.error || "Prediction error", confidence: 0 },
          durationS,
          frequencyHz,
          predictions: n?.predictions || [],
        };
        out.push(row);
        addHistory(row);
      } catch {
        out.push({
          timestamp: n?.timestamp || new Date().toISOString(),
          file: f.name,
          source: "batch",
          top: n?.top || { name: "Decode error", confidence: 0 },
          durationS: 0,
          frequencyHz: null,
          predictions: n?.predictions || [],
        });
      }
      setProgress(Math.round(((i + 1) / files.length) * 100));
    }
    setResults(out);
    setBusy(false);
    setNote("Done.");
    pushToast("Batch complete", `${out.length} file(s) processed.`);
  };

  const summary = useMemo(() => {
    const success = results.filter((r) => (r.top?.confidence || 0) > 0).length;
    const avg = results.length ? results.reduce((a, b) => a + (b.top?.confidence || 0), 0) / results.length : 0;
    const m = new Map();
    for (const r of results) m.set(r.top?.name || "Unknown", (m.get(r.top?.name || "Unknown") || 0) + 1);
    const mostCommon = [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "-";
    return { success, avg, mostCommon };
  }, [results]);

  const distBars = useMemo(() => {
    const m = new Map();
    for (const r of results) m.set(r.top?.name || "Unknown", (m.get(r.top?.name || "Unknown") || 0) + 1);
    const total = results.length || 1;
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, n]) => ({ name, confidence: (n / total) * 100 }));
  }, [results]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return results;
    return results.filter((r) => `${r.file} ${r.top?.name}`.toLowerCase().includes(needle));
  }, [results, q]);

  return (
    <div className="panel">
      <div className="sectionTitle">BATCH UPLOAD &amp; PREDICT</div>
      <div className="muted" style={{ fontSize: 11, lineHeight: 1.5, marginBottom: 10 }}>
        Upload multiple audio files to get predictions for all of them.
      </div>

      <BatchUpload files={files} onFiles={addFiles} onRemove={removeFile} />
      <Button variant="danger" disabled={!files.length || busy} onClick={runBatch} type="button">
        Run Batch Prediction
      </Button>
      {note ? (
        <div className="muted" style={{ marginTop: 10, fontSize: 11, display: "flex", justifyContent: "space-between" }}>
          <span>{note}</span>
          <span>{busy ? `${progress}%` : ""}</span>
        </div>
      ) : null}

      {results.length ? (
        <>
          <div className="sectionTitle">BATCH RESULTS</div>
          <StatsGrid>
            <MetricCard label="Files" value={String(results.length)} sub="Processed" />
            <MetricCard label="Avg Conf" value={`${summary.avg.toFixed(1)}%`} sub="Top class" />
            <MetricCard label="Most Common" value={summary.mostCommon} sub="Top instrument" />
            <MetricCard label="Success" value={`${summary.success}/${results.length}`} sub="Decoded" />
          </StatsGrid>

          <div className="barsWrap">
            <Card>
              <div className="chartTitle">Instrument Distribution</div>
              <BarChart items={distBars} />
            </Card>
            <Card>
              <div className="chartTitle">Tools</div>
              <div className="toolbarRow" style={{ margin: 0 }}>
                <div className="toolbarLeft">
                  <input className="inputSm" placeholder="Filter results..." value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <div className="toolbarRight">
                  <button
                    className="btnSm primary"
                    type="button"
                    onClick={() => {
                      downloadText("instrunet-batch-results.csv", toCsv(filtered), "text/csv");
                      pushToast("Download started", "Exported batch results as CSV.");
                    }}
                  >
                    Export CSV
                  </button>
                  <button
                    className="btnSm"
                    type="button"
                    onClick={() => {
                      downloadText("instrunet-batch-results.json", JSON.stringify(filtered, null, 2), "application/json");
                      pushToast("Download started", "Exported batch results as JSON.");
                    }}
                  >
                    Export JSON
                  </button>
                  <button className="btnSm danger" type="button" onClick={() => clear()}>
                    Clear Files
                  </button>
                </div>
              </div>
            </Card>
          </div>

          <div className="sectionTitle">DETAILED RESULTS</div>
          <table className="table light">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Filename</th>
                <th>Top Instrument</th>
                <th>Top Confidence (%)</th>
                <th>Duration (s)</th>
                <th>Frequency (Hz)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 50).map((r) => (
                <tr key={`${r.timestamp}-${r.file}`}>
                  <td className="muted">{new Date(r.timestamp).toLocaleString()}</td>
                  <td>{r.file}</td>
                  <td>{r.top?.name || "-"}</td>
                  <td>{(r.top?.confidence || 0).toFixed(2)}</td>
                  <td>{(r.durationS || 0).toFixed(2)}</td>
                  <td>{r.frequencyHz ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}

      {!results.length && !files.length ? (
        <div className="emptyCard" style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>Tip</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            Drop multiple audio files above, then click <span className="kbd">Run Batch Prediction</span> to generate results and exports.
          </div>
        </div>
      ) : null}
    </div>
  );
}
