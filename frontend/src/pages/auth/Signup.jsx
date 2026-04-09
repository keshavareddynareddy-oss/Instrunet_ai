import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth.js";
import Input from "../../components/ui/Input.jsx";
import Button from "../../components/ui/Button.jsx";
import { useState } from "react";
import GoogleSignInButton from "../../components/auth/GoogleSignInButton.jsx";

export default function Signup() {
  const { signup, authError } = useAuth();
  const nav = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.currentTarget);
    const ok = await signup(fd.get("username"), fd.get("email"), fd.get("password"), fd.get("confirm"));
    if (ok) {
      setTimeout(() => {
        nav("/login");
      }, 500);
    } else {
      setIsLoading(false);
    }
  };

  return (
    <div className="page" style={{ animation: "fadeIn 0.6s ease-in" }}>
      <div style={{ width: "min(820px,96vw)", display: "grid", gap: 10 }}>
        <div style={{ textAlign: "center", fontWeight: 800, fontSize: 28, background: "linear-gradient(135deg, #22d3ee, #a78bfa)", backgroundClip: "text", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", animation: "slideDown 0.8s ease-out" }}>InstruNet</div>
        <div className="muted" style={{ textAlign: "center", fontSize: 12, animation: "slideDown 0.8s ease-out 0.1s both" }}>
          AI Powered Music Instrument Recognition
        </div>
        <div style={{ textAlign: "center", marginTop: 6, fontWeight: 600, animation: "slideDown 0.8s ease-out 0.2s both" }}>Create your account</div>
        {authError ? (
          <div className="banner" role="alert" style={{ animation: "shake 0.5s ease-in-out" }}>
            <span className="x" aria-hidden="true">
              x
            </span>
            {authError}
          </div>
        ) : null}
        <form className="chartCard" onSubmit={onSubmit} style={{ animation: "slideUp 0.8s ease-out 0.3s both" }}>
          <div className="fieldRow">
            <Input name="username" placeholder="Choose username" autoComplete="username" disabled={isLoading} />
            <Input name="email" placeholder="Email address" autoComplete="email" disabled={isLoading} />
            <Input name="password" placeholder="Create password" type="password" autoComplete="new-password" leftIcon="lock" disabled={isLoading} />
            <Input name="confirm" placeholder="Confirm password" type="password" autoComplete="new-password" leftIcon="lock" disabled={isLoading} />
            <Button type="submit" disabled={isLoading} style={{ opacity: isLoading ? 0.7 : 1 }}>
              {isLoading ? "Creating Account..." : "Create Account"}
            </Button>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <GoogleSignInButton />
            </div>
            <div className="linkRow">
              Already have an account?{" "}
              <button type="button" onClick={() => nav("/login")} disabled={isLoading} style={{ opacity: isLoading ? 0.5 : 1 }}>
                Sign in
              </button>
            </div>
          </div>
        </form>
      </div>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
      `}</style>
    </div>
  );
}
