import { Outlet } from "react-router-dom";
import { useState } from "react";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";
import ToastHost from "../ui/ToastHost.jsx";
import Modal from "../ui/Modal.jsx";

export default function MainLayout() {
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <div className="page" style={{ paddingTop: 26 }}>
      <div className="dash">
        <Sidebar />
        <div className="main">
          <Navbar />
          <Outlet />
          <button className="help" type="button" title="Help" onClick={() => setHelpOpen(true)} />
        </div>
      </div>
      <ToastHost />
      <Modal open={helpOpen} title="Quick Help" onClose={() => setHelpOpen(false)}>
        <div className="muted" style={{ fontSize: 12, lineHeight: 1.6 }}>
          <div style={{ color: "rgba(255,255,255,0.85)", fontWeight: 800, marginBottom: 8 }}>Keyboard</div>
          <div>
            <span className="kbd">Esc</span> Close dialogs
          </div>
          <div style={{ marginTop: 12, color: "rgba(255,255,255,0.85)", fontWeight: 800, marginBottom: 8 }}>Workflow</div>
          <div>1) Create an account (or sign in)</div>
          <div>2) Use Live Prediction for single file analysis</div>
          <div>3) Use Batch Prediction for multi-file runs</div>
          <div>4) Use Timeline to see changes over time</div>
          <div>5) Check History to export CSV/JSON</div>
        </div>
      </Modal>
    </div>
  );
}
