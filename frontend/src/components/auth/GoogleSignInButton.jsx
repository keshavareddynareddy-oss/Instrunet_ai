import { useState } from "react";
import { useAuth } from "../../hooks/useAuth.js";
import { signInWithGooglePopup } from "../../services/firebase.js";

export default function GoogleSignInButton() {
  const { loginWithGoogle, setAuthError } = useAuth();
  const [loading, setLoading] = useState(false);

  async function onGoogleClick() {
    if (loading) return;
    setLoading(true);
    setAuthError?.("");

    try {
      const credential = await signInWithGooglePopup();
      await loginWithGoogle(credential);
    } catch {
      setAuthError?.("Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button className="btnSm" type="button" onClick={onGoogleClick} disabled={loading}>
      {loading ? "Signing in with Google..." : "Continue with Google"}
    </button>
  );
}

