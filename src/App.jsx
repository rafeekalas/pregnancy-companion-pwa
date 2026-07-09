import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Heart, Pill, Utensils, NotebookPen, Moon, Sun,
  AlertTriangle, Plus, X, Smile, Meh, Frown, Clock, Check, Bell, BellOff, MessageCircle
} from "lucide-react";
import Chat from "./Chat.jsx";
import { getItem, setItem } from "./db.js";
import * as notify from "./notifications.js";
import { pushState, pullAllState } from "./sync.js";
import { supabase } from "./supabaseClient.js";

// ---------- Content data ----------

const WEEK_INFO = (week) => {
  const trimester = week <= 13 ? 1 : week <= 27 ? 2 : 3;
  const babySize = [
    "a poppy seed","a sesame seed","a lentil","a blueberry","a raspberry",
    "a grape","a kumquat","a fig","a lime","a plum","a peach","a lemon",
    "an apple","a peapod","an avocado","a bell pepper","a pomegranate",
    "a mango","a banana","a cantaloupe","a papaya","a coconut","a squash",
    "a cauliflower","a cabbage lettuce","a head of lettuce","a scallion... a rutabaga",
    "a cauliflower head","an eggplant","a butternut squash","a large cabbage",
    "a coconut","a jicama","a pineapple","a honeydew melon","a head of romaine",
    "a bunch of Swiss chard","a leek","a small pumpkin","a small watermelon","a watermelon"
  ][Math.min(week - 1, 39)];
  const focus = trimester === 1
    ? "Baby's organs are forming. Rest when you need to — fatigue and nausea are common and usually ease by week 13."
    : trimester === 2
    ? "Often called the 'golden window' — energy tends to pick up. You may start feeling movement around week 18–20."
    : "Baby is growing fast and getting ready for birth. Braxton Hicks contractions and shortness of breath are common.";
  return { trimester, babySize, focus };
};

const REDFLAGS = [
  "Vaginal bleeding, any amount",
  "Severe or persistent headache",
  "Sudden swelling of face, hands, or feet",
  "Blurred vision or seeing spots",
  "Reduced or no fetal movement",
  "Fever over 100.4°F (38°C)",
  "Severe abdominal pain",
  "Fluid leaking or gush of fluid",
];

const DIET_TIPS = {
  1: ["Folate-rich foods: lentils, spinach, fortified cereal", "Small frequent meals help with nausea", "Ginger tea can ease morning sickness", "Avoid unpasteurized cheese & raw fish"],
  2: ["Iron-rich foods: red meat, beans, dark leafy greens", "Calcium: dairy, fortified plant milk, tofu", "Stay hydrated — aim for steady water intake", "Fiber to help with constipation: whole grains, fruit"],
  3: ["Protein for baby's growth: eggs, fish, legumes", "Smaller meals — less room means less comfort with large plates", "Omega-3s support brain development: salmon, walnuts, chia", "Limit caffeine and salty processed food"],
};

const MOODS = [
  { key: "good", label: "Good", icon: Smile, color: "#7C9473" },
  { key: "okay", label: "Okay", icon: Meh, color: "#C9A24B" },
  { key: "tough", label: "Tough", icon: Frown, color: "#B96A5A" },
];

// ---------- Small UI atoms ----------

function Chip({ children }) {
  return (
    <span style={{
      fontSize: 12, padding: "4px 10px", borderRadius: 999,
      background: "#EFE6E1", color: "#6B4C57", fontWeight: 600,
      letterSpacing: 0.2,
    }}>{children}</span>
  );
}

function Card({ children, style }) {
  return (
    <div style={{
      background: "#FFFFFF", borderRadius: 18, padding: 18,
      boxShadow: "0 1px 2px rgba(60,40,40,0.06), 0 6px 20px rgba(60,40,40,0.05)",
      border: "1px solid #F0E8E3",
      ...style,
    }}>{children}</div>
  );
}

