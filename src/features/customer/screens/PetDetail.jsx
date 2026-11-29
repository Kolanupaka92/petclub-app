// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { speciesEmoji, VACCINE_SCHEDULE, daysUntil, today, TAB_META } from "../customerData.js";
import { PET_PASSPORT_ENABLED } from "../appShared.jsx";
import { fmtDate, TC } from "../../../data/mockData.js";
import { Stars, Bdg } from "../ui.jsx";

export function PetDetail({ activeTab, goTo, isUSD, openHealthScan, pet, setActiveTab, setBookingForm, setBookingStep, setForm, setModal }) {
    if (!pet) return null;
    const list = pet.records[activeTab] || [];
    return (
      <div className="p-4 animate-fade-in">
        <button onClick={() => goTo("pets")} className="inline-flex items-center gap-1.5 text-sm text-orange-500 font-bold mb-4 hover:text-orange-600">
          ← Back
        </button>
        <div className={`rounded-2xl p-5 mb-4 ${pet.species==="dog"?"bg-gradient-to-br from-orange-50 to-amber-100":"bg-gradient-to-br from-purple-50 to-pink-100"}`}>
          <div className="flex items-start gap-4">
            <div className="text-6xl"><Glyph e={speciesEmoji(pet.species)} /></div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-extrabold text-gray-900">{pet.name}</h1>
              <p className="text-gray-500 text-sm mt-0.5">{pet.breed || "Mixed"}{pet.gender ? ` · ${pet.gender}` : ""}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {pet.age && <span className="bg-white/70 text-gray-700 text-xs font-semibold px-2.5 py-1 rounded-full"><Glyph e="🎂" /> {pet.age}</span>}
                {pet.weight && <span className="bg-white/70 text-gray-700 text-xs font-semibold px-2.5 py-1 rounded-full"><Glyph e="⚖️" /> {pet.weight}</span>}
                {pet.color && <span className="bg-white/70 text-gray-700 text-xs font-semibold px-2.5 py-1 rounded-full"><Glyph e="🎨" /> {pet.color}</span>}
                {pet.dob && <span className="bg-white/70 text-gray-700 text-xs font-semibold px-2.5 py-1 rounded-full"><Glyph e="📅" /> {pet.dob}</span>}
              </div>
              {pet.chip && <p className="text-xs text-gray-500 mt-1.5"><Glyph e="🔖" /> Chip: <span className="font-mono">{pet.chip}</span></p>}
              {pet.insurance && <p className="text-xs text-gray-500 mt-0.5"><Glyph e="🛡️" /> {pet.insurance}</p>}
              {pet.health_notes && (
                <div className="mt-2 bg-rose-50/80 border border-rose-200 rounded-xl px-3 py-2">
                  <p className="text-xs font-bold text-rose-700 mb-0.5"><Glyph e="⚕️" /> Health Notes</p>
                  <p className="text-xs text-rose-800 leading-relaxed">{pet.health_notes}</p>
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                setForm({ name: pet.name, species: pet.species, breed: pet.breed, age: pet.age, dob: pet.dob, weight: pet.weight, gender: pet.gender, color: pet.color, chip: pet.chip, insurance: pet.insurance, health_notes: pet.health_notes || "" });
                setModal("editPet");
              }}
              className="flex-1 bg-white/60 hover:bg-white/80 text-gray-700 font-bold py-2 rounded-xl text-xs transition-all border border-white/40">
              <Glyph e="✏️" /> Edit
            </button>
            <button
              onClick={() => {
                setBookingForm(f => ({ ...f, service_type: "", service_name: "", pet_id: pet.id, pet_size: "" }));
                setBookingStep(1);
                setModal("bookService");
              }}
              className="flex-1 bg-orange-500 hover:bg-orange-600 text-white font-bold py-2 rounded-xl text-xs transition-all shadow-sm">
              <Glyph e="📅" /> Book for {pet.name}
            </button>
          </div>
        </div>

        {/* ── Vaccine Passport ── */}
        {(() => {
          const speciesKey = pet.species || "dog";
          const relevantVax = VACCINE_SCHEDULE.filter(v => v.species.includes(speciesKey));
          // For each vaccine type, find the most recent vet record that matches
          const passport = relevantVax.map(vax => {
            const match = (pet.records.vet || [])
              .filter(r => r.detail === vax.name)
              .sort((a, b) => new Date(b.date) - new Date(a.date))[0];
            if (!match) return { ...vax, status: "never", nextDue: null };
            const d = match.nextDue || match.next_due;
            if (!d) return { ...vax, status: "recorded", nextDue: null };
            const days = daysUntil(d);
            const status = days < 0 ? "overdue" : days <= 14 ? "soon" : "ok";
            return { ...vax, status, nextDue: d, daysLeft: days };
          });
          const statusMeta = {
            ok:       { cls: "bg-green-100 text-green-700 border-green-200",  badge: "✅" },
            soon:     { cls: "bg-amber-100 text-amber-700 border-amber-200",  badge: "⚠️" },
            overdue:  { cls: "bg-red-100   text-red-700   border-red-200",    badge: "❌" },
            recorded: { cls: "bg-blue-100  text-blue-700  border-blue-200",   badge: "📋" },
            never:    { cls: "bg-gray-100  text-gray-500  border-gray-200",   badge: "➕" },
          };
          return (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-extrabold text-gray-600 uppercase tracking-wide"><Glyph e="💉" /> Health Passport</p>
                <div className="flex items-center gap-3">
                  {/* Digital passport scan — US accounts only for now (see
                      isUSRegion on the backend, which independently enforces
                      this even if a client were ever tricked into showing it). */}
                  {isUSD && PET_PASSPORT_ENABLED && (
                    <button onClick={() => openHealthScan(pet.id)}
                      className="text-xs font-bold text-blue-500 hover:text-blue-600"><Glyph e="📸" /> Scan Card</button>
                  )}
                  <button onClick={() => { setActiveTab("vet"); setForm({ date: today(), service: "Vaccination" }); setModal("addRecord"); }}
                    className="text-xs font-bold text-rose-500 hover:text-rose-600">+ Add</button>
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                {passport.map(v => {
                  const sm = statusMeta[v.status];
                  return (
                    <div key={v.name} className={`shrink-0 border rounded-2xl px-3 py-2 min-w-[108px] ${sm.cls}`}>
                      <div className="flex items-center gap-1 mb-1">
                        <span className="text-base"><Glyph e={v.icon} /></span>
                        <span className="text-[9px] font-black uppercase tracking-wide"><Glyph e={sm.badge} /></span>
                      </div>
                      <p className="text-[10px] font-extrabold leading-tight mb-0.5">{v.name}</p>
                      <p className="text-[9px] opacity-75">
                        {v.status === "never"    ? "Never recorded"
                        : v.status === "recorded" ? "No due date set"
                        : v.status === "overdue"  ? `${Math.abs(v.daysLeft)}d overdue`
                        : v.status === "soon"     ? `Due in ${v.daysLeft}d`
                        : `Due ${fmtDate(v.nextDue)}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 mb-3">
          {Object.entries(TAB_META).map(([t, m]) => {
            const cnt = pet.records[t]?.length || 0;
            const tabColors = { grooming:"bg-blue-500 shadow-blue-200", training:"bg-purple-500 shadow-purple-200", food:"bg-green-500 shadow-green-200", vet:"bg-rose-500 shadow-rose-200" };
            return (
              <button key={t} onClick={() => setActiveTab(t)}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 shadow-sm ${activeTab===t ? `${tabColors[t]} text-white` : "bg-white border border-gray-200 text-gray-600 hover:border-orange-200"}`}>
                <Glyph e={m.icon} /> {m.label}
                {cnt > 0 && <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab===t ? "bg-white/25 text-white" : "bg-gray-100 text-gray-500"}`}>{cnt}</span>}
              </button>
            );
          })}
        </div>

        <button onClick={() => { setForm({ date: today() }); setModal("addRecord"); }}
          className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-orange-200 text-orange-500 font-bold py-3.5 rounded-2xl hover:bg-orange-50 transition-colors mb-3 text-sm">
          + Add {TAB_META[activeTab].label} Record
        </button>

        <div className="space-y-3">
          {list.length === 0
            ? <div className="text-center py-10 text-gray-300"><div className="text-4xl mb-2">{TAB_META[activeTab].icon}</div><div className="font-bold text-gray-400">No {TAB_META[activeTab].label.toLowerCase()} records yet</div></div>
            : list.map(r => {
              const isVax = activeTab === "vet" && VACCINE_SCHEDULE.some(v => v.detail === r.detail || v.name === r.detail);
              const nextDue = r.nextDue || r.next_due;
              const dueDays = nextDue ? daysUntil(nextDue) : null;
              const dueStatus = dueDays === null ? null : dueDays < 0 ? "overdue" : dueDays <= 14 ? "soon" : "ok";
              const dueBdg = dueStatus === "overdue"
                ? { text: `${Math.abs(dueDays)}d overdue`, cls: "bg-red-100 text-red-700" }
                : dueStatus === "soon"
                ? { text: `Due in ${dueDays}d`, cls: "bg-amber-100 text-amber-700" }
                : nextDue ? { text: `Next: ${fmtDate(nextDue)}`, cls: "bg-green-100 text-green-700" }
                : null;
              return (
                <div key={r.id} className={`bg-white rounded-2xl border-l-4 ${TC[activeTab]?.border||"border-gray-200"} border border-gray-100 p-4 shadow-card animate-fade-in`}>
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      {isVax && <span className="text-base shrink-0"><Glyph e="💉" /></span>}
                      <p className="font-bold text-sm text-gray-900 truncate">{r.service||r.session||r.product||r.detail}</p>
                    </div>
                    {r.cost && <span className="text-xs font-semibold text-gray-500 shrink-0">{r.cost}</span>}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{r.by||r.brand||r.vet}{r.clinic?` · ${r.clinic}`:""} · {fmtDate(r.date)}</p>
                  {r.rating > 0 && <div className="mt-1.5"><Stars n={r.rating} /></div>}
                  {r.notes && <p className="text-xs text-gray-400 mt-2 italic border-t border-gray-50 pt-2">&ldquo;{r.notes}&rdquo;</p>}
                  {dueBdg && <div className="mt-2"><Bdg text={dueBdg.text} cls={dueBdg.cls} /></div>}
                </div>
              );
            })
          }
        </div>
      </div>
    );
  }
