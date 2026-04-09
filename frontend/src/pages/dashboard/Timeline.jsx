import { useMemo, useState } from "react";
import FileUpload from "../../components/upload/FileUpload.jsx";
import FilePreview from "../../components/upload/FilePreview.jsx";
import Card from "../../components/ui/Card.jsx";
import Loader from "../../components/ui/Loader.jsx";
import BarChart from "../../components/charts/BarChart.jsx";
import { useApp } from "../../hooks/useApp.js";
import { analyzeTimelineBackend } from "../../services/timelineService.js";

function topForWindow(w) {
  const ins = w?.instruments || [];
  const conf = w?.confidences || [];
  if (!ins.length) return { name: "-", confidence: 0 };
  let bestI = 0;
  for (let i = 1; i < ins.length; i++) if ((conf[i] || 0) > (conf[bestI] || 0)) bestI = i;
  return { name: ins[bestI] || "-", confidence: (conf[bestI] || 0) * 100 };
}

export default function Timeline() {
  const { settings, pushToast } = useApp();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [windowSize, setWindowSize] = useState(1.0);
  const [hopSize, setHopSize] = useState(0.5);

  const onFiles = async (files) => {
    const f = files?.[0];
    if (!f) return;
    setFile(f);
    setResult(null);
    setBusy(true);
    try {
      const threshold01 = (settings.confidenceThreshold || 30) / 100;
      const r = await analyzeTimelineBackend(f, { threshold01, windowSize, hopSize });
      setResult(r);
      pushToast("Timeline ready", `Windows: ${r.total_windows || 0}`);
    } catch {
      pushToast("Timeline failed", "Could not analyze timeline. Check backend server and model.");
    } finally {
      setBusy(false);
    }
  };

  const presenceBars = useMemo(() => {
    const p = result?.instrument_presence || {};
    return Object.entries(p)
      .map(([name, stats]) => ({ name, confidence: (stats?.presence_ratio || 0) * 100 }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 10);
  }, [result]);

  const avgConfBars = useMemo(() => {
    const p = result?.instrument_presence || {};
    return Object.entries(p)
      .map(([name, stats]) => ({ name, confidence: (stats?.avg_confidence || 0) * 100 }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 10);
  }, [result]);

  const windows = useMemo(() => {
    const tl = result?.timeline || [];
    return tl.map((w) => ({ time: w.time, top: topForWindow(w) }));
  }, [result]);

  return (
    <div className="panel">
      <div className="sectionTitle">TIMELINE ANALYSIS</div>
      <div className="muted" style={{ fontSize: 11, lineHeight: 1.5, marginBottom: 10 }}>
        Upload an audio file to see which instruments are present across time windows.
      </div>

      <div className="toolbarRow" style={{ marginTop: 0 }}>
        <div className="toolbarLeft" style={{ gap: 10 }}>
          <div className="muted" style={{ fontSize: 11 }}>
            Threshold: <span className="kbd">{settings.confidenceThreshold}%</span>
          </div>
          <input
            className="inputSm"
            style={{ width: 130 }}
            type="number"
            step="0.1"
            min="0.2"
            max="5"
            value={windowSize}
            onChange={(e) => setWindowSize(Number(e.target.value))}
            placeholder="Window (s)"
          />
          <input
            className="inputSm"
            style={{ width: 130 }}
            type="number"
            step="0.1"
            min="0.1"
            max="2"
            value={hopSize}
            onChange={(e) => setHopSize(Number(e.target.value))}
            placeholder="Hop (s)"
          />
        </div>
        <div className="toolbarRight">
          <button
            className="btnSm danger"
            type="button"
            disabled={!file && !result}
            onClick={() => {
              setFile(null);
              setResult(null);
              pushToast("Reset", "Cleared timeline session.");
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <FileUpload multiple={false} onFiles={onFiles} />
      {file ? <FilePreview files={[file]} allowRemove={false} /> : null}
      {busy ? <Loader label="Analyzing timeline..." /> : null}

      {result ? (
        <>
          <div className="twoCol" style={{ marginTop: 14 }}>
            <Card>
              <div className="chartTitle">Presence Ratio (Top 10)</div>
              <BarChart items={presenceBars} />
            </Card>
            <Card>
              <div className="chartTitle">Avg Confidence (Top 10)</div>
              <BarChart items={avgConfBars} />
            </Card>
          </div>

          <div className="sectionTitle">WINDOWS</div>
          <table className="table light">
            <thead>
              <tr>
                <th>Time (s)</th>
                <th>Top Instrument</th>
                <th>Confidence (%)</th>
              </tr>
            </thead>
            <tbody>
              {windows.slice(0, 80).map((w) => (
                <tr key={`${w.time}`}>
                  <td className="muted">{w.time}</td>
                  <td>{w.top.name}</td>
                  <td>{w.top.confidence.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <div className="emptyCard" style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>Upload an audio file to begin</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            Timeline analysis runs on the backend and stores results in your history when logged in.
          </div>
        </div>
      )}
    </div>
  );
}

