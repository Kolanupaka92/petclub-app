// Author: Sai Kolanupaka
// "home" tab split out of ProDashboard.jsx; receives the parent state it uses as props.
import { PawLogo, StatCard, Bdg } from "../../../shared/ui.jsx";
import { Glyph } from "../../../components/Icon.jsx";
import { rIcon, fmtTime, aStatusLabel, sColor } from "../../../shared/proData.js";
import { api } from "../../../api.js";

export function HomeTab({ available, completedBk, grad, isVerified, onLogout, profile, session, setAvailable, showToast, subRole, todayBk }) {
  return (<div className="max-w-2xl mx-auto">
            <div className={`bg-gradient-to-br ${grad} px-5 pt-8 pb-16`}>
              <div className="flex items-center justify-between mb-6 md:hidden">
                <div className="flex items-center gap-2"><PawLogo sz={28}/><span className="font-extrabold text-white">PETclub</span></div>
                <button onClick={onLogout} className="text-white/70 text-xs border border-white/20 px-3 py-1.5 rounded-full">Sign out</button>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-4xl text-white border border-white/20"><Glyph e={rIcon(subRole)} /></div>
                <div className="flex-1">
                  <div className="text-white/70 text-sm font-medium">Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}</div>
                  <div className="text-white text-2xl font-extrabold leading-tight mt-0.5">{(profile?.name || session.name || "Pro").split(" ")[0]}</div>
                  <div className="text-white/60 text-sm mt-0.5">{subRole} · {profile?.city || "Set your city"}</div>
                </div>
                {isVerified && (
                  <div className={`text-white text-xs font-bold px-3 py-1.5 rounded-full border ${available ? "bg-emerald-500/80 border-emerald-400/40" : "bg-gray-500/60 border-white/10"}`}>
                    {available ? "Online" : "Offline"}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 -mt-8">
              {!isVerified ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-4 flex items-center gap-3 shadow-sm">
                  <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center text-xl shrink-0"><Glyph e="⏳" /></div>
                  <div>
                    <div className="font-bold text-amber-800 text-sm">Verification Under Review</div>
                    <div className="text-xs text-amber-700 mt-0.5">Your profile is being reviewed · Expected 24–48 hrs</div>
                  </div>
                </div>
              ) : (
                <div className={`rounded-2xl p-4 mb-4 shadow-sm border transition-colors ${available ? "bg-emerald-50 border-emerald-200" : "bg-gray-50 border-gray-200"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 transition-colors ${available ? "bg-emerald-100" : "bg-gray-100"}`}>
                        <Glyph e={available ? "🟢" : "⏸"} className={available ? "text-emerald-600" : "text-gray-500"} />
                      </div>
                      <div className="min-w-0">
                        <div className={`font-bold text-sm ${available ? "text-emerald-800" : "text-gray-700"}`}>
                          {available ? "Online — Accepting Bookings" : "Offline — Not Accepting Bookings"}
                        </div>
                        <div className={`text-xs mt-0.5 ${available ? "text-emerald-600" : "text-gray-400"}`}>
                          {available ? "Customers can find & book you" : "You won't receive new requests"}
                        </div>
                      </div>
                    </div>
                    {/* Toggle switch */}
                    <button
                      onClick={async () => {
                        const next = !available;
                        setAvailable(next); // optimistic
                        try {
                          await api.setAvailability(next);
                          showToast(next ? "You're now Online" : "You're now Offline");
                        } catch (e) {
                          setAvailable(!next); // revert on failure
                          showToast(e.message || "Failed to update availability", "error");
                        }
                      }}
                      className={`relative w-14 h-7 rounded-full transition-colors duration-300 flex-shrink-0 focus:outline-none ${available ? "bg-emerald-500" : "bg-gray-300"}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow-sm transition-transform duration-300 ${available ? "translate-x-7" : "translate-x-0"}`}/>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 mb-4">
                <StatCard icon="📅" label="Today"     value={todayBk.length}    gradient="bg-gradient-to-br from-blue-500 to-blue-600"/>
                <StatCard icon="✅" label="Completed" value={completedBk.length} gradient="bg-gradient-to-br from-emerald-500 to-teal-600"/>
                <StatCard icon="⭐" label="Rating"    value={profile?.rating ?? "—"} gradient="bg-gradient-to-br from-amber-500 to-orange-500"/>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm mb-4">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
                  <h2 className="font-bold text-gray-800">Today's Schedule</h2>
                  <span className="text-xs text-gray-400 font-medium">{todayBk.length} appointment{todayBk.length !== 1 ? "s" : ""}</span>
                </div>
                {todayBk.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <div className="text-3xl mb-2"><Glyph e="📭" /></div>
                    <div className="text-sm text-gray-400">{isVerified ? "No appointments today!" : "Appears after verification."}</div>
                  </div>
                ) : todayBk.map(b => (
                  <div key={b.id} className="flex items-center gap-3 px-4 py-3 border-b border-gray-50 last:border-0">
                    <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-lg shrink-0"><Glyph e="🐕" /></div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-gray-800 truncate">{b.service_name || b.service_type || "Service"}</div>
                      <div className="text-xs text-gray-400">{fmtTime(b.scheduled_at)}</div>
                    </div>
                    <Bdg text={aStatusLabel(b.assignment_status || b.status)} cls={sColor(b.assignment_status || b.status)}/>
                  </div>
                ))}
              </div>
            </div>
          </div>);
}
