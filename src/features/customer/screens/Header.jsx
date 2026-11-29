// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { api } from "../../../api.js";
import { Glyph } from "../../../components/Icon.jsx";

export function Header({ allUpcoming, firstName, setModal, setNotifications, setShowNotifs, setUnreadCount, unreadCount }) {
  return (<header className="sticky top-0 z-30 glass-white border-b border-gray-100 px-4 py-3 relative">
      {/* Top accent line */}
      <div className="absolute top-0 inset-x-0 h-[3px] bg-brand-gradient" />
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="PETclub" className="w-10 h-10 rounded-2xl shadow-orange shrink-0" loading="lazy" />
          <div>
            <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest">PETclub</p>
            <p className="text-sm font-extrabold text-gray-900 leading-tight">{firstName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setShowNotifs(v => !v); if (unreadCount > 0) { api.markNotificationsRead().then(() => { setUnreadCount(0); setNotifications(prev => prev.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() }))); }).catch(() => {}); } }}
            className="relative w-10 h-10 rounded-2xl bg-gray-100 flex items-center justify-center text-lg hover:bg-orange-50 active:scale-95 transition-all">
            <Glyph e="🔔" />
            {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white flex items-center justify-center text-[8px] font-black text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>
          <button onClick={() => setModal("reminders")}
            className="relative w-10 h-10 rounded-2xl bg-gray-100 flex items-center justify-center text-lg hover:bg-orange-50 active:scale-95 transition-all">
            <Glyph e="📋" />
            {allUpcoming.length > 0 && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-orange-400 rounded-full ring-2 ring-white" />}
          </button>
        </div>
      </div>
    </header>);
}
