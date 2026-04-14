"use client";

import { useState, useRef, useEffect, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Message = {
  role: "user" | "maester";
  text: string;
};

type Progress = {
  totalMessages: number;
  sessions: number;
  lastSessionDate: string;
  currentStreak: number;
  longestStreak: number;
  unlockedSigils: string[];
};

// ─── Constants ────────────────────────────────────────────────────────────────

const STORAGE_KEY = "coachfit-progress";

const SIGILS = [
  { id: "first-counsel",  threshold: 1,   name: "First Counsel",    icon: "❄",  flavor: "You sought wisdom beyond the Wall." },
  { id: "sworn-sword",    threshold: 10,  name: "Sworn Sword",      icon: "⚔",  flavor: "Ten words forged in iron and sweat." },
  { id: "warden",         threshold: 25,  name: "Warden",           icon: "🐺",  flavor: "The North remembers your effort." },
  { id: "lord-commander", threshold: 50,  name: "Lord Commander",   icon: "🏰",  flavor: "Half a hundred counsels given." },
  { id: "hand",           threshold: 100, name: "Hand of the King", icon: "👑",  flavor: "Your dedication rivals the realm's finest." },
];

const DEFAULT_PROGRESS: Progress = {
  totalMessages: 0,
  sessions: 0,
  lastSessionDate: "",
  currentStreak: 0,
  longestStreak: 0,
  unlockedSigils: [],
};

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string) {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
}

// ─── useProgress hook ─────────────────────────────────────────────────────────

