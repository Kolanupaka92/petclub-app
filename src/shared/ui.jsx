// Author: Sai Kolanupaka
import { useState, useRef, useEffect } from "react";
import * as ui from "./styles.js";
import { Icon } from "../components/Icon.jsx";
import { dialog } from "../components/Dialog.jsx";
import { Glyph } from "../components/Icon.jsx";

/* ── Shared UI ── */
export const PawLogo = ({ sz = 36 }) => (
  <img src="/icon.svg" alt="PETclub" width={sz} height={sz} style={{ borderRadius: sz * 0.22 }} />
);

export const Bdg = ({ text, cls = "" }) => (
  <span className={`${ui.badge} ${cls}`}>{text}</span>
);

/** Bottom sheet on phones, centred dialog on larger screens. Esc and backdrop close it. */
export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = e => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);
  return (
    <div className={ui.sheetBackdrop} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}
        className={`${ui.sheet} ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`} onClick={e => e.stopPropagation()}>
        <div className={ui.sheetHeader}>
          <h3 className={ui.sheetTitle}>{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className={ui.closeButton}><Icon name="close" size={18} /></button>
        </div>
        <div className="modal-scroll flex-1 px-5 sm:px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export const Inp = ({ label, hint, ...p }) => (
  <div className="mb-4">
    {label && <label className={ui.label}>{label}</label>}
    <input className={ui.field} {...p} />
    {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
  </div>
);

export const Sel = ({ label, opts, ...p }) => (
  <div className="mb-4">
    {label && <label className={ui.label}>{label}</label>}
    <select className={ui.field} {...p}>
      {opts.map(o => typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

export const Txta = ({ label, ...p }) => (
  <div className="mb-4">
    {label && <label className={ui.label}>{label}</label>}
    <textarea className={`${ui.field} resize-none`} rows={3} {...p} />
  </div>
);

export const Spinner = ({ full }) => (
  <div className={`flex items-center justify-center ${full ? "min-h-screen" : "py-16"}`}>
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin"/>
      <span className="text-sm text-gray-400 font-medium">Loading…</span>
    </div>
  </div>
);

export const EmptyState = ({ icon, title, desc }) => (
  <div className="text-center py-16 px-4">
    <div className="text-5xl mb-4"><Glyph e={icon} /></div>
    <div className="font-bold text-gray-700 text-base mb-1">{title}</div>
    {desc && <div className="text-sm text-gray-400">{desc}</div>}
  </div>
);

export const StatCard = ({ icon, label, value, sub, gradient, onClick }) => (
  <div onClick={onClick} className={`rounded-2xl p-4 ${gradient} text-white ${onClick ? "cursor-pointer hover:opacity-90 transition" : ""}`}>
    <div className="text-2xl mb-2"><Glyph e={icon} /></div>
    <div className="text-2xl font-extrabold tracking-tight">{value}</div>
    <div className="text-xs font-semibold opacity-80 mt-0.5">{label}</div>
    {sub && <div className="text-xs opacity-60 mt-0.5">{sub}</div>}
  </div>
);

/* ── Photo uploader (reusable) ── */
export const PhotoUpload = ({ value, onChange, label = "Upload photo", hint = "JPG / PNG · Max 5 MB" }) => {
  const fileRef = useRef(null);
  const handle = e => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { dialog.notify({ title: "File too large", message: "Please choose a file under 5 MB." }); return; }
    const r = new FileReader();
    r.onload = ev => onChange(ev.target.result, f.name);
    r.readAsDataURL(f);
  };
  return (
    <div className="mb-4">
      {value ? (
        <div className="relative rounded-xl overflow-hidden border-2 border-gray-200">
          <img src={value} alt="upload" className="w-full h-32 object-cover"/>
          <button type="button" onClick={() => onChange(null, "")}
            className="absolute top-2 right-2 bg-red-500 text-white w-7 h-7 rounded-full text-lg font-bold flex items-center justify-center hover:bg-red-600">×</button>
          <div className="absolute bottom-2 left-2 bg-emerald-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">✓ Uploaded</div>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-5 cursor-pointer hover:bg-gray-50 hover:border-orange-300 transition-all bg-white"
          onClick={() => fileRef.current?.click()}>
          <span className="text-3xl mb-2"><Glyph e="📷" /></span>
          <span className="text-sm font-semibold text-gray-700">{label}</span>
          <span className="text-xs text-gray-400 mt-1">{hint}</span>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handle}/>
        </label>
      )}
    </div>
  );
};

/* ── Loading skeletons ──────────────────────────────────────────────
 * Placeholder shapes shown while data loads, so a screen never flashes an
 * empty state ("No bookings yet") or a wrong count before the real data
 * arrives. Announced to screen readers as a busy region.
 */
export const Skeleton = ({ h = "h-4", w = "w-full", cls = "" }) => (
  <div className={`${h} ${w} skeleton-shimmer rounded-xl ${cls}`} />
);

const Busy = ({ label = "Loading", className = "", children }) => (
  <div role="status" aria-busy="true" aria-label={label} className={className}>{children}</div>
);

export const SkeletonCard = () => (
  <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
    <div className="flex items-center gap-3">
      <Skeleton h="h-10" w="w-10" cls="shrink-0" />
      <div className="flex-1 space-y-2"><Skeleton h="h-4" w="w-3/4" /><Skeleton h="h-3" w="w-1/2" /></div>
    </div>
    <Skeleton h="h-3" w="w-full" /><Skeleton h="h-3" w="w-2/3" />
  </div>
);

export const SkeletonList = ({ count = 3, label }) => (
  <Busy label={label} className="space-y-3">
    {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}
  </Busy>
);

export const SkeletonStats = ({ count = 3, tall = false }) => (
  <div className={`grid gap-3 ${count === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
    {Array.from({ length: count }, (_, i) => <Skeleton key={i} h={tall ? "h-28" : "h-20"} cls="rounded-2xl" />)}
  </div>
);

/** Whole-dashboard placeholder for pro and admin while their first load runs.
 *  Matches the real layout (sidebar on desktop, coloured header) so nothing
 *  jumps or changes colour when the data arrives. */
export const SkeletonDashboard = ({ label = "Loading dashboard", stats = 3, header = "from-gray-800 to-gray-900" }) => (
  <Busy label={label} className="min-h-[100dvh] bg-gray-50">
    <div className="hidden md:block fixed inset-y-0 left-0 w-60 bg-gray-950" />
    <div className="md:ml-60">
      <div className="max-w-2xl mx-auto">
        <div className={`h-36 bg-gradient-to-br ${header}`} />
        <div className="px-4 -mt-10 space-y-4">
          <SkeletonStats count={stats} tall />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    </div>
  </Busy>
);