// Signature element: a gentle arcing "growth path" from week 1 to 40,
// like a rising moon's path across the sky, with a soft marker for "today".
function GrowthArc({ week }) {
  const total = 40;
  const pct = Math.min(week / total, 1);
  const width = 320, height = 130;
  const startX = 20, endX = width - 20, midY = 110, topY = 20;

  const arcPoint = (t) => {
    const x = startX + (endX - startX) * t;
    const y = midY - Math.sin(Math.PI * t) * (midY - topY);
    return { x, y };
  };

  const pathD = useMemo(() => {
    const steps = 40;
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const { x, y } = arcPoint(t);
      d += (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1) + " ";
    }
    return d;
  }, []);

  const marker = arcPoint(pct);

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ display: "block" }}>
      <path d={pathD} fill="none" stroke="#EADBD3" strokeWidth="3" strokeLinecap="round" />
      <path
        d={pathD}
        fill="none"
        stroke="#C98A7D"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1000"
        strokeDashoffset={1000 - 1000 * pct}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
      {/* Trimester markers */}
      {[13 / 40, 27 / 40].map((t, i) => {
        const p = arcPoint(t);
        return <circle key={i} cx={p.x} cy={p.y} r="3" fill="#B8A79C" />;
      })}
      <circle cx={marker.x} cy={marker.y} r="9" fill="#6B4C57" />
      <circle cx={marker.x} cy={marker.y} r="9" fill="none" stroke="#fff" strokeWidth="2.5" />
      <text x={startX} y={height - 4} fontSize="11" fill="#9C8B82" fontFamily="ui-sans-serif, system-ui">Week 1</text>
      <text x={endX} y={height - 4} fontSize="11" fill="#9C8B82" textAnchor="end" fontFamily="ui-sans-serif, system-ui">Week 40</text>
    </svg>
  );
}

// ---------- Main App ----------

