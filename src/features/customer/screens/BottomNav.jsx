// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";

export function BottomNav({ NAV, goTo, view }) {
  return (<nav className="fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto nav-safe">
      <div className="bg-white/96 backdrop-blur-xl border-t border-gray-100 mx-3 mb-3 rounded-2xl flex shadow-[0_-4px_30px_rgba(0,0,0,0.08)]">
        {NAV.map(n => {
          const active = view === n.id || (view === "petDetail" && n.id === "pets");
          return (
            <button key={n.id} onClick={() => goTo(n.id)}
              className="flex-1 flex flex-col items-center py-2 transition-all">
              <div className={`flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl transition-all ${active ? "bg-orange-50" : ""}`}>
                <span className="relative">
                  <span className={`text-xl block transition-all ${active ? "scale-110" : "opacity-50"}`}><Glyph e={n.icon} /></span>
                  {n.badge ? <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center"><Glyph e={n.badge} /></span> : null}
                </span>
                <span className={`text-[11px] font-bold transition-colors ${active ? "text-orange-500" : "text-gray-400"}`}>{n.label}</span>
              </div>
            </button>
          );
        })}
      </div>
    </nav>);
}
