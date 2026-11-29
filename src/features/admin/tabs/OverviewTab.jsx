// Author: Sai Kolanupaka
// "overview" tab split out of AdminDashboard.jsx; receives the parent state it uses as props.
import { StatCard, Bdg } from "../../../shared/ui.jsx";
import { Glyph } from "../../../components/Icon.jsx";
import { fmtDate, sColor, rIcon, roleLabel } from "../../../shared/proData.js";

export function OverviewTab({ bookings, completedAll, health, healthLastAt, healthRefreshing, pending, refreshHealth, revINR, revUSD, setView, stats, users }) {
  return (<div className="max-w-3xl mx-auto">
            <div className="bg-gradient-to-br from-gray-900 to-gray-800 px-6 pt-8 pb-16">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-white text-2xl font-extrabold mb-1">Admin Dashboard</h1>
                  <p className="text-gray-400 text-sm">PETclub · Super Admin</p>
                  <div className={`text-xs mt-1 font-semibold ${health ? "text-emerald-400" : "text-gray-500"}`}>
                    {health ? "● Platform Live" : "● Checking…"}
                  </div>
                </div>
                <div className="hidden md:block text-right">
                  <div className="text-xs text-gray-500">{new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</div>
                </div>
              </div>
            </div>
            <div className="px-5 -mt-8">
              {/* ── KPI Cards ── */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <StatCard icon="👥" label="Total Users"    value={stats?.users ?? users.length}  gradient="bg-gradient-to-br from-blue-500 to-blue-700"     onClick={() => setView("users")}/>
                <StatCard icon="✅" label="Verified Pros"  value={stats?.verified_pros ?? 0}     gradient="bg-gradient-to-br from-emerald-500 to-teal-600"  onClick={() => setView("users")}/>
                <StatCard icon="⏳" label="Pending Review" value={pending.length} sub={pending.length > 0 ? "Needs action" : "All clear!"} gradient="bg-gradient-to-br from-amber-500 to-orange-500" onClick={() => pending.length && setView("verify")}/>
                <StatCard icon="🗺️" label="Live Trips"     value={bookings.filter(b=>["on_the_way","in_progress"].includes(b.assignment_status)).length} sub={bookings.filter(b=>["on_the_way","in_progress"].includes(b.assignment_status)).length > 0 ? "Active now" : "All quiet"} gradient="bg-gradient-to-br from-violet-500 to-purple-600" onClick={() => setView("live")}/>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <StatCard icon="📅" label="Total Bookings" value={bookings.length}  gradient="bg-gradient-to-br from-gray-600 to-gray-800" onClick={() => setView("bookings")}/>
                <StatCard icon="🏁" label="Completion Rate" value={bookings.length ? `${Math.round(bookings.filter(b=>b.status==="completed").length/bookings.length*100)}%` : "—"} sub={`${bookings.filter(b=>b.status==="completed").length} done`} gradient="bg-gradient-to-br from-teal-500 to-cyan-600" onClick={() => setView("bookings")}/>
              </div>
              {/* Revenue card — split INR / USD */}
              <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl p-4 mb-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-gray-400 text-xs font-semibold uppercase tracking-wide mb-1">Gross Revenue (Customer Paid)</div>
                    <div className="text-white text-2xl font-extrabold">
                      ₹{revINR.gross.toLocaleString("en-IN")}
                      {revUSD.count > 0 && <span className="text-gray-300 text-lg font-semibold"> · ${revUSD.gross.toLocaleString("en-US")}</span>}
                    </div>
                    <div className="text-gray-400 text-xs mt-1">
                      {completedAll.length} completed · {revINR.count} INR · {revUSD.count} USD
                    </div>
                  </div>
                  <div className="text-5xl opacity-30"><Glyph e="💰" /></div>
                </div>

                {/* India (INR) */}
                <div className="mb-2">
                  <div className="text-gray-500 text-[10px] font-bold uppercase tracking-wide mb-1.5">🇮🇳 India (₹)</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white/5 rounded-xl p-2 text-center">
                      <div className="text-gray-400 text-[10px] font-semibold mb-0.5">Gross</div>
                      <div className="text-white font-extrabold text-xs">₹{revINR.gross.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2 text-center">
                      <div className="text-gray-400 text-[10px] font-semibold mb-0.5">PETclub</div>
                      <div className="text-orange-400 font-extrabold text-xs">₹{revINR.platform.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2 text-center">
                      <div className="text-gray-400 text-[10px] font-semibold mb-0.5">Providers</div>
                      <div className="text-emerald-400 font-extrabold text-xs">₹{revINR.provider.toLocaleString("en-IN")}</div>
                    </div>
                  </div>
                </div>

                {/* USA (USD) — only shown when there are USD bookings */}
                {revUSD.count > 0 ? (
                  <div className="mt-2 pt-2 border-t border-white/10">
                    <div className="text-gray-500 text-[10px] font-bold uppercase tracking-wide mb-1.5">🇺🇸 USA ($)</div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-white/5 rounded-xl p-2 text-center">
                        <div className="text-gray-400 text-[10px] font-semibold mb-0.5">Gross</div>
                        <div className="text-white font-extrabold text-xs">${revUSD.gross.toLocaleString("en-US")}</div>
                      </div>
                      <div className="bg-white/5 rounded-xl p-2 text-center">
                        <div className="text-gray-400 text-[10px] font-semibold mb-0.5">PETclub</div>
                        <div className="text-orange-400 font-extrabold text-xs">${revUSD.platform.toLocaleString("en-US")}</div>
                      </div>
                      <div className="bg-white/5 rounded-xl p-2 text-center">
                        <div className="text-gray-400 text-[10px] font-semibold mb-0.5">Providers</div>
                        <div className="text-emerald-400 font-extrabold text-xs">${revUSD.provider.toLocaleString("en-US")}</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 pt-2 border-t border-white/10 text-center">
                    <span className="text-gray-600 text-[10px]">🇺🇸 No USD bookings yet</span>
                  </div>
                )}
              </div>

              {/* ── Role distribution ── */}
              {(() => {
                const customers  = users.filter(u => u.role === "customer").length;
                const groomers   = users.filter(u => u.professional_profiles?.[0]?.sub_role === "Groomer").length;
                const trainers   = users.filter(u => u.professional_profiles?.[0]?.sub_role === "Trainer").length;
                const vets       = users.filter(u => u.professional_profiles?.[0]?.sub_role === "Vet").length;
                const walkers    = users.filter(u => u.professional_profiles?.[0]?.sub_role === "Walker").length;
                const boarders   = users.filter(u => u.professional_profiles?.[0]?.sub_role === "Boarding").length;
                const total      = users.length || 1;
                const pros       = groomers + trainers + vets + walkers + boarders;
                return (
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="font-bold text-gray-800">User Mix</h2>
                      <div className="flex gap-3 text-xs text-gray-500">
                        <span><span className="font-bold text-blue-600">{customers}</span> owners</span>
                        <span><span className="font-bold text-violet-600">{pros}</span> pros</span>
                        <span className="font-bold text-gray-700">{total} total</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {[
                        { label:"Pet Owners", count:customers,  color:"bg-blue-400",   pct:Math.round(customers/total*100) },
                        { label:"Groomers",   count:groomers,   color:"bg-violet-400", pct:Math.round(groomers/total*100) },
                        { label:"Trainers",   count:trainers,   color:"bg-indigo-400", pct:Math.round(trainers/total*100) },
                        { label:"Vets",        count:vets,       color:"bg-emerald-400",pct:Math.round(vets/total*100) },
                        { label:"Walkers",     count:walkers,    color:"bg-green-400",  pct:Math.round(walkers/total*100) },
                        { label:"Boarders",    count:boarders,   color:"bg-amber-400",  pct:Math.round(boarders/total*100) },
                      ].map(row => (
                        <div key={row.label} className="flex items-center gap-3">
                          <span className="text-xs font-medium text-gray-600 w-28 shrink-0">{row.label}</span>
                          <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                            <div className={`h-2 rounded-full ${row.color} transition-all duration-500`} style={{ width: `${row.pct || 0}%` }}/>
                          </div>
                          <span className="text-xs font-bold text-gray-700 w-8 text-right">{row.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* ── Pending alert ── */}
              {pending.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 mb-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center text-xl shrink-0"><Glyph e="⚠️" /></div>
                    <div>
                      <div className="font-bold text-amber-800 text-sm">{pending.length} professional{pending.length !== 1 ? "s" : ""} await review</div>
                      <div className="text-xs text-amber-700">Approve or reject their applications</div>
                    </div>
                  </div>
                  <button onClick={() => setView("verify")} className="bg-amber-500 text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-amber-600 shrink-0 transition">Review →</button>
                </div>
              )}

              {/* ── Recent Bookings ── */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm mb-4">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                  <h2 className="font-bold text-gray-800">Recent Bookings</h2>
                  <button onClick={() => setView("bookings")} className="text-xs text-orange-500 font-semibold">View all →</button>
                </div>
                {bookings.length === 0 ? <div className="px-5 py-8 text-center text-sm text-gray-400">No bookings yet.</div>
                : bookings.slice(0,6).map((b,i) => {
                  const assignBadge = {
                    confirmed:"✅", searching:"🔍", offered:"📤", no_pros_available:"⚠️"
                  }[b.assignment_status] || "";
                  return (
                    <div key={i} className="flex items-center gap-3 px-5 py-3 border-b border-gray-50 last:border-0">
                      <div className="w-9 h-9 bg-orange-50 rounded-xl flex items-center justify-center text-base shrink-0">
                        <Glyph e={({ Groomer:"✂️", Trainer:"🐕‍🦺", Vet:"🏥", Walker:"🦮", Boarding:"🏠" })[b.service_type] || "🐕"} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-800 truncate">{b.service_name || b.service_type || "Service"}</div>
                        <div className="text-xs text-gray-400">{b.scheduled_at ? fmtDate(b.scheduled_at) : "—"} {assignBadge && `· ${assignBadge} ${b.assignment_status}`}</div>
                      </div>
                      <Bdg text={b.status} cls={sColor(b.status)}/>
                    </div>
                  );
                })}
              </div>

              {/* ── Recent Users ── */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm mb-4">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                  <h2 className="font-bold text-gray-800">Recent Users</h2>
                  <button onClick={() => setView("users")} className="text-xs text-orange-500 font-semibold">View all →</button>
                </div>
                {users.slice(0,5).map(u => {
                  const proRole = u.professional_profiles?.[0]?.sub_role;
                  return (
                    <div key={u.id} className="flex items-center gap-3 px-5 py-3 border-b border-gray-50 last:border-0">
                      <div className="w-9 h-9 bg-gray-100 rounded-xl flex items-center justify-center text-base shrink-0"><Glyph e={rIcon(proRole || u.role)} /></div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-800 truncate">{u.name || "—"}</div>
                        <div className="text-xs text-gray-400 capitalize">{proRole || roleLabel(u.role)} · {u.phone}</div>
                      </div>
                      <Bdg text={u.is_active ? "active" : "suspended"} cls={sColor(u.is_active ? "active" : "suspended")}/>
                    </div>
                  );
                })}
              </div>

              {/* ── Platform Status — driven from /health API ── */}
              <div className="bg-gray-50 rounded-2xl border border-gray-100 p-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-gray-700 text-sm"><Glyph e="⚙️" /> Platform Status</h2>
                  <div className="flex items-center gap-2">
                    {healthLastAt && (
                      <span className="text-[10px] text-gray-400">
                        {healthLastAt.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit", second:"2-digit" })}
                      </span>
                    )}
                    <button
                      onClick={refreshHealth}
                      disabled={healthRefreshing}
                      className="text-[11px] font-semibold text-orange-500 border border-orange-200 bg-orange-50 px-2.5 py-1 rounded-lg hover:bg-orange-100 transition disabled:opacity-50 flex items-center gap-1">
                      <Glyph e={healthRefreshing ? "⏳" : "↻"} /> Refresh
                    </button>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  {(() => {
                    const svcs = health?.services || {};
                    // Backend returns "" (empty string) for healthy, "...unreachable" for broken,
                    // or a pending/not-configured message for intentionally absent services.
                    const ok     = v => v === "" || (typeof v === "string" && v.startsWith("✅"));
                    const broken = v => typeof v === "string" && v.length > 0 && v.includes("unreachable");
                    const hColor = v => ok(v) ? "text-emerald-600" : broken(v) ? "text-red-600" : "text-gray-400";
                    // Use 'in' check so "" (healthy empty string) is not treated as missing
                    const has    = key => svcs != null && key in svcs;
                    const svcStr = (raw) => {
                      if (raw === "") return "✅";
                      if (raw == null) return "—";
                      // strip leading non-word chars (emoji prefix), then clean known suffixes
                      return raw.replace(/^[^\w]+\s*/u, '').trim()
                        .replace(' live','').replace(' configured','')
                        .replace('(set FIREBASE_SERVICE_ACCOUNT_JSON)','').replace('(set env vars)','')
                        .replace('(email fallback active)','email fallback')
                        .replace('not configured','email fallback').replace('pending','pending')
                        .trim() || '—';
                    };
                    const rows = [
                      { label:"Backend API",  val: health ? (ok(svcs.supabase) ? "Cloud Run" : broken(svcs.supabase) ? "Cloud Run" : "Cloud Run") : "Checking…", color: health ? hColor(svcs.supabase) : "text-gray-400" },
                      { label:"Frontend",     val: "Vercel",                                                                              color: "text-emerald-600" },
                      { label:"Database",     val: has('supabase')      ? `Supabase ${svcStr(svcs.supabase)}`      : "Supabase —",           color: hColor(svcs.supabase) },
                      { label:"Auth / Push",  val: has('firebase_auth') ? `Firebase ${svcStr(svcs.firebase_auth)}` : "Firebase —",           color: hColor(svcs.firebase_auth) },
                      { label:"SMS Alerts",   val: has('twilio_sms')    ? `Twilio ${svcStr(svcs.twilio_sms)}`      : "email fallback",        color: hColor(svcs.twilio_sms) },
                      { label:"Email (SMTP)", val: has('zoho_smtp')     ? `Zoho ${svcStr(svcs.zoho_smtp)}`         : "Zoho —",               color: hColor(svcs.zoho_smtp) },
                      { label:"Payments",     val: ok(svcs.razorpay)   ? "Razorpay"                             : "Pending LLC",         color: ok(svcs.razorpay) ? "text-emerald-600" : "text-gray-400" },
                    ];
                    return rows.map(s => (
                      <div key={s.label} className="flex items-center justify-between bg-white rounded-xl px-3 py-2.5 border border-gray-100">
                        <span className="text-gray-500 font-medium">{s.label}</span>
                        <span className={`font-bold ${s.color}`}>{s.val}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
          </div>);
}