export default function App({ session }) {
  const userId = session?.user?.id;
  const [tab, setTab] = useState("today");
  const [week, setWeek] = useState(22);
  const { trimester, babySize, focus } = WEEK_INFO(week);

  const [moodLog, setMoodLog] = useState([
    { day: "Mon", mood: "okay" }, { day: "Tue", mood: "good" }, { day: "Wed", mood: "tough" },
  ]);
  const [meds, setMeds] = useState([
    { id: 1, name: "Prenatal vitamin", dose: "1 tablet", time: "8:00 AM", taken: true },
    { id: 2, name: "Iron supplement", dose: "27 mg", time: "1:00 PM", taken: false },
  ]);
  const [newMed, setNewMed] = useState({ name: "", dose: "", time: "" });
  const [showAddMed, setShowAddMed] = useState(false);

  // Step 5: load persisted data — try the server first (so it's the same
  // across devices), falling back to the local on-device copy if offline.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      const remote = userId ? await pullAllState(userId) : {};

      const [localWeek, localMoodLog, localMeds] = await Promise.all([
        getItem("week", 22),
        getItem("moodLog", moodLog),
        getItem("meds", meds),
      ]);

      setWeek(remote.week ?? localWeek);
      setMoodLog(remote.moodLog ?? localMoodLog);
      setMeds(remote.meds ?? localMeds);
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setItem("week", week);
    pushState(userId, "week", week);
  }, [week, loaded]);

  useEffect(() => {
    if (!loaded) return;
    setItem("moodLog", moodLog);
    pushState(userId, "moodLog", moodLog);
  }, [moodLog, loaded]);

  useEffect(() => {
    if (!loaded) return;
    setItem("meds", meds);
    pushState(userId, "meds", meds);
  }, [meds, loaded]);

  // Step 4: reminder notifications.
  const [notifPermission, setNotifPermission] = useState(
    notify.isSupported() ? notify.permissionStatus() : "unsupported"
  );

  const enableReminders = async () => {
    const result = await notify.requestPermission();
    setNotifPermission(result);
  };

  // (Re)schedule reminders whenever meds change or permission is granted.
  useEffect(() => {
    if (loaded && notifPermission === "granted") {
      notify.scheduleReminders(meds);
    }
    return () => notify.clearAllReminders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meds, notifPermission, loaded]);

  const logMood = (key) => {
    const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    const today = days[new Date().getDay()];
    setMoodLog((prev) => {
      const others = prev.filter((m) => m.day !== today);
      return [...others, { day: today, mood: key }].slice(-7);
    });
  };

  const toggleMed = (id) => {
    setMeds((prev) => prev.map((m) => (m.id === id ? { ...m, taken: !m.taken } : m)));
  };

  const addMed = () => {
    if (!newMed.name.trim()) return;
    setMeds((prev) => [...prev, { id: Date.now(), ...newMed, taken: false }]);
    setNewMed({ name: "", dose: "", time: "" });
    setShowAddMed(false);
  };

  const removeMed = (id) => setMeds((prev) => prev.filter((m) => m.id !== id));

  const tabs = [
    { key: "today", label: "Today", icon: Sun },
    { key: "diet", label: "Diet", icon: Utensils },
    { key: "meds", label: "Meds", icon: Pill },
    { key: "diary", label: "Diary", icon: NotebookPen },
    { key: "ask", label: "Ask", icon: MessageCircle },
  ];

  if (!loaded) {
    return (
      <div style={{
        fontFamily: "ui-sans-serif, sans-serif", background: "#FAF6F2", minHeight: "100vh",
        display: "flex", alignItems: "center", justifyContent: "center", color: "#A8988F",
      }}>
        Loading your data…
      </div>
    );
  }

  return (
    <div style={{
      fontFamily: "ui-sans-serif, -apple-system, 'Segoe UI', Roboto, sans-serif",
      background: "#FAF6F2", minHeight: "100vh", display: "flex", justifyContent: "center",
    }}>
      <div style={{ width: "100%", maxWidth: 420, minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative" }}>

        {/* Header */}
        <div style={{ padding: "28px 20px 14px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <Moon size={18} color="#C98A7D" />
              <span style={{ fontSize: 13, color: "#A98F84", fontWeight: 600, letterSpacing: 0.3 }}>
                TRIMESTER {trimester}
              </span>
            </div>
            <h1 style={{
              fontFamily: "Georgia, 'Iowan Old Style', serif", fontSize: 28, margin: 0,
              color: "#3A2E30", fontWeight: 500,
            }}>
              Week {week}
            </h1>
            <p style={{ margin: "4px 0 0", color: "#8C7A72", fontSize: 14 }}>
              Your baby is about the size of {babySize}.
            </p>
          </div>
          <button
            onClick={() => supabase.auth.signOut()}
            style={{
              fontSize: 12, color: "#B8A79C", background: "none", border: "none",
              cursor: "pointer", padding: 4, marginTop: 2,
            }}
          >
            Sign out
          </button>
        </div>

        {/* Growth arc + week slider */}
        <div style={{ padding: "0 20px 8px" }}>
          <Card>
            <GrowthArc week={week} />
            <input
              type="range" min="1" max="40" value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
              style={{ width: "100%", marginTop: 4, accentColor: "#C98A7D" }}
              aria-label="Select pregnancy week"
            />
          </Card>
        </div>

        {/* Tab content */}
        <div style={{ flex: 1, padding: "8px 20px 100px", overflowY: "auto" }}>
          {tab === "today" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Card>
                <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  <Chip>This week</Chip>
                </div>
                <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, color: "#3A2E30" }}>{focus}</p>
              </Card>

              <Card>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <Heart size={16} color="#B96A5A" />
                  <strong style={{ fontSize: 14, color: "#3A2E30" }}>How are you feeling right now?</strong>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  {MOODS.map(({ key, label, icon: Icon, color }) => (
                    <button
                      key={key}
                      onClick={() => logMood(key)}
                      style={{
                        flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                        padding: "12px 6px", borderRadius: 14, border: "1.5px solid #F0E8E3",
                        background: "#FDFBF9", cursor: "pointer",
                      }}
                    >
                      <Icon size={22} color={color} />
                      <span style={{ fontSize: 12, color: "#6B5A54", fontWeight: 600 }}>{label}</span>
                    </button>
                  ))}
                </div>
              </Card>

              <Card style={{ background: "#FBF1EC", border: "1px solid #F0D9CF" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <AlertTriangle size={16} color="#B96A5A" />
                  <strong style={{ fontSize: 14, color: "#7A3B2E" }}>Call your doctor right away if you notice:</strong>
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: "#7A4A3E", lineHeight: 1.7 }}>
                  {REDFLAGS.slice(0, 4).map((f) => <li key={f}>{f}</li>)}
                </ul>
              </Card>

              <p style={{ fontSize: 11.5, color: "#A8988F", textAlign: "center", margin: "4px 0 0", lineHeight: 1.5 }}>
                This app is a companion, not a substitute for your OB/GYN. Always follow your own doctor's guidance.
              </p>
            </div>
          )}

          {tab === "diet" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Card>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <Utensils size={16} color="#7C9473" />
                  <strong style={{ fontSize: 14, color: "#3A2E30" }}>Trimester {trimester} nutrition focus</strong>
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, color: "#4A3E3A", lineHeight: 1.8 }}>
                  {DIET_TIPS[trimester].map((t) => <li key={t}>{t}</li>)}
                </ul>
              </Card>
              <Card style={{ background: "#F3F5EE", border: "1px solid #E3E8D6" }}>
                <strong style={{ fontSize: 13, color: "#5A6B4A" }}>Generally best to avoid</strong>
                <p style={{ margin: "6px 0 0", fontSize: 13.5, color: "#4F5C42", lineHeight: 1.7 }}>
                  Raw or undercooked meat/eggs, unpasteurized dairy, high-mercury fish (swordfish, king mackerel), alcohol, and excess caffeine (keep under ~200mg/day).
                </p>
              </Card>
              <p style={{ fontSize: 11.5, color: "#A8988F", textAlign: "center", margin: "4px 0 0" }}>
                General guidance only — ask your doctor about a plan tailored to you, especially with any condition like gestational diabetes.
              </p>
            </div>
          )}

          {tab === "meds" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {notifPermission !== "granted" && (
                <Card style={{ background: "#F3F0EC", border: "1px solid #E5D9D2", display: "flex", alignItems: "center", gap: 10 }}>
                  <Bell size={18} color="#6B4C57" style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: "#3A2E30" }}>Get reminded to take your meds</div>
                    <div style={{ fontSize: 12, color: "#8C7A72", marginTop: 2 }}>
                      {notifPermission === "denied"
                        ? "Notifications are blocked — enable them in your browser/phone settings to use reminders."
                        : "Turn on notifications so you don't have to remember to check."}
                    </div>
                  </div>
                  {notifPermission !== "denied" && (
                    <button
                      onClick={enableReminders}
                      style={{ ...btnStyle, background: "#6B4C57", color: "#fff", whiteSpace: "nowrap" }}
                    >
                      Enable
                    </button>
                  )}
                </Card>
              )}
              {notifPermission === "granted" && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "#7C9473", fontWeight: 600, padding: "0 4px" }}>
                  <Bell size={14} /> Reminders are on
                </div>
              )}
              {meds.map((m) => (
                <Card key={m.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: 14 }}>
                  <button
                    onClick={() => toggleMed(m.id)}
                    style={{
                      width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
                      border: m.taken ? "none" : "2px solid #E0D2CB",
                      background: m.taken ? "#7C9473" : "#fff",
                      display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                    }}
                    aria-label={m.taken ? "Mark as not taken" : "Mark as taken"}
                  >
                    {m.taken && <Check size={16} color="#fff" />}
                  </button>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: "#3A2E30", textDecoration: m.taken ? "line-through" : "none", opacity: m.taken ? 0.55 : 1 }}>
                      {m.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#9C8B82", display: "flex", gap: 8, marginTop: 2 }}>
                      <span>{m.dose}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 3 }}><Clock size={11} />{m.time}</span>
                    </div>
                  </div>
                  <button onClick={() => removeMed(m.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#C4B4AC" }} aria-label="Remove">
                    <X size={16} />
                  </button>
                </Card>
              ))}

              {showAddMed ? (
                <Card>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <input placeholder="Medication name" value={newMed.name}
                      onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
                      style={inputStyle} />
                    <div style={{ display: "flex", gap: 8 }}>
                      <input placeholder="Dose (e.g. 1 tablet)" value={newMed.dose}
                        onChange={(e) => setNewMed({ ...newMed, dose: e.target.value })}
                        style={{ ...inputStyle, flex: 1 }} />
                      <input placeholder="Time" value={newMed.time}
                        onChange={(e) => setNewMed({ ...newMed, time: e.target.value })}
                        style={{ ...inputStyle, width: 90 }} />
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                      <button onClick={addMed} style={{ ...btnStyle, background: "#6B4C57", color: "#fff", flex: 1 }}>Save</button>
                      <button onClick={() => setShowAddMed(false)} style={{ ...btnStyle, background: "#F0E8E3", color: "#6B4C57" }}>Cancel</button>
                    </div>
                  </div>
                </Card>
              ) : (
                <button
                  onClick={() => setShowAddMed(true)}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                    padding: 12, borderRadius: 14, border: "1.5px dashed #D8C7BE",
                    background: "transparent", color: "#8C7A72", fontWeight: 600, fontSize: 13.5, cursor: "pointer",
                  }}
                >
                  <Plus size={15} /> Add medication your doctor prescribed
                </button>
              )}
              <p style={{ fontSize: 11.5, color: "#A8988F", textAlign: "center", margin: "4px 0 0" }}>
                Only log what your doctor has actually prescribed. This is a reminder tool, not medical advice.
              </p>
            </div>
          )}

          {tab === "diary" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Card>
                <strong style={{ fontSize: 14, color: "#3A2E30" }}>Your mood, this week</strong>
                <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "space-between" }}>
                  {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => {
                    const entry = moodLog.find((m) => m.day === d);
                    const moodDef = MOODS.find((m) => m.key === entry?.mood);
                    return (
                      <div key={d} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                        <div style={{
                          width: 26, height: 26, borderRadius: "50%",
                          background: moodDef ? moodDef.color : "#F0E8E3",
                        }} />
                        <span style={{ fontSize: 10.5, color: "#A8988F" }}>{d}</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card>
                <strong style={{ fontSize: 14, color: "#3A2E30" }}>A gentle reminder</strong>
                <p style={{ margin: "8px 0 0", fontSize: 14, color: "#4A3E3A", lineHeight: 1.6 }}>
                  Feeling anxious or overwhelmed sometimes is common during pregnancy. Tracking how you feel can
                  help you and your doctor spot patterns — but if the stress feels constant or heavy, it's worth
                  telling your OB/GYN or midwife. They can help, and you don't have to carry it alone.
                </p>
              </Card>
            </div>
          )}

          {tab === "ask" && (
            <div style={{ height: "calc(100vh - 320px)", minHeight: 320 }}>
              <Chat week={week} />
            </div>
          )}
        </div>

        {/* Bottom nav */}
        <div style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          background: "#FFFFFF", borderTop: "1px solid #F0E8E3",
          display: "flex", justifyContent: "space-around", padding: "10px 6px 16px",
        }}>
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                background: "none", border: "none", cursor: "pointer",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                color: tab === key ? "#6B4C57" : "#B8A79C", padding: "4px 10px",
              }}
            >
              <Icon size={20} strokeWidth={tab === key ? 2.4 : 1.8} />
              <span style={{ fontSize: 10.5, fontWeight: tab === key ? 700 : 500 }}>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const inputStyle = {
  padding: "10px 12px", borderRadius: 10, border: "1px solid #E5D9D2",
  fontSize: 14, outline: "none", fontFamily: "inherit",
};
const btnStyle = {
  padding: "10px 14px", borderRadius: 10, border: "none", fontSize: 13.5,
  fontWeight: 600, cursor: "pointer",
};
