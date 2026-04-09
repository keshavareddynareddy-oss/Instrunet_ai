import { useEffect, useMemo, useState } from "react";
import FileUpload from "../../components/upload/FileUpload.jsx";
import FilePreview from "../../components/upload/FilePreview.jsx";
import ResultCard from "../../components/dashboard/ResultCard.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import BarChart from "../../components/charts/BarChart.jsx";
import WaveformChart from "../../components/charts/WaveformChart.jsx";
import SpectrogramChart from "../../components/charts/SpectrogramChart.jsx";
import PredictionList from "../../components/dashboard/PredictionList.jsx";
import Loader from "../../components/ui/Loader.jsx";
import { useApp } from "../../hooks/useApp.js";
import { usePrediction } from "../../hooks/usePrediction.js";
import { toCsv } from "../../services/predictionService.js";

export default function LivePrediction() {
  const { settings, addHistory, pushToast } = useApp();
  const { busy, result, run } = usePrediction();
  const [audioUrl, setAudioUrl] = useState("");
  const [file, setFile] = useState(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const onFiles = async (files) => {
    const f = files?.[0];
    if (!f) return;
    setFile(f);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(URL.createObjectURL(f));
    const r = await run(f, (settings.confidenceThreshold || 0) / 100);
    addHistory({ ...r, source: "live" });
    pushToast("Prediction ready", `Top: ${r.top?.name || "-"} (${(r.top?.confidence || 0).toFixed(2)}%)`);
  };

  const predictions = result?.predictions ?? [];
  const top = predictions[0];

  const bars = useMemo(() => predictions.slice(0, 11).map((p) => ({ name: p.name, confidence: p.confidence })), [predictions]);

  return (
    <div className="panel">
      <div className="sectionTitle">UPLOAD AUDIO FOR PREDICTION</div>
      <div className="toolbarRow" style={{ marginTop: 0 }}>
        <div className="toolbarLeft">
          <div className="muted" style={{ fontSize: 11 }}>
            Threshold: <span className="kbd">{settings.confidenceThreshold}%</span>
          </div>
        </div>
        <div className="toolbarRight">
          <button
            className="btnSm"
            type="button"
            disabled={!result}
            onClick={() => {
              if (!result) return;
              const row = [{ ...result, source: "live" }];
              const blob = new Blob([toCsv(row)], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "instrunet-live-result.csv";
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
              pushToast("Download started", "Exported live result as CSV.");
            }}
          >
            Export CSV
          </button>
          <button
            className="btnSm primary"
            type="button"
            disabled={!result}
            onClick={() => {
              if (!result) return;
              const blob = new Blob([JSON.stringify({ ...result, source: "live" }, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "instrunet-live-result.json";
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
              pushToast("Download started", "Exported live result as JSON.");
            }}
          >
            Export JSON
          </button>
          <button
            className="btnSm danger"
            type="button"
            disabled={!file && !audioUrl && !result}
            onClick={() => {
              setFile(null);
              if (audioUrl) URL.revokeObjectURL(audioUrl);
              setAudioUrl("");
              pushToast("Reset", "Cleared the current live session.");
            }}
          >
            Reset
          </button>
        </div>
      </div>
      <FileUpload multiple={false} onFiles={onFiles} />

      {file ? <FilePreview files={[file]} allowRemove={false} /> : null}
      {audioUrl ? <audio className="audioPlayer" controls src={audioUrl} /> : null}
      {busy ? <Loader label="Running prediction..." /> : null}

      {top ? (
        <>
          <ResultCard top={top} />
          <div className="cards3">
            <MetricCard label="File" value={file?.name?.split(".").slice(0, -1).join(".") || file?.name || "-"} sub="uploaded" />
            <MetricCard label="Duration" value={`${(result.durationS || 0).toFixed(2)}s`} sub="audio" />
            <MetricCard label="Frequency" value={result.frequencyHz ? String(result.frequencyHz) : "-"} sub="hertz" />
          </div>

          <div className="sectionTitle">AUDIO ANALYSIS</div>
          <div className="twoCol">
            <div className="chartCard">
              <div className="chartTitle">Waveform</div>
              <WaveformChart peaks={result.analysis?.waveform} />
            </div>
            <div className="chartCard">
              <div className="chartTitle">Mel Spectrogram</div>
              <SpectrogramChart spec={result.analysis?.spectrogram} />
            </div>
          </div>

          <div className="sectionTitle">PREDICTION RESULTS</div>
          <div className="barsWrap">
            <div className="chartCard">
              <div className="chartTitle">All Predictions</div>
              <BarChart items={bars} />
            </div>
            <PredictionList items={predictions} threshold={settings.confidenceThreshold} />
          </div>
        </>
      ) : (
        <div className="emptyCard" style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>Upload an audio file to begin</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            You'll get waveform + spectrogram analysis, top instrument detection, and a full prediction breakdown.
          </div>
        </div>
      )}
    </div>
  );
}
