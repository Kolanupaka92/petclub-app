// Author: Sai Kolanupaka
import { useEffect } from "react";
import * as ui from "../../shared/styles.js";

export const Spinner = ({ sm }) => <div className={`border-2 border-orange-400 border-t-transparent rounded-full animate-spin ${sm ? "w-4 h-4" : "w-8 h-8"}`} />;

export const Skeleton = ({ h = "h-4", w = "w-full", cls = "" }) => <div className={`${h} ${w} bg-gray-200 rounded-xl animate-pulse ${cls}`} />;

export const SkeletonCard = () => (
  <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
    <div className="flex items-center gap-3"><Skeleton h="h-10" w="w-10" cls="rounded-xl shrink-0"/><div className="flex-1 space-y-2"><Skeleton h="h-4" w="w-3/4"/><Skeleton h="h-3" w="w-1/2"/></div></div>
    <Skeleton h="h-3" w="w-full"/><Skeleton h="h-3" w="w-2/3"/>
  </div>
);

export const Bdg = ({ text, cls }) => <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cls}`}>{text}</span>;

// One sheet/dialog for the whole app.
export { Modal } from "../../shared/ui.jsx";

export function Fld({ label, children }) {
  return <div className="mb-3.5"><label className={ui.label}>{label}</label>{children}</div>;
}

export function Inp(props) {
  return <input className={ui.field} {...props} />;
}

export function Sel({ opts, ...props }) {
  return <select className={ui.field} {...props}>{opts.map(o => <option key={o}>{o}</option>)}</select>;
}

export function Txta(props) {
  return <textarea className={`${ui.field} resize-none`} rows={3} {...props} />;
}

export function Stars({ n }) {
  return <span>{Array.from({length:5},(_,i)=><span key={i} className={i<n?"text-amber-400":"text-gray-200"}>★</span>)}</span>;
}

export function Toast({ msg, type, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }, [onDone]);
  const bg = type === "error" ? "bg-red-500" : "bg-green-500";
  return (
    <div className={`fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-50 ${bg} text-white text-sm font-semibold px-5 py-3 rounded-2xl shadow-xl animate-slide-up max-w-xs text-center`}>
      {msg}
    </div>
  );
}
