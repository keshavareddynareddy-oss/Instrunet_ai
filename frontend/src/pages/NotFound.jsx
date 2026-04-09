import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="page">
      <div className="chartCard" style={{ padding: 18, maxWidth: 560 }}>
        <div style={{ fontWeight: 900, fontSize: 18 }}>404</div>
        <div className="muted" style={{ marginTop: 6 }}>
          Page not found.
        </div>
        <div style={{ marginTop: 14 }}>
          <Link className="tab active" to="/dashboard/live">
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

