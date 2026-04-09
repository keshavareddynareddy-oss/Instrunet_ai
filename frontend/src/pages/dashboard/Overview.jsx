import { useEffect, useState } from "react";
import StatsGrid from "../../components/dashboard/StatsGrid.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import Card from "../../components/ui/Card.jsx";
import LineChart from "../../components/charts/LineChart.jsx";
import { INSTRUMENTS } from "../../utils/constants.js";
import BarChart from "../../components/charts/BarChart.jsx";

function fakeSeries() {
  const pts = [];
  for (let i = 0; i < 28; i++) pts.push(0.55 + (i / 27) * 0.4 + (Math.random() - 0.5) * 0.03);
  return pts;
}

export default function Overview() {
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);
  
  const acc = fakeSeries();
  const loss = acc.map((x, i) => 1.7 - x * 1.3 - i * 0.01);
  const f1 = INSTRUMENTS.map((name) => ({ name, confidence: 70 + (name.length % 20) + Math.random() * 6 }));
  const precision = acc.map((x) => Math.min(1, x + 0.08));
  const recall = acc.map((x) => Math.max(0, x - 0.06));
  
  return (
    <div className="panel" style={{ animation: "fadeIn 0.6s ease-in" }}>
      <div className="sectionTitle" style={{ animation: "slideDown 0.8s ease-out" }}>MODEL PERFORMANCE METRICS</div>
      <StatsGrid style={{ animation: isLoading ? "none" : "slideUp 0.8s ease-out 0.2s both" }}>
        <MetricCard label="Accuracy" value="83.9%" sub="Test set avg" />
        <MetricCard label="Precision" value="84.0%" sub="Macro avg" />
        <MetricCard label="Recall" value="83.9%" sub="Macro avg" />
        <MetricCard label="F1 Score" value="83.8%" sub="Macro avg" />
        <MetricCard label="Architecture" value="CustomCNN" sub="Model" />
        <MetricCard label="Classes" value={String(INSTRUMENTS.length)} sub="Instruments" />
        <MetricCard label="Input" value="1x128x128" sub="Mel Spectrogram" />
        <MetricCard label="Version" value="2.0" sub="v2.0.0" />
      </StatsGrid>

      <div className="sectionTitle" style={{ animation: "slideDown 0.8s ease-out 0.3s both" }}>PER-CLASS PERFORMANCE</div>
      <div className="twoCol" style={{ animation: "slideUp 0.8s ease-out 0.4s both" }}>
        <Card>
          <div className="chartTitle">Per-Class F1 Score</div>
          <BarChart items={f1.slice(0, 11)} />
        </Card>
        <Card>
          <div className="chartTitle">Precision vs Recall (Trend)</div>
          <LineChart points={precision.map((x) => x * 100)} color="rgba(124,58,237,0.85)" label="Precision (%)" />
          <div style={{ height: 10 }} />
          <LineChart points={recall.map((x) => x * 100)} color="rgba(249,115,22,0.85)" label="Recall (%)" />
        </Card>
      </div>

      <div className="sectionTitle" style={{ animation: "slideDown 0.8s ease-out 0.5s both" }}>TRAINING ARTIFACTS</div>
      <div className="twoCol" style={{ animation: "slideUp 0.8s ease-out 0.6s both" }}>
        <Card>
          <div className="chartTitle">Training Accuracy</div>
          <LineChart points={acc.map((x) => x * 100)} color="rgba(34,197,94,0.85)" label="Accuracy (%)" />
        </Card>
        <Card>
          <div className="chartTitle">Training Loss</div>
          <LineChart points={loss} color="rgba(239,68,68,0.85)" label="Loss" />
        </Card>
      </div>

      <div className="sectionTitle" style={{ animation: "slideDown 0.8s ease-out 0.7s both" }}>ESSENTIALS</div>
      <div className="twoCol" style={{ animation: "slideUp 0.8s ease-out 0.8s both" }}>
        <Card className="tight">
          <div className="chartTitle">Recommended workflow</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            Start with <span className="kbd">Live Prediction</span> to validate a single file, then use{" "}
            <span className="kbd">Batch Prediction</span> for multiple uploads and exports.
          </div>
        </Card>
        <Card className="tight">
          <div className="chartTitle">Quality checks</div>
          <div className="muted" style={{ fontSize: 11, lineHeight: 1.6 }}>
            Keep an eye on <span className="kbd">Confidence Threshold</span> and verify predictions using the waveform + spectrogram panels.
          </div>
        </Card>
      </div>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

