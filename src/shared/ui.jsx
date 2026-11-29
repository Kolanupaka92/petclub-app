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
