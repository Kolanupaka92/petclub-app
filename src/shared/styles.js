// Author: Sai Kolanupaka
/**
 * Design tokens shared by every UI kit (customer, pro, admin), so a field,
 * sheet or badge looks the same on every screen.
 *
 * Form controls use text-base (16px): smaller text makes iOS Safari zoom the
 * page when a field is focused.
 */
export const field =
  "w-full border border-gray-200 rounded-xl px-4 py-3 text-base bg-white placeholder-gray-400 " +
  "focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all touch-manipulation";

export const label = "block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5";

export const sheetBackdrop =
  "fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4";

export const sheet = "bg-white w-full sm:rounded-3xl rounded-t-3xl shadow-2xl max-h-[90dvh] flex flex-col animate-slide-up";

export const sheetHeader = "flex items-center justify-between px-5 sm:px-6 pt-5 pb-3 border-b border-gray-100";

export const sheetTitle = "font-extrabold text-gray-900 text-base";

export const closeButton =
  "w-9 h-9 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 transition-colors";

export const badge = "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border";
