import React, { useState } from "react";
import { supabase } from "./supabaseClient.js";
import { Mail, Moon } from "lucide-react";

export default function Auth({ onLoggedIn }) {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [stage, setStage] = useState("email"); // "email" | "otp"
  const [status, setStatus] = useState(null); // { type: "error"|"info", text }
  const [busy, setBusy] = useState(false);

  const sendCode = async () => {
    if (!email.trim()) return;
    setBusy(true);
    setStatus(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setBusy(false);
    if (error) {
      setStatus({ type: "error", text: error.message });
    } else {
      setStage("otp");
      setStatus({ type: "info", text: `Code sent to ${email}. Check your inbox.` });
    }
  };

  const verifyCode = async () => {
    if (!otp.trim()) return;
    setBusy(true);
    setStatus(null);
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otp.trim(),
      type: "email",
    });
    setBusy(false);
    if (error) {
      setStatus({ type: "error", text: error.message });
    } else if (data?.session) {
      onLoggedIn(data.session);
    }
  };

  const continueAsGuest = async () => {
    setBusy(true);
    setStatus(null);
    const { error } = await supabase.auth.signInAnonymously();
    setBusy(false);
    if (error) setStatus({ type: "error", text: error.message });
    // onLoggedIn isn't called here — onAuthStateChange in main.jsx picks up
    // the new session automatically once signInAnonymously succeeds.
  };

  return (
    <div style={{
      fontFamily: "ui-sans-serif, sans-serif", background: "#FAF6F2", minHeight: "100vh",
      display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
    }}>
      <div style={{
        width: "100%", maxWidth: 360, background: "#fff", borderRadius: 18, padding: 28,
        border: "1px solid #F0E8E3", boxShadow: "0 6px 20px rgba(60,40,40,0.06)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <Moon size={18} color="#C98A7D" />
          <span style={{ fontSize: 13, color: "#A98F84", fontWeight: 600, letterSpacing: 0.3 }}>
            PREGNANCY COMPANION
          </span>
        </div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 22, margin: "0 0 18px", color: "#3A2E30" }}>
          {stage === "email" ? "Sign in" : "Enter your code"}
        </h1>

        {stage === "email" ? (
          <>
            <label style={{ fontSize: 12.5, color: "#8C7A72", fontWeight: 600 }}>Email</label>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, marginBottom: 14 }}>
              <Mail size={16} color="#B8A79C" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={{ flex: 1, padding: "10px 0", border: "none", borderBottom: "1.5px solid #E5D9D2", fontSize: 15, outline: "none" }}
              />
            </div>
            <button onClick={sendCode} disabled={busy} style={btnStyle}>
              {busy ? "Sending…" : "Send code"}
            </button>
          </>
        ) : (
          <>
            <label style={{ fontSize: 12.5, color: "#8C7A72", fontWeight: 600 }}>6-digit code</label>
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              style={{ width: "100%", padding: "10px 0", border: "none", borderBottom: "1.5px solid #E5D9D2", fontSize: 18, letterSpacing: 4, outline: "none", marginTop: 6, marginBottom: 14 }}
            />
            <button onClick={verifyCode} disabled={busy} style={btnStyle}>
              {busy ? "Verifying…" : "Verify & sign in"}
            </button>
            <button
              onClick={() => { setStage("email"); setStatus(null); }}
              style={{ ...btnStyle, background: "transparent", color: "#8C7A72", marginTop: 8 }}
            >
              Use a different email
            </button>
          </>
        )}

        {status && (
          <p style={{
            marginTop: 14, fontSize: 12.5, lineHeight: 1.5,
            color: status.type === "error" ? "#B96A5A" : "#7C9473",
          }}>
            {status.text}
          </p>
        )}

        <div style={{ borderTop: "1px solid #F0E8E3", marginTop: 18, paddingTop: 14, textAlign: "center" }}>
          <button
            onClick={continueAsGuest}
            disabled={busy}
            style={{ background: "none", border: "none", color: "#8C7A72", fontSize: 12.5, cursor: "pointer", textDecoration: "underline" }}
          >
            Skip for now — test as guest
          </button>
          <p style={{ fontSize: 11, color: "#B8A79C", marginTop: 6, lineHeight: 1.4 }}>
            No email needed. Your data still syncs, but won't be recoverable if you sign out or switch devices — good for testing, not for real use yet.
          </p>
        </div>
      </div>
    </div>
  );
}

const btnStyle = {
  width: "100%", padding: "12px 14px", borderRadius: 10, border: "none",
  fontSize: 14.5, fontWeight: 600, cursor: "pointer", background: "#6B4C57", color: "#fff",
};
