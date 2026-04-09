export default function Loader({ label = "Processing..." }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
      <span className="muted">{label}</span>
    </div>
  );
}

