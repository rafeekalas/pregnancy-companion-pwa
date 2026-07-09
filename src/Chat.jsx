import React, { useState, useRef, useEffect } from "react";
import { Send, Sparkles, AlertTriangle } from "lucide-react";

// Use the deployed server URL here, or override it with an environment variable.
const API_BASE = import.meta.env.VITE_CHAT_API_URL || "https://pregnancy-companion-pwa.onrender.com";
const CHAT_TARGET = API_BASE;

export default function Chat({ week }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi — I'm here if you want to talk through anything about how you're feeling, or ask a general question. I'm not a replacement for your doctor, but I'm happy to help you think things through. 💛" },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;

    const newHistory = [...messages, { role: "user", content: text }];
    setMessages(newHistory);
    setInput("");
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: newHistory.map((m) => ({ role: m.role, content: m.content })),
          context: { week },
        }),
      });
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError("Couldn't reach the assistant. Is the chat server running?");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{
        background: "#FBF1EC", border: "1px solid #F0D9CF", borderRadius: 14,
        padding: "10px 12px", display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 12,
      }}>
        <AlertTriangle size={14} color="#B96A5A" style={{ marginTop: 2, flexShrink: 0 }} />
        <p style={{ margin: 0, fontSize: 12, color: "#7A4A3E", lineHeight: 1.5 }}>
          This assistant can't diagnose or prescribe. For anything about your symptoms or medication, always check with your doctor.
        </p>
      </div>

      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingBottom: 8 }}>
        <div style={{ padding: "6px 12px", border: "1px solid #E5D9D2", borderRadius: 14, marginBottom: 10, fontSize: 12, color: "#5E4A3A", background: "#FCF4EE" }}>
          Chat backend: {CHAT_TARGET}
        </div>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              alignSelf: m.role === "user" ? "flex-end" : "flex-start",
              maxWidth: "85%",
              background: m.role === "user" ? "#6B4C57" : "#FFFFFF",
              color: m.role === "user" ? "#fff" : "#3A2E30",
              border: m.role === "user" ? "none" : "1px solid #F0E8E3",
              borderRadius: 16,
              padding: "10px 14px",
              fontSize: 14.5,
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
            }}
          >
            {m.content}
          </div>
        ))}
        {busy && (
          <div style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6, color: "#B8A79C", fontSize: 13 }}>
            <Sparkles size={14} /> thinking…
          </div>
        )}
        {error && (
          <div style={{ alignSelf: "flex-start", color: "#B96A5A", fontSize: 12.5 }}>{error}</div>
        )}
        <div ref={scrollRef} />
      </div>

      <div style={{ display: "flex", gap: 8, paddingTop: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask something…"
          style={{
            flex: 1, padding: "12px 14px", borderRadius: 20, border: "1px solid #E5D9D2",
            fontSize: 14.5, outline: "none",
          }}
        />
        <button
          onClick={send}
          disabled={busy}
          style={{
            width: 44, height: 44, borderRadius: "50%", border: "none",
            background: "#6B4C57", color: "#fff", display: "flex",
            alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
          }}
          aria-label="Send"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
