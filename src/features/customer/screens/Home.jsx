// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { getGreeting, SERVICES, speciesEmoji, daysUntil } from "../customerData.js";
import { Glyph } from "../../../components/Icon.jsx";
import { fmtDate } from "../../../data/mockData.js";
import { Bdg } from "../ui.jsx";
import { SkeletonList } from "../../../shared/ui.jsx";

export function Home({ bookingsLoaded, allUpcoming, firstName, goTo, loadingPets, loyaltyData, myBookings, numLocale, openPet, pets, setBookingForm, setBookingStep, setForm, setModal, totalRecs }) {
  return (<div className="animate-fade-in">
      {/* Hero — full-bleed gradient */}
      <div className="relative bg-brand-gradient overflow-hidden px-5 pt-6 pb-12">
        {/* Decorative circles */}
        <div className="absolute -right-10 -top-10 w-52 h-52 bg-white/10 rounded-full pointer-events-none" />
        <div className="absolute right-6 top-20 w-24 h-24 bg-white/10 rounded-full pointer-events-none" />
        <div className="absolute -left-8 bottom-0 w-40 h-40 bg-black/5 rounded-full pointer-events-none" />
        <div className="relative z-10">
          <p className="text-orange-100/80 text-[11px] font-semibold uppercase tracking-widest mb-1">{getGreeting()}</p>
          <h1 className="text-3xl font-black text-white leading-tight mb-5">{firstName}!</h1>
          {/* Stats row */}
          <div className="flex gap-2.5">
            {[
              { v: pets.length,        l: "Pets",     loading: loadingPets,     onClick: () => goTo("pets") },
              { v: totalRecs,          l: "Records",  loading: loadingPets,     onClick: () => pets[0] ? openPet(pets[0].id) : null },
              { v: myBookings.length,  l: "Bookings", loading: !bookingsLoaded, onClick: () => goTo("bookings") },
            ].map(s => (
              <button key={s.l} onClick={s.onClick}
                className="flex-1 bg-white/20 active:bg-white/30 backdrop-blur-sm rounded-2xl py-3 px-1 text-center border border-white/15 transition-all">
                <div className="text-2xl font-black text-white leading-none">{s.loading ? <span className="inline-block w-7 h-6 rounded-md bg-white/30 animate-pulse align-middle" /> : s.v}</div>
                <div className="text-[10px] text-orange-100/90 font-semibold mt-1">{s.l}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 -mt-5 space-y-4">

        {/* Loyalty snapshot — shown when user has credits */}
        {loyaltyData && loyaltyData.balance > 0 && (
          <div
            onClick={() => goTo("profile")}
            className="bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-100 rounded-2xl px-4 py-3 flex items-center gap-3 cursor-pointer active:scale-[0.98] transition-all shadow-sm">
            <span className="text-2xl text-orange-500"><Glyph e="🏆" /></span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-orange-600 uppercase tracking-wide">PETclub Credits</p>
              <p className="text-sm font-black text-gray-900">
                {loyaltyData.balance.toLocaleString(numLocale)} pts
                <span className="text-xs font-semibold text-gray-400 ml-2">
                  / {loyaltyData.threshold?.toLocaleString(numLocale) || "1,000"} for free Essential Bath
                </span>
              </p>
            </div>
            <div className="w-10 h-10 shrink-0">
              <svg viewBox="0 0 40 6" className="w-full">
                <rect x="0" y="0" width="40" height="6" rx="3" fill="#f3f4f6"/>
                <rect x="0" y="0" width={Math.min(40, Math.round((loyaltyData.balance / (loyaltyData.threshold || 1000)) * 40))} height="6" rx="3" fill="#f97316"/>
              </svg>
            </div>
            <span className="text-orange-400 text-sm">→</span>
          </div>
        )}

        {/* Next upcoming booking card */}
        {(() => {
          const next = myBookings.find(b => b.assignment_status === "confirmed" || b.assignment_status === "on_the_way" || b.assignment_status === "searching");
          if (!next) return null;
          const svcIcon = ({ Groomer:"✂️", Trainer:"🐕‍🦺", Walker:"🦮", Boarding:"🏠", Vet:"🏥" })[next.service_type] || "📋";
          const isLive = next.assignment_status === "on_the_way";
          return (
            <button onClick={() => goTo("bookings")}
              className={`w-full rounded-2xl p-4 text-left flex items-center gap-3 border-2 transition-all active:scale-[0.98] ${isLive ? "bg-orange-50 border-orange-300 shadow-orange-100 shadow-md" : "bg-emerald-50 border-emerald-200"}`}>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${isLive ? "bg-orange-100" : "bg-emerald-100"}`}><Glyph e={svcIcon} /></div>
              <div className="flex-1 min-w-0">
                <p className={`font-bold text-sm ${isLive ? "text-orange-700" : "text-emerald-700"}`}>
                  {isLive ? "Pro on the way!" : "Upcoming Booking"}
                </p>
                <p className="text-xs text-gray-600 truncate mt-0.5">{next.service_name || next.service_type}{next.scheduled_at ? ` · ${fmtDate(next.scheduled_at)}` : ""}</p>
              </div>
              {isLive && <span className="inline-block w-2 h-2 bg-orange-500 rounded-full animate-bounce shrink-0"/>}
              <span className="text-gray-400 text-sm shrink-0">→</span>
            </button>
          );
        })()}

        {/* Book a Service — 3×2 grid, all 6 services */}
        <div className="bg-white rounded-3xl shadow-[0_8px_32px_rgba(0,0,0,0.10)] border border-gray-100 p-4">
          <h2 className="font-extrabold text-gray-900 mb-3 text-[13px] uppercase tracking-wide">Book a Service</h2>
          <div className="grid grid-cols-3 gap-2">
            {SERVICES.map(s => (
              <button key={s.id}
                onClick={() => {
                  if (s.role) {
                    setBookingForm(f => ({ ...f, service_type: s.role, service_name: "" }));
                    setBookingStep(2);
                  } else {
                    setBookingStep(1);
                  }
                  setModal("bookService");
                }}
                className={`${s.bg} rounded-2xl p-3 text-left transition-all active:scale-[0.96] hover:opacity-90 relative overflow-hidden group`}>
                <div className={`text-xl mb-1.5 leading-none ${s.tc}`}><Glyph e={s.icon} /></div>
                <div className={`font-extrabold text-[11px] leading-tight ${s.tc}`}>{s.label}</div>
                <div className="text-[10px] text-gray-400 mt-0.5 leading-snug">{s.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Recent bookings */}
        {!bookingsLoaded && <SkeletonList count={2} label="Loading bookings" />}
        {myBookings.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="font-extrabold text-gray-900">Recent Bookings</h2>
              <button onClick={() => goTo("bookings")} className="text-xs text-orange-500 font-bold">See all →</button>
            </div>
            <div className="space-y-2">
              {myBookings.slice(0, 2).map(b => {
                const svcIcon = ({ Groomer:"✂️", Trainer:"🐕‍🦺", Walker:"🦮", Boarding:"🏠", Vet:"🏥" })[b.service_type] || "📋";
                const svcColor = ({ Groomer:"bg-violet-100", Trainer:"bg-blue-100", Walker:"bg-green-100", Boarding:"bg-amber-100", Vet:"bg-emerald-100" })[b.service_type] || "bg-orange-100";
                const st = b.assignment_status;
                const stCls = st==="confirmed" ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : st==="searching" ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-amber-50 text-amber-700 border-amber-200";
                const stLabel = st==="confirmed" ? "Confirmed" : st==="searching" ? "Finding Pro…" : st==="offered" ? "Pro Notified" : "Pending";
                return (
                  <button key={b.id} onClick={() => goTo("bookings")}
                    className="w-full bg-white rounded-2xl border border-gray-100 shadow-card p-3.5 flex items-center gap-3 text-left hover:border-orange-100 transition-all active:scale-[0.98]">
                    <div className={`w-11 h-11 ${svcColor} rounded-xl flex items-center justify-center text-xl shrink-0`}><Glyph e={svcIcon} /></div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-gray-800 text-sm truncate">{b.service_name || b.service_type}</div>
                      {b.scheduled_at && <div className="text-xs text-gray-400 mt-0.5">{fmtDate(b.scheduled_at)}</div>}
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${stCls}`}>{stLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* My Pets carousel */}
        {pets.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-extrabold text-gray-900">My Pets</h2>
              <button onClick={() => goTo("pets")} className="text-xs text-orange-500 font-bold">See all →</button>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-hide">
              {loadingPets && [1,2,3].map(i => (
                <div key={i} className="shrink-0 w-24 h-24 rounded-2xl skeleton-shimmer" />
              ))}
              {pets.map(p => (
                <button key={p.id} onClick={() => openPet(p.id)}
                  className="shrink-0 bg-white rounded-2xl border border-gray-100 shadow-card hover:shadow-card-hover hover:border-orange-100 p-3 text-center w-24 transition-all active:scale-[0.95]">
                  <div className="text-4xl mb-1.5"><Glyph e={speciesEmoji(p.species)} /></div>
                  <div className="text-xs font-bold text-gray-800 truncate">{p.name}</div>
                  <div className="text-[10px] text-gray-400 mt-0.5 truncate">{p.breed.length > 8 ? p.breed.slice(0,8)+"…" : p.breed}</div>
                </button>
              ))}
              <button onClick={() => { setForm({species:"dog"}); setModal("addPet"); }}
                className="shrink-0 w-24 border-2 border-dashed border-orange-200 text-orange-400 rounded-2xl p-3 text-center hover:bg-orange-50 transition-colors flex flex-col items-center justify-center">
                <span className="text-2xl mb-1">+</span>
                <span className="text-[10px] font-bold">Add Pet</span>
              </button>
            </div>
          </div>
        )}

        {/* No pets CTA */}
        {pets.length === 0 && !loadingPets && (
          <div className="bg-white rounded-3xl border-2 border-dashed border-orange-200 p-8 text-center">
            <div className="text-5xl mb-3"><Glyph e="🐾" /></div>
            <h3 className="font-extrabold text-gray-900 mb-1">Add your first pet</h3>
            <p className="text-gray-400 text-sm mb-5">Track grooming, vet visits & more.</p>
            <button onClick={() => { setForm({species:"dog"}); setModal("addPet"); }}
              className="btn-primary px-8 py-2.5 rounded-2xl text-sm w-auto inline-flex">
              + Add Pet
            </button>
          </div>
        )}

        {/* Upcoming vet reminders */}
        {allUpcoming.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg"><Glyph e="💉" /></span>
                <h2 className="font-extrabold text-gray-900">Upcoming ({allUpcoming.length})</h2>
              </div>
              <button
                onClick={() => { setBookingForm(f => ({ ...f, service_type: "Vet", service_name: "" })); setBookingStep(2); setModal("bookService"); }}
                className="text-xs font-bold text-amber-700 bg-amber-200 px-3 py-1 rounded-xl hover:bg-amber-300 transition-all">
                Book Vet →
              </button>
            </div>
            {allUpcoming.slice(0, 3).map((v, i) => (
              <button key={i} onClick={() => openPet(v.petId)}
                className="w-full flex items-center justify-between py-2.5 border-b border-amber-100 last:border-0 text-sm text-left">
                <span className="font-semibold text-gray-800">{v.petName} · {v.detail}</span>
                <Bdg text={daysUntil(v.nextDue)===0 ? "Today" : `${daysUntil(v.nextDue)}d`} cls="bg-amber-200 text-amber-800" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>);
}
