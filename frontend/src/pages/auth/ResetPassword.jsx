import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Input from "../../components/ui/Input.jsx";
import Button from "../../components/ui/Button.jsx";
import { resetPassword } from "../../services/authService.js";
import { validatePassword } from "../../utils/validators.js";

export default function ResetPassword() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const token = useMemo(() => String(params.get("token") || ""), [params]);
  const [isLoading, setIsLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErr("");
    setMsg("");
    const fd = new FormData(e.currentTarget);
    const p1 = String(fd.get("password") || "");
    const p2 = String(fd.get("confirm") || "");
    const pErr = validatePassword(p1);
    if (pErr) {
      setErr(pErr);
      setIsLoading(false);
      return;
    }
    if (p1 !== p2) {
      setErr("Passwords do not match.");
      setIsLoading(false);
      return;
    }
    if (!token) {
      setErr("Missing reset token.");
      setIsLoading(false);
      return;
    }
    try {
      await resetPassword(token, p1);
      setMsg("Password updated. You can now sign in.");
      setTimeout(() => nav("/login"), 600);
    } catch {
      setErr("Invalid or expired reset link.");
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
          Choose a new password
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
            <Input name="password" placeholder="New password" type="password" autoComplete="new-password" leftIcon="lock" disabled={isLoading} />
            <Input name="confirm" placeholder="Confirm new password" type="password" autoComplete="new-password" leftIcon="lock" disabled={isLoading} />
            <Button type="submit" disabled={isLoading} style={{ opacity: isLoading ? 0.7 : 1 }}>
              {isLoading ? "Updating..." : "Update password"}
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

