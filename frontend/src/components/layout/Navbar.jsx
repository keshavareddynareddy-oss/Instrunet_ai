import { NavLink } from "react-router-dom";
import AnimatedWaveform from "../ui/AnimatedWaveform.jsx";

function Tab({ to, label }) {
  return (
    <NavLink to={to} className={({ isActive }) => `tab ${isActive ? "active" : ""}`.trim()}>
      {label}
    </NavLink>
  );
}

export default function Navbar() {
  return (
    <div style={{ marginBottom: "20px" }}>
      <AnimatedWaveform />
      <div className="dashTitle">
        <h1>InstruNet Dashboard</h1>
        <p>Production-Level CNN Music Instrument Recognition System</p>
        <div className="tabs">
          <Tab to="/dashboard/overview" label="Model Overview" />
          <Tab to="/dashboard/live" label="Live Prediction" />
          <Tab to="/dashboard/batch" label="Batch Prediction" />
          <Tab to="/dashboard/timeline" label="Timeline" />
          <Tab to="/dashboard/history" label="Prediction History" />
        </div>
      </div>
    </div>
  );
}
