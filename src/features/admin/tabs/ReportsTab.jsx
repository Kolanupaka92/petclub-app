// Author: Sai Kolanupaka
// "reports" tab split out of AdminDashboard.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { api } from "../../../api.js";

export function ReportsTab({ revenueData, revenueFrom, revenueLoading, revenueTo, setRevenueData, setRevenueFrom, setRevenueLoading, setRevenueTo, showToast }) {
  return (<div className="max-w-2xl mx-auto px-5 py-6 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h1 className="text-xl font-extrabold text-gray-800"><Glyph e="📈" /> Revenue Report</h1>
                <p className="text-sm text-gray-400 mt-0.5">Earnings by professional — platform vs provider split</p>
              </div>
            </div>

            {/* Date range picker */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h2 className="text-sm font-bold text-gray-700 mb-3">Date Range</h2>
              <div className="flex gap-3 flex-wrap">
                <div className="flex-1 min-w-[140px]">
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">From</label>
                  <input type="date" value={revenueFrom} onChange={e => setRevenueFrom(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"/>
                </div>
                <div className="flex-1 min-w-[140px]">
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">To</label>
                  <input type="date" value={revenueTo} onChange={e => setRevenueTo(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"/>
                </div>
                <div className="flex items-end">
                  <button disabled={revenueLoading}
                    onClick={async () => {
                      setRevenueLoading(true);
                      try { const r = await api.revenueReport(revenueFrom, revenueTo); setRevenueData(r); }
                      catch (e) { showToast(e.message, "error"); }
                      finally { setRevenueLoading(false); }
                    }}
                    className="px-5 py-2.5 bg-gray-900 text-white text-sm font-bold rounded-xl hover:bg-gray-700 disabled:opacity-60 transition flex items-center gap-2">
                    {revenueLoading ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>Loading…</> : "Run Report"}
                  </button>
                </div>
              </div>
              {/* Quick range presets */}
              <div className="flex gap-2 mt-3 flex-wrap">
                {[
                  { l:"This Month",   fn: () => { const d = new Date(); d.setDate(1); setRevenueFrom(d.toISOString().slice(0,10)); setRevenueTo(new Date().toISOString().slice(0,10)); } },
                  { l:"Last 7 Days",  fn: () => { const d = new Date(); d.setDate(d.getDate()-7); setRevenueFrom(d.toISOString().slice(0,10)); setRevenueTo(new Date().toISOString().slice(0,10)); } },
                  { l:"Last 30 Days", fn: () => { const d = new Date(); d.setDate(d.getDate()-30); setRevenueFrom(d.toISOString().slice(0,10)); setRevenueTo(new Date().toISOString().slice(0,10)); } },
                  { l:"All Time",     fn: () => { setRevenueFrom("2024-01-01"); setRevenueTo(new Date().toISOString().slice(0,10)); } },
                ].map(p => (
                  <button key={p.l} onClick={p.fn}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full bg-gray-50 border border-gray-200 text-gray-600 hover:bg-orange-50 hover:border-orange-200 hover:text-orange-600 transition">
                    {p.l}
                  </button>
                ))}
              </div>
            </div>

            {!revenueData && !revenueLoading && (
              <div className="text-center py-12 text-gray-400">
                <div className="text-5xl mb-3"><Glyph e="📈" /></div>
                <p className="font-semibold text-gray-500">Select a date range and run the report</p>
              </div>
            )}

            {revenueData && (() => {
              const rows     = revenueData.rows || revenueData.report || [];
              const summary  = revenueData.summary || {};
              const gross    = summary.total_gross    ?? rows.reduce((s,r) => s + parseFloat(r.gross_revenue || r.total_revenue || r.total || 0), 0);
              const platform = summary.platform_total ?? rows.reduce((s,r) => s + parseFloat(r.platform_fee || 0), 0);
              const provider = summary.provider_total ?? rows.reduce((s,r) => s + parseFloat(r.provider_earnings || 0), 0);
              return (
                <>
                  {/* Summary banner — server-aggregated, mixed INR+USD */}
                  <div className="bg-gray-900 rounded-2xl p-5 grid grid-cols-3 gap-4 text-center">
                    <div><div className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-1">Gross Revenue</div><div className="text-white text-xl font-extrabold">₹{parseFloat(gross).toLocaleString()}</div></div>
                    <div><div className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-1">PETclub Net</div><div className="text-orange-400 text-xl font-extrabold">₹{parseFloat(platform).toLocaleString()}</div></div>
                    <div><div className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-1">Providers</div><div className="text-emerald-400 text-xl font-extrabold">₹{parseFloat(provider).toLocaleString()}</div></div>
                  </div>
                  <div className="text-[10px] text-gray-400 text-center mt-1"><Glyph e="⚠️" /> Report totals are server-aggregated — INR and USD amounts are summed together. Use the Bookings tab for per-currency breakdown.</div>

                  {/* Per-professional breakdown */}
                  {rows.length > 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                      <div className="px-5 py-3 border-b border-gray-50 flex items-center justify-between">
                        <h2 className="font-bold text-gray-700 text-sm">By Professional</h2>
                        <span className="text-xs text-gray-400">{rows.length} professionals</span>
                      </div>
                      <div className="divide-y divide-gray-50">
                        {rows.map((r, i) => {
                          const rowGross = parseFloat(r.gross_revenue || r.total_revenue || r.total || 0);
                          const rowPro   = parseFloat(r.provider_earnings || rowGross * 0.45 || 0);
                          const rowPlat  = parseFloat(r.platform_fee || rowGross * 0.55 || 0);
                          return (
                            <div key={i} className="px-5 py-3.5">
                              <div className="flex items-center gap-3 mb-2">
                                <div className="w-9 h-9 bg-gray-100 rounded-xl flex items-center justify-center text-base shrink-0">
                                  <Glyph e={({Groomer:"✂️",Trainer:"🐕‍🦺",Vet:"🏥",Walker:"🦮",Boarding:"🏠"})[r.sub_role] || "🧑‍💼"} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="font-semibold text-sm text-gray-800 truncate">{r.name || r.professional_name || "—"}</div>
                                  <div className="text-xs text-gray-400">{r.sub_role || "—"} · {r.bookings_count ?? r.total_bookings ?? r.count ?? 0} bookings</div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-sm font-extrabold text-gray-800">₹{rowGross.toLocaleString()}</div>
                                  <div className="text-xs text-gray-400">gross (mixed)</div>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="bg-emerald-50 rounded-lg px-3 py-1.5 flex items-center justify-between">
                                  <span className="text-xs text-emerald-600 font-medium">Provider gets</span>
                                  <span className="text-xs font-extrabold text-emerald-700">₹{rowPro.toLocaleString()}</span>
                                </div>
                                <div className="bg-orange-50 rounded-lg px-3 py-1.5 flex items-center justify-between">
                                  <span className="text-xs text-orange-500 font-medium">Platform gets</span>
                                  <span className="text-xs font-extrabold text-orange-600">₹{rowPlat.toLocaleString()}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
                      <div className="text-4xl mb-3"><Glyph e="📭" /></div>
                      <p className="font-semibold text-gray-500">No completed bookings in this range</p>
                    </div>
                  )}
                </>
              );
            })()}
          </div>);
}