function useProgress() {
  const [progress, setProgress] = useState<Progress>(DEFAULT_PROGRESS);
  const [newSigil, setNewSigil] = useState<typeof SIGILS[0] | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved: Progress = raw ? { ...DEFAULT_PROGRESS, ...JSON.parse(raw) } : { ...DEFAULT_PROGRESS };

    const today = getTodayStr();
    const last = saved.lastSessionDate;

    if (last === today) {
      // Same day, just increment sessions
      saved.sessions += 1;
    } else if (last && daysBetween(last, today) === 1) {
      // Consecutive day — extend streak
      saved.currentStreak += 1;
      saved.longestStreak = Math.max(saved.longestStreak, saved.currentStreak);
      saved.sessions += 1;
      saved.lastSessionDate = today;
    } else {
      // Gap or first time
      saved.currentStreak = 1;
      if (saved.longestStreak === 0) saved.longestStreak = 1;
      saved.sessions += 1;
      saved.lastSessionDate = today;
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    setProgress(saved);
  }, []);

  const recordMessage = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, totalMessages: prev.totalMessages + 1 };

      // Check for newly unlocked sigil
      const justUnlocked = SIGILS.find(
        (s) =>
          s.threshold === next.totalMessages &&
          !prev.unlockedSigils.includes(s.id)
      );
      if (justUnlocked) {
        next.unlockedSigils = [...prev.unlockedSigils, justUnlocked.id];
        setNewSigil(justUnlocked);
        setTimeout(() => setNewSigil(null), 4000);
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const nextSigil = SIGILS.find((s) => !progress.unlockedSigils.includes(s.id));
  const nextSigilProgress = nextSigil
    ? Math.min(100, (progress.totalMessages / nextSigil.threshold) * 100)
    : 100;

  return { progress, recordMessage, newSigil, nextSigil, nextSigilProgress };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CoachfitAI() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "maester",
      text: "The realm awaits your command. Tell me your goal, your current condition, or ask anything of training, nutrition, or recovery. Winter is here — and so is your reckoning.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => crypto.randomUUID());
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { progress, recordMessage, newSigil, nextSigil, nextSigilProgress } = useProgress();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", text }]);
    setLoading(true);
    recordMessage();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, sessionId }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: "maester", text: data.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "maester", text: "The ravens cannot reach their destination. Ensure the workflow is active and try again." },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const streakPips = Array.from({ length: 7 }, (_, i) => i < progress.currentStreak);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700;900&family=IBM+Plex+Mono:wght@300;400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg:          #0c0d0f;
          --surface:     #13151a;
          --surface-2:   #1a1d24;
          --surface-3:   #20242d;
          --border:      #252830;
          --border-2:    #2e3340;
          --accent:      #7ec8e3;
          --accent-dim:  #3a6f82;
          --accent-glow: rgba(126, 200, 227, 0.12);
          --gold:        #c9a84c;
          --gold-dim:    #7a6030;
          --text:        #dde2ec;
          --text-dim:    #8a90a0;
          --muted:       #4a5060;
          --danger:      #8b3030;
          --snow:        rgba(126,200,227,0.06);
        }

        html, body { height: 100%; overflow: hidden; }

        body {
          background: var(--bg);
          color: var(--text);
          font-family: 'IBM Plex Mono', monospace;
        }

        /* ── Noise texture overlay ── */
        body::before {
          content: '';
          position: fixed;
          inset: 0;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E");
          pointer-events: none;
          z-index: 9999;
          opacity: 0.4;
        }

        /* ── Layout shell ── */
        .shell {
          display: grid;
          grid-template-columns: 1fr 280px;
          height: 100dvh;
          max-width: 1200px;
          margin: 0 auto;
        }

        /* ── Chat panel ── */
        .chat-panel {
          display: grid;
          grid-template-rows: auto auto 1fr auto;
          border-right: 1px solid var(--border);
          min-width: 0;
          overflow: hidden;
        }

        /* ── Header ── */
        .header {
          padding: 18px 24px;
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          gap: 16px;
          background: var(--bg);
          position: relative;
        }

        .header::after {
          content: '';
          position: absolute;
          bottom: 0; left: 0; right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, var(--accent-dim), transparent);
          opacity: 0.5;
        }

        .header-sigil {
          font-size: 22px;
          line-height: 1;
          opacity: 0.9;
          filter: drop-shadow(0 0 8px var(--accent));
        }

        .header-title {
          font-family: 'Cinzel', serif;
          font-size: 17px;
          font-weight: 700;
          letter-spacing: 0.1em;
          color: var(--text);
          text-transform: uppercase;
        }

        .header-title span {
          color: var(--accent);
        }

        .header-status {
          margin-left: auto;
          display: flex;
          align-items: center;
          gap: 7px;
          font-family: 'Cinzel', serif;
          font-size: 9px;
          font-weight: 600;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--muted);
        }

        .status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--accent);
          box-shadow: 0 0 8px var(--accent);
          animation: pulse 2.5s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; box-shadow: 0 0 8px var(--accent); }
          50% { opacity: 0.4; box-shadow: 0 0 3px var(--accent); }
        }

        /* ── Mobile progress strip ── */
        .mobile-strip {
          display: none;
          padding: 8px 16px;
          border-bottom: 1px solid var(--border);
          background: var(--surface);
          align-items: center;
          gap: 14px;
          font-size: 11px;
          color: var(--text-dim);
        }

        .strip-streak {
          display: flex;
          align-items: center;
          gap: 5px;
          font-family: 'Cinzel', serif;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.08em;
          color: var(--accent);
        }

        .strip-progress {
          flex: 1;
          height: 3px;
          background: var(--surface-3);
          border-radius: 2px;
          overflow: hidden;
        }

        .strip-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--accent-dim), var(--accent));
          border-radius: 2px;
          transition: width 0.6s ease;
        }

        .strip-msgs {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          color: var(--muted);
          letter-spacing: 0.05em;
        }

        /* ── Messages ── */
        .messages {
          overflow-y: auto;
          padding: 28px 20px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          scrollbar-width: thin;
          scrollbar-color: var(--border-2) transparent;
        }

        .messages::-webkit-scrollbar { width: 3px; }
        .messages::-webkit-scrollbar-thumb {
          background: var(--border-2);
          border-radius: 2px;
        }

        .msg {
          display: flex;
          gap: 14px;
          animation: fadeUp 0.2s ease forwards;
          opacity: 0;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .msg-label {
          font-family: 'Cinzel', serif;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          padding-top: 14px;
          flex-shrink: 0;
          width: 64px;
          text-align: right;
        }

        .msg.maester .msg-label { color: var(--accent); }
        .msg.user .msg-label    { color: var(--muted); }

        .msg-bubble {
          font-size: 13px;
          line-height: 1.75;
          padding: 13px 18px;
          border-radius: 1px;
          flex: 1;
          white-space: pre-wrap;
          word-break: break-word;
          position: relative;
        }

        .msg.maester .msg-bubble {
          background: var(--surface);
          border-left: 2px solid var(--accent-dim);
          color: var(--text);
        }

        .msg.maester .msg-bubble::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, var(--accent-glow) 0%, transparent 60%);
          pointer-events: none;
        }

        .msg.user .msg-bubble {
          background: var(--surface-2);
          border-left: 2px solid var(--border-2);
          color: var(--text-dim);
        }

        /* ── Typing ── */
        .typing {
          display: flex;
          gap: 14px;
          animation: fadeUp 0.2s ease forwards;
        }

        .typing-label {
          font-family: 'Cinzel', serif;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.18em;
          color: var(--accent);
          padding-top: 14px;
          width: 64px;
          text-align: right;
          flex-shrink: 0;
        }

        .typing-bubble {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 16px 18px;
          background: var(--surface);
          border-left: 2px solid var(--accent-dim);
          border-radius: 1px;
        }

        .dot {
          width: 5px; height: 5px;
          border-radius: 50%;
          background: var(--accent);
          animation: blink 1.4s ease-in-out infinite;
        }
        .dot:nth-child(2) { animation-delay: 0.2s; }
        .dot:nth-child(3) { animation-delay: 0.4s; }

        @keyframes blink {
          0%, 80%, 100% { opacity: 0.15; transform: scale(0.8); }
          40%           { opacity: 1;    transform: scale(1); }
        }

        /* ── Input area ── */
        .input-area {
          border-top: 1px solid var(--border);
          padding: 16px 20px;
          background: var(--bg);
          display: flex;
          gap: 10px;
          align-items: flex-end;
          position: relative;
        }

        .input-area::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, var(--accent-dim), transparent);
          opacity: 0.4;
        }

        .input-wrapper { flex: 1; }

        textarea {
          width: 100%;
          background: var(--surface);
          border: 1px solid var(--border-2);
          border-radius: 1px;
          color: var(--text);
          font-family: 'IBM Plex Mono', monospace;
          font-size: 13px;
          padding: 12px 14px;
          resize: none;
          outline: none;
          line-height: 1.65;
          max-height: 130px;
          min-height: 44px;
          display: block;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        textarea:focus {
          border-color: var(--accent-dim);
          box-shadow: 0 0 0 2px var(--accent-glow);
        }

        textarea::placeholder { color: var(--muted); }

        .input-hint {
          font-size: 10px;
          color: var(--muted);
          padding-top: 5px;
          letter-spacing: 0.04em;
        }

        .send-btn {
          height: 44px;
          padding: 0 20px;
          background: var(--accent);
          color: #050608;
          border: none;
          border-radius: 1px;
          font-family: 'Cinzel', serif;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          cursor: pointer;
          flex-shrink: 0;
          transition: opacity 0.15s, box-shadow 0.15s;
          position: relative;
          overflow: hidden;
        }

        .send-btn::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(to bottom, rgba(255,255,255,0.1), transparent);
          pointer-events: none;
        }

        .send-btn:hover:not(:disabled) {
          opacity: 0.9;
          box-shadow: 0 0 16px rgba(126,200,227,0.35);
        }

        .send-btn:active:not(:disabled) { opacity: 0.75; }
        .send-btn:disabled { opacity: 0.25; cursor: not-allowed; }

        /* ── Sigil unlock notification ── */
        .sigil-toast {
          position: absolute;
          top: -60px;
          left: 50%;
          transform: translateX(-50%);
          background: var(--surface-3);
          border: 1px solid var(--gold-dim);
          border-radius: 1px;
          padding: 8px 18px;
          display: flex;
          align-items: center;
          gap: 10px;
          white-space: nowrap;
          box-shadow: 0 0 24px rgba(201,168,76,0.2);
          animation: toastIn 0.4s ease forwards, toastOut 0.4s ease 3.6s forwards;
          z-index: 10;
        }

        @keyframes toastIn {
          from { opacity: 0; transform: translateX(-50%) translateY(10px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
        @keyframes toastOut {
          from { opacity: 1; }
          to   { opacity: 0; }
        }

        .toast-icon {
          font-size: 18px;
        }

        .toast-text {
          font-family: 'Cinzel', serif;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--gold);
        }

        .toast-name {
          font-size: 10px;
          color: var(--text-dim);
          letter-spacing: 0.05em;
        }

        /* ── Sidebar ── */
        .sidebar {
          background: var(--surface);
          overflow-y: auto;
          scrollbar-width: none;
          padding: 24px 20px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .sidebar::-webkit-scrollbar { display: none; }

        .sidebar-title {
          font-family: 'Cinzel', serif;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.25em;
          text-transform: uppercase;
          color: var(--muted);
          padding-bottom: 10px;
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .sidebar-title::before {
          content: '❄';
          font-size: 11px;
          color: var(--accent-dim);
        }

        /* ── Streak card ── */
        .streak-card {
          background: var(--surface-2);
          border: 1px solid var(--border-2);
          padding: 18px;
          position: relative;
          overflow: hidden;
        }

        .streak-card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 2px;
          background: linear-gradient(90deg, var(--accent-dim), var(--accent));
        }

        .streak-num {
          font-family: 'Cinzel', serif;
          font-size: 42px;
          font-weight: 900;
          line-height: 1;
          color: var(--accent);
          letter-spacing: -0.02em;
          text-shadow: 0 0 30px rgba(126,200,227,0.25);
        }

        .streak-label {
          font-family: 'Cinzel', serif;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--text-dim);
          margin-top: 2px;
          margin-bottom: 14px;
        }

        .streak-pips {
          display: flex;
          gap: 5px;
        }

        .pip {
          width: 28px;
          height: 4px;
          border-radius: 1px;
          background: var(--surface-3);
          transition: background 0.3s, box-shadow 0.3s;
        }

        .pip.active {
          background: var(--accent);
          box-shadow: 0 0 6px rgba(126,200,227,0.4);
        }

        .streak-best {
          font-size: 10px;
          color: var(--muted);
          margin-top: 10px;
          letter-spacing: 0.04em;
        }

        .streak-best span { color: var(--text-dim); }

        /* ── Stats grid ── */
        .stats-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        .stat-box {
          background: var(--surface-2);
          border: 1px solid var(--border);
          padding: 14px 14px 12px;
        }

        .stat-val {
          font-family: 'Cinzel', serif;
          font-size: 26px;
          font-weight: 700;
          color: var(--text);
          line-height: 1;
          letter-spacing: -0.01em;
        }

        .stat-lbl {
          font-family: 'Cinzel', serif;
          font-size: 8px;
          font-weight: 600;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
          margin-top: 4px;
        }

        /* ── Sigil progress ── */
        .next-sigil {
          background: var(--surface-2);
          border: 1px solid var(--border);
          padding: 16px;
        }

        .next-sigil-header {
          font-family: 'Cinzel', serif;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--gold);
          margin-bottom: 8px;
        }

        .next-sigil-name {
          font-family: 'Cinzel', serif;
          font-size: 13px;
          font-weight: 600;
          color: var(--text);
          margin-bottom: 10px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .progress-track {
          height: 5px;
          background: var(--surface-3);
          border-radius: 1px;
          overflow: hidden;
          margin-bottom: 6px;
        }

        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--gold-dim), var(--gold));
          border-radius: 1px;
          transition: width 0.6s ease;
          position: relative;
        }

        .progress-fill::after {
          content: '';
          position: absolute;
          right: 0; top: 0; bottom: 0;
          width: 12px;
          background: rgba(255,255,255,0.25);
          filter: blur(3px);
        }

        .progress-nums {
          font-size: 10px;
          color: var(--muted);
          display: flex;
          justify-content: space-between;
          letter-spacing: 0.04em;
        }

        .progress-nums span { color: var(--text-dim); }

        /* ── Milestones list ── */
        .milestones {
          display: flex;
          flex-direction: column;
          gap: 1px;
        }

        .milestone {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          transition: border-color 0.3s;
        }

        .milestone.unlocked {
          border-color: rgba(201,168,76,0.25);
          background: linear-gradient(90deg, rgba(201,168,76,0.05), transparent);
        }

        .milestone.unlocked.flash {
          animation: sigilFlash 0.8s ease;
        }

        @keyframes sigilFlash {
          0%, 100% { background: linear-gradient(90deg, rgba(201,168,76,0.05), transparent); }
          40%       { background: linear-gradient(90deg, rgba(201,168,76,0.2), transparent); border-color: var(--gold); }
        }

        .milestone-icon {
          font-size: 16px;
          width: 24px;
          text-align: center;
          opacity: 0.3;
          transition: opacity 0.3s;
        }

        .milestone.unlocked .milestone-icon { opacity: 1; }

        .milestone-info { flex: 1; }

        .milestone-name {
          font-family: 'Cinzel', serif;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.08em;
          color: var(--muted);
          transition: color 0.3s;
        }

        .milestone.unlocked .milestone-name { color: var(--gold); }

        .milestone-flavor {
          font-size: 10px;
          color: var(--muted);
          margin-top: 1px;
          letter-spacing: 0.02em;
          opacity: 0;
          transition: opacity 0.3s;
        }

        .milestone.unlocked .milestone-flavor { opacity: 0.7; }

        .milestone-thresh {
          font-size: 9px;
          color: var(--muted);
          letter-spacing: 0.06em;
          font-family: 'IBM Plex Mono', monospace;
        }

        .milestone.unlocked .milestone-thresh { color: var(--gold-dim); }

        /* ── Responsive ── */
        @media (max-width: 767px) {
          .shell {
            grid-template-columns: 1fr;
          }
          .sidebar { display: none; }
          .mobile-strip { display: flex; }
        }

        @media (min-width: 768px) {
          .mobile-strip { display: none; }
        }
      `}</style>

      <div className="shell">
        {/* ── Chat Panel ── */}
        <div className="chat-panel">

          {/* Header */}
          <header className="header">
            <div className="header-sigil">❄</div>
            <div className="header-title">Coachfit <span>AI</span></div>
            <div className="header-status">
              <div className="status-dot" />
              Maester Online
            </div>
          </header>

          {/* Mobile strip */}
          <div className="mobile-strip">
            <div className="strip-streak">
              🔥 {progress.currentStreak}d
            </div>
            <div className="strip-progress">
              <div className="strip-progress-fill" style={{ width: `${nextSigilProgress}%` }} />
            </div>
            <div className="strip-msgs">{progress.totalMessages} msg</div>
          </div>

          {/* Messages */}
          <div className="messages">
            {messages.map((msg, i) => (
              <div key={i} className={`msg ${msg.role}`}>
                <span className="msg-label">
                  {msg.role === "maester" ? "Maester" : "You"}
                </span>
                <div className="msg-bubble">{msg.text}</div>
              </div>
            ))}
            {loading && (
              <div className="typing">
                <span className="typing-label">Maester</span>
                <div className="typing-bubble">
                  <div className="dot" />
                  <div className="dot" />
                  <div className="dot" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input area */}
          <div className="input-area">
            {newSigil && (
              <div className="sigil-toast">
                <span className="toast-icon">{newSigil.icon}</span>
                <div>
                  <div className="toast-text">Sigil Unlocked</div>
                  <div className="toast-name">{newSigil.name}</div>
                </div>
              </div>
            )}
            <div className="input-wrapper">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Speak your counsel…"
                rows={1}
                autoFocus
              />
              <div className="input-hint">Enter to send · Shift+Enter for new line</div>
            </div>
            <button className="send-btn" onClick={send} disabled={loading || !input.trim()}>
              Send
            </button>
          </div>
        </div>

        {/* ── Sidebar ── */}
        <aside className="sidebar">
          <div className="sidebar-title">Your Standing</div>

          {/* Streak card */}
          <div className="streak-card">
            <div className="streak-num">{progress.currentStreak}</div>
            <div className="streak-label">Day Streak</div>
            <div className="streak-pips">
              {streakPips.map((active, i) => (
                <div key={i} className={`pip${active ? " active" : ""}`} />
              ))}
            </div>
            <div className="streak-best">
              Longest: <span>{progress.longestStreak} days</span>
            </div>
          </div>

          {/* Stats */}
          <div className="stats-grid">
            <div className="stat-box">
              <div className="stat-val">{progress.totalMessages}</div>
              <div className="stat-lbl">Messages</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{progress.sessions}</div>
              <div className="stat-lbl">Sessions</div>
            </div>
          </div>

          {/* Next sigil progress */}
          {nextSigil ? (
            <div className="next-sigil">
              <div className="next-sigil-header">Next Sigil</div>
              <div className="next-sigil-name">
                <span>{nextSigil.icon}</span>
                {nextSigil.name}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${nextSigilProgress}%` }} />
              </div>
              <div className="progress-nums">
                <span>{progress.totalMessages}</span>
                <span>/ {nextSigil.threshold}</span>
              </div>
            </div>
          ) : (
            <div className="next-sigil">
              <div className="next-sigil-header">All Sigils Earned</div>
              <div className="next-sigil-name">
                <span>👑</span>
                The realm is yours
              </div>
            </div>
          )}

          {/* Milestones */}
          <div>
            <div className="sidebar-title">Sigils of the Realm</div>
            <div className="milestones" style={{ marginTop: "12px" }}>
              {SIGILS.map((sigil) => {
                const unlocked = progress.unlockedSigils.includes(sigil.id);
                const isNew = newSigil?.id === sigil.id;
                return (
                  <div
                    key={sigil.id}
                    className={`milestone${unlocked ? " unlocked" : ""}${isNew ? " flash" : ""}`}
                  >
                    <div className="milestone-icon">{sigil.icon}</div>
                    <div className="milestone-info">
                      <div className="milestone-name">{sigil.name}</div>
                      <div className="milestone-flavor">{sigil.flavor}</div>
                    </div>
                    <div className="milestone-thresh">{sigil.threshold}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
