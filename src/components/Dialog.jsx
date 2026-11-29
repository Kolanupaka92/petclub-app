// Author: Sai Kolanupaka
/**
 * Branded replacements for the browser's alert / confirm / prompt boxes.
 *
 *   if (!(await dialog.confirm({ title: "Cancel booking?", message: "…", danger: true }))) return;
 *   const reason = await dialog.prompt({ title: "Reason", placeholder: "…" });   // null if dismissed
 *   await dialog.notify({ title: "Could not load document" });
 *
 * Callable from anywhere (no hook). <DialogHost /> is mounted once in main.jsx.
 * One dialog at a time; later calls queue behind the open one.
 */
import { useEffect, useRef, useState } from "react";

let push = null;          // set by the mounted host
const queue = [];

function open(kind, opts) {
  return new Promise(resolve => {
    const req = { kind, ...opts, resolve };
    if (push) push(req); else queue.push(req);
  });
}

export const dialog = {
  confirm: (opts) => open("confirm", opts),
  prompt:  (opts) => open("prompt", opts),
  notify:  (opts) => open("notify", opts),
};

export function DialogHost() {
  const [items, setItems] = useState([]);
  const [value, setValue] = useState("");
  const primaryRef = useRef(null);
  const inputRef = useRef(null);
  const cur = items[0];

  useEffect(() => {
    push = (req) => setItems(list => [...list, req]);
    if (queue.length) setItems(list => [...list, ...queue.splice(0)]);
    return () => { push = null; };
  }, []);

  useEffect(() => {
    if (!cur) return;
    setValue(cur.defaultValue || "");
    const t = setTimeout(() => (cur.kind === "prompt" ? inputRef : primaryRef).current?.focus(), 30);
    return () => clearTimeout(t);
  }, [cur]);

  if (!cur) return null;

  const close = (result) => { cur.resolve(result); setItems(list => list.slice(1)); };
  const cancelResult = cur.kind === "confirm" ? false : cur.kind === "prompt" ? null : undefined;
  const submit = () => {
    if (cur.kind === "prompt") {
      if (cur.required && !value.trim()) return;
      close(value.trim());
    } else close(cur.kind === "confirm" ? true : undefined);
  };
  const onKey = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); close(cancelResult); }
    if (e.key === "Enter" && cur.kind !== "prompt" && e.target === primaryRef.current) { e.preventDefault(); submit(); }
  };

  const primary = cur.danger
    ? "bg-red-600 hover:bg-red-700 focus-visible:ring-red-300"
    : "bg-orange-500 hover:bg-orange-600 focus-visible:ring-orange-300";

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onMouseDown={e => { if (e.target === e.currentTarget) close(cancelResult); }} onKeyDown={onKey}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby={cur.message ? "dlg-msg" : undefined}
        className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 animate-fade-in">
        <h2 id="dlg-title" className="text-lg font-bold text-gray-900">{cur.title}</h2>
        {cur.message && <p id="dlg-msg" className="mt-2 text-sm text-gray-600 leading-relaxed">{cur.message}</p>}

        {cur.kind === "prompt" && (
          <form onSubmit={e => { e.preventDefault(); submit(); }} className="mt-4">
            <label htmlFor="dlg-input" className="sr-only">{cur.label || cur.title}</label>
            <textarea id="dlg-input" ref={inputRef} rows={3} value={value} onChange={e => setValue(e.target.value)}
              placeholder={cur.placeholder || ""} maxLength={cur.maxLength || 500}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 resize-none" />
          </form>
        )}

        <div className="mt-6 flex gap-3 justify-end">
          {cur.kind !== "notify" && (
            <button type="button" onClick={() => close(cancelResult)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-300">
              {cur.cancelLabel || "Cancel"}
            </button>
          )}
          <button type="button" ref={primaryRef} onClick={submit}
            disabled={cur.kind === "prompt" && cur.required && !value.trim()}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 focus:outline-none focus-visible:ring-4 ${primary}`}>
            {cur.confirmLabel || (cur.kind === "notify" ? "OK" : "Confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
