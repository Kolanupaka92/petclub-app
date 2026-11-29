// Author: Sai Kolanupaka
// Module-level values shared by ProDashboard.jsx and its screens.
import { Glyph } from "../../components/Icon.jsx";
import { useState, useEffect } from "react";

export const CountdownTimer = ({ deadline }) => {
  const getSecsLeft = () => Math.max(0, Math.floor((new Date(deadline) - Date.now()) / 1000));
  const [secs, setSecs] = useState(getSecsLeft);
  useEffect(() => {
    const t = setInterval(() => setSecs(getSecsLeft()), 1000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  if (secs <= 0) return <span className="text-xs font-bold bg-red-100 text-red-600 px-2.5 py-1 rounded-full"><Glyph e="⏰" /> Expired</span>;
  const m = Math.floor(secs / 60), s = secs % 60, urgent = secs < 60;
  return (
    <span className={`font-mono font-bold text-sm px-2.5 py-1 rounded-full ${urgent ? "bg-red-100 text-red-600 animate-pulse" : "bg-orange-100 text-orange-600"}`}>
      <Glyph e="⏱" /> {m}:{s.toString().padStart(2,"0")}
    </span>
  );
};

export const ProfileRow = ({ icon, label, value }) => (
  <div className="flex items-start gap-3 px-5 py-3 border-b border-gray-50 last:border-0">
    <span className="text-base shrink-0 mt-0.5"><Glyph e={icon} /></span>
    <div className="flex-1 min-w-0">
      <div className="text-xs text-gray-400 font-medium">{label}</div>
      <div className="text-sm font-semibold text-gray-700 mt-0.5 break-words">{value || "—"}</div>
    </div>
  </div>
);
