import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Input from "../../components/ui/Input.jsx";
import Button from "../../components/ui/Button.jsx";
import { forgotPassword } from "../../services/authService.js";

export default function ForgotPassword() {
  const nav = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErr("");
    setMsg("");
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || "").trim();
    if (!email || !email.includes("@")) {
      setErr("Please enter a valid email address.");
      setIsLoading(false);
      return;
    }
    try {
      await forgotPassword(email);
      setMsg("If an account exists for this email, a reset link has been sent.");
    } catch {
      setMsg("If an account exists for this email, a reset link has been sent.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="page" style={{ animation: "fadeIn 0.6s ease-in" }}>
      <div style={{ width: "min(820px,96vw)", display: "grid", gap: 10 }}>
        <div
          style={{
            textAlign: "center",
            fontWeight: 800,
            fontSize: 28,
            background: "linear-gradient(135deg, #22d3ee, #a78bfa)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          InstruNet
        </div>
        <div className="muted" style={{ textAlign: "center", fontSize: 12 }}>
          Reset your password
        </div>

        {err ? (
          <div className="banner" role="alert">
            <span className="x" aria-hidden="true">
              x
            </span>
            {err}
          </div>
        ) : null}
        {msg ? (
          <div className="banner" role="status">
            {msg}
          </div>
        ) : null}

        <form className="chartCard" onSubmit={onSubmit}>
          <div className="fieldRow">
            <Input name="email" placeholder="Email address" autoComplete="email" disabled={isLoading} />
            <Button type="submit" disabled={isLoading} style={{ opacity: isLoading ? 0.7 : 1 }}>
              {isLoading ? "Sending..." : "Send reset link"}
            </Button>
            <div className="linkRow">
              <button type="button" onClick={() => nav("/login")} disabled={isLoading} style={{ opacity: isLoading ? 0.5 : 1 }}>
                Back to sign in
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

