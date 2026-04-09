import { useMemo } from "react";
import { useAuth } from "../../hooks/useAuth.js";
import { useApp } from "../../hooks/useApp.js";

export default function Sidebar() {
  const { logout } = useAuth();
  const { settings, setSettings } = useApp();

  const threshold = settings.confidenceThreshold;
  const maxT = settings.maxThreshold;

  const onSlider = (v) => {
    setSettings({ ...settings, confidenceThreshold: Math.max(0, Math.min(maxT, Number(v || 0))) });
  };

  const status = useMemo(
    () => [
      ["Model:", "Loaded", true],
      ["Arch:", "Custom CNN", false],
      ["Accuracy:", `${maxT}%`, false],
      ["Classes:", "11", false],
    ],
    [maxT],
  );

  return (
    <div className="side">
      <div>
        <div className="sideBrand" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <div className="note" />
          <div>
            <div style={{ fontWeight: 800 }}>InstruNet</div>
            <span style={{ display: "block", fontSize: 11, marginTop: 2, color: "rgba(255,255,255,0.44)" }}>
              AI Music Instrument Recognition
            </span>
          </div>
        </div>

        <div className="sideSectionTitle">
          <span className="gear" />
          Settings
        </div>
        <div className="sliderWrap">
          <div className="sliderLabel">Confidence Threshold (%)</div>
          <div className="sliderRow">
            <div className="min">{threshold}</div>
            <input type="range" min="0" max={maxT} value={threshold} onChange={(e) => onSlider(e.target.value)} />
            <div className="max">{maxT}</div>
          </div>
        </div>

        <div className="statusCard">
          <div className="statusTitle">SYSTEM STATUS</div>
          <div className="kv">
            {status.map(([k, v, green]) => (
              <div key={k} style={{ display: "contents" }}>
                <div className="k">{k}</div>
                <div className={`v ${green ? "green" : ""}`.trim()}>{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <button className="logout" onClick={logout} type="button">
        Logout
      </button>
    </div>
  );
}

