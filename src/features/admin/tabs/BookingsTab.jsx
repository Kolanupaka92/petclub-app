// Author: Sai Kolanupaka
// "bookings" tab split out of AdminDashboard.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { EmptyState, Bdg } from "../../../shared/ui.jsx";
import { fmtDate, fmtTime, sColor } from "../../../shared/proData.js";
import { dialog } from "../../../components/Dialog.jsx";
import { api } from "../../../api.js";

export function BookingsTab({ bSearch, bService, bStatus, bookings, currencySymbol, openAssignModal, setBSearch, setBService, setBStatus, setBookings, showToast }) {
          const SERVICE_TYPES = ["All","Groomer","Trainer","Vet","Walker","Boarding"];
          const STATUS_TABS   = ["All","upcoming","completed","cancelled"];
          const filtered = bookings.filter(b => {
            const matchStatus  = bStatus  === "All" || b.status === bStatus;
            const matchService = bService === "All" || b.service_type === bService;
            const q = bSearch.trim().toLowerCase();
            const matchSearch  = !q || (b.users?.name || "").toLowerCase().includes(q) ||
                                 (b.service_name || b.service_type || "").toLowerCase().includes(q) ||
                                 (b.users?.phone || "").includes(q);
            return matchStatus && matchService && matchSearch;
          });
          const completedFiltered = filtered.filter(b=>b.status==="completed");
          const cfINR = completedFiltered.filter(b => (b.currency || "INR") !== "USD");
          const cfUSD = completedFiltered.filter(b => (b.currency || "INR") === "USD");
          const bRevINR = { gross: cfINR.reduce((s,b)=>s+parseFloat(b.total_amount||b.amount||0),0), platform: cfINR.reduce((s,b)=>s+parseFloat(b.platform_fee||0),0), provider: cfINR.reduce((s,b)=>s+parseFloat(b.provider_earnings||0),0) };
          const bRevUSD = { gross: cfUSD.reduce((s,b)=>s+parseFloat(b.total_amount||b.amount||0),0), platform: cfUSD.reduce((s,b)=>s+parseFloat(b.platform_fee||0),0), provider: cfUSD.reduce((s,b)=>s+parseFloat(b.provider_earnings||0),0) };
          return (
          <div className="max-w-2xl mx-auto px-5 py-6">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-2xl font-extrabold text-gray-800">Bookings</h1>
              <span className="text-sm text-gray-400">{filtered.length} / {bookings.length}</span>
            </div>

            {/* Status summary chips — clickable filters */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
              {[
                { l:"Upcoming",   v:bookings.filter(b=>b.status==="upcoming").length,   c:"bg-blue-50 text-blue-700",    s:"upcoming" },
                { l:"Completed",  v:bookings.filter(b=>b.status==="completed").length,  c:"bg-emerald-50 text-emerald-700", s:"completed" },
                { l:"Searching",  v:bookings.filter(b=>b.assignment_status==="searching").length, c:"bg-orange-50 text-orange-700", s:"All" },
                { l:"Confirmed",  v:bookings.filter(b=>b.assignment_status==="confirmed").length, c:"bg-violet-50 text-violet-700", s:"All" },
                { l:"En Route",v:bookings.filter(b=>["on_the_way","in_progress"].includes(b.assignment_status)).length, c:"bg-amber-50 text-amber-700", s:"All" },
              ].map(s => (
                <button key={s.l} onClick={() => setBStatus(s.s === bStatus ? "All" : s.s)}
                  className={`rounded-xl p-3 text-center transition ${s.c} ${bStatus === s.s && s.s !== "All" ? "ring-2 ring-offset-1 ring-current" : ""}`}>
                  <div className="text-lg font-extrabold">{s.v}</div>
                  <div className="text-xs font-semibold opacity-70">{s.l}</div>
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative mb-3">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"><Glyph e="🔍" /></span>
              <input value={bSearch} onChange={e => setBSearch(e.target.value)}
                placeholder="Search by customer name, phone, or service…"
                className="w-full border border-gray-200 rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 bg-white transition"/>
            </div>

            {/* Service type filter */}
            <div className="flex gap-2 mb-5 overflow-x-auto pb-1 -mx-1 px-1">
              {SERVICE_TYPES.map(t => (
                <button key={t} onClick={() => setBService(t)}
                  className={`text-xs font-semibold px-3 py-2 rounded-full whitespace-nowrap transition shrink-0 ${bService === t ? "bg-orange-500 text-white shadow-sm" : "bg-white border border-gray-200 text-gray-600"}`}>
                  {t === "All" ? "All Services" : <><Glyph e={({Groomer:"✂️",Trainer:"🐕‍🦺",Vet:"🏥",Walker:"🦮",Boarding:"🏠"})[t]} /> {t}</>}
                </button>
              ))}
            </div>

            {/* Revenue summary for filtered view */}
            {completedFiltered.length > 0 && (
              <div className="bg-gray-900 rounded-2xl p-4 mb-4 space-y-3">
                {/* INR row */}
                <div>
                  <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wide mb-1.5">🇮🇳 India (₹) · {cfINR.length} bookings</div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div><div className="text-[10px] text-gray-400 font-semibold">Gross</div><div className="text-white font-extrabold text-xs mt-0.5">₹{bRevINR.gross.toLocaleString("en-IN",{maximumFractionDigits:0})}</div></div>
                    <div><div className="text-[10px] text-gray-400 font-semibold">PETclub</div><div className="text-orange-400 font-extrabold text-xs mt-0.5">₹{bRevINR.platform.toLocaleString("en-IN",{maximumFractionDigits:0})}</div></div>
                    <div><div className="text-[10px] text-gray-400 font-semibold">Providers</div><div className="text-emerald-400 font-extrabold text-xs mt-0.5">₹{bRevINR.provider.toLocaleString("en-IN",{maximumFractionDigits:0})}</div></div>
                  </div>
                </div>
                {/* USD row — only if any USD bookings in this filter */}
                {cfUSD.length > 0 && (
                  <div className="pt-2 border-t border-white/10">
                    <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wide mb-1.5">🇺🇸 USA ($) · {cfUSD.length} bookings</div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div><div className="text-[10px] text-gray-400 font-semibold">Gross</div><div className="text-white font-extrabold text-xs mt-0.5">${bRevUSD.gross.toLocaleString("en-US",{maximumFractionDigits:0})}</div></div>
                      <div><div className="text-[10px] text-gray-400 font-semibold">PETclub</div><div className="text-orange-400 font-extrabold text-xs mt-0.5">${bRevUSD.platform.toLocaleString("en-US",{maximumFractionDigits:0})}</div></div>
                      <div><div className="text-[10px] text-gray-400 font-semibold">Providers</div><div className="text-emerald-400 font-extrabold text-xs mt-0.5">${bRevUSD.provider.toLocaleString("en-US",{maximumFractionDigits:0})}</div></div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {filtered.length === 0 ? <EmptyState icon="📅" title="No bookings match" desc="Try adjusting your search or filters."/> : (
              <div className="space-y-3">
                {filtered.map((b,i) => {
                  const assignBadge = {
                    confirmed:"Confirmed", searching:"Searching", offered:"Offered",
                    no_pros_available:"No Pros", cancelled:"Cancelled"
                  }[b.assignment_status] || b.assignment_status;
                  const custName = b.users?.name || b.users?.phone || null;
                  return (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base"><Glyph e={({Groomer:"✂️",Trainer:"🐕‍🦺",Vet:"🏥",Walker:"🦮",Boarding:"🏠"})[b.service_type] || "🐕"} /></span>
                          <div className="font-bold text-sm text-gray-800 truncate">{b.service_name || b.service_type || "Service"}</div>
                        </div>
                        {custName && (
                          <div className="flex items-center gap-1 text-xs text-blue-600 font-medium mt-0.5">
                            <span><Glyph e="👤" /></span><span>{custName}</span>
                          </div>
                        )}
                        <div className="text-xs text-gray-400 mt-0.5">{b.scheduled_at ? `${fmtDate(b.scheduled_at)} · ${fmtTime(b.scheduled_at)}` : "—"}</div>
                        {b.assignment_status && (
                          <div className="text-xs text-gray-500 mt-0.5">{assignBadge}</div>
                        )}
                      </div>
                      <Bdg text={b.status} cls={sColor(b.status)}/>
                    </div>
                    {/* Financial breakdown — only visible to admin */}
                    {(b.total_amount || b.amount) && (() => {
                      const isGroomer   = b.service_type === "Groomer";
                      const totalPaid   = parseFloat(b.total_amount || b.amount || 0);
                      const offerAmt    = parseFloat(b.petclub_offer_amount || 0);
                      const splitBase   = offerAmt > 0 ? Math.max(0, totalPaid - offerAmt) : totalPaid;
                      // Derive % labels from actual stored values where possible
                      const provEarned  = parseFloat(b.provider_earnings || (splitBase * (isGroomer ? 0.70 : 0.45)));
                      const platFee     = parseFloat(b.platform_fee     || (splitBase * (isGroomer ? 0.30 : 0.55)));
                      const provPct     = splitBase > 0 ? Math.round((provEarned / splitBase) * 100) : (isGroomer ? 70 : 45);
                      const platPct     = splitBase > 0 ? Math.round((platFee    / splitBase) * 100) : (isGroomer ? 30 : 55);
                      return (
                      <div className="mt-2 pt-2 border-t border-gray-50">
                        {/* Offer deduction row — only shown when a PETclub offer was applied */}
                        {offerAmt > 0 && (
                          <div className="flex items-center justify-between text-[10px] mb-2 bg-amber-50 rounded-lg px-2.5 py-1.5">
                            <span className="text-amber-600 font-semibold">Customer Paid</span>
                            <span className="font-bold text-amber-700">{currencySymbol}{totalPaid.toFixed(2)}</span>
                            <span className="text-amber-500">− PETclub Offer</span>
                            <span className="font-bold text-amber-700">−{currencySymbol}{offerAmt.toFixed(2)}</span>
                            <span className="text-amber-600 font-semibold">Net</span>
                            <span className="font-extrabold text-amber-800">{currencySymbol}{splitBase.toFixed(2)}</span>
                          </div>
                        )}
                        <div className={`grid gap-2 text-center ${offerAmt > 0 ? "grid-cols-2" : "grid-cols-3"}`}>
                          {offerAmt === 0 && (
                            <div className="bg-blue-50 rounded-lg p-1.5">
                              <div className="text-[10px] text-blue-500 font-semibold">Customer Paid</div>
                              <div className="text-xs font-extrabold text-blue-700">{currencySymbol}{totalPaid.toFixed(2)}</div>
                            </div>
                          )}
                          <div className="bg-emerald-50 rounded-lg p-1.5">
                            <div className="text-[10px] text-emerald-500 font-semibold">Provider ({provPct}%)</div>
                            <div className="text-xs font-extrabold text-emerald-700">{currencySymbol}{provEarned.toFixed(2)}</div>
                          </div>
                          <div className="bg-orange-50 rounded-lg p-1.5">
                            <div className="text-[10px] text-orange-500 font-semibold">PETclub ({platPct}%)</div>
                            <div className="text-xs font-extrabold text-orange-700">{currencySymbol}{platFee.toFixed(2)}</div>
                          </div>
                        </div>
                        {b.gateway_fee && (
                          <div className="text-[10px] text-gray-400 mt-1 text-right">
                            Gateway fee: −{currencySymbol}{parseFloat(b.gateway_fee).toFixed(2)} · Net platform: {currencySymbol}{(platFee - parseFloat(b.gateway_fee || 0)).toFixed(2)}
                          </div>
                        )}
                      </div>
                      );
                    })()}

                    {/* ── Manual assign button — shown when no pro found yet ── */}
                    {["no_pros_available","searching",""].includes(b.assignment_status || "") && b.status !== "cancelled" && (
                      <button
                        onClick={() => openAssignModal(b)}
                        className="mt-3 w-full bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-white font-bold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-2">
                        <span><Glyph e="👤" /></span> Assign Provider
                      </button>
                    )}
                    {/* ── Admin cancel button ── */}
                    {b.status !== "cancelled" && b.status !== "completed" && (
                      <button
                        onClick={async () => {
                          const reason = await dialog.prompt({
                            title: "Cancel this booking?",
                            message: "The reason is shown to the customer.",
                            placeholder: "Reason for cancellation",
                            confirmLabel: "Cancel booking", cancelLabel: "Keep booking", danger: true,
                          });
                          if (reason === null) return; // dismissed
                          try {
                            await api.cancelBooking(b.id, reason);
                            setBookings(prev => prev.map(bk => bk.id === b.id
                              ? { ...bk, status: "cancelled", assignment_status: "cancelled" } : bk));
                            showToast("Booking cancelled.", "success");
                          } catch (e) { showToast(e.message || "Cancel failed", "error"); }
                        }}
                        className="mt-2 w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-400 border border-gray-200 rounded-xl py-2 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition">
                        ✕ Cancel Booking
                      </button>
                    )}
                    {b.status === "cancelled" && b.refund_amount != null && (
                      <div className="mt-2 bg-red-50 rounded-xl px-3 py-2.5 space-y-1.5">
                        <div className="text-[10px] text-gray-500 flex flex-wrap gap-x-3">
                          <span>By: <strong>{b.cancelled_by || "—"}</strong></span>
                          <span>Fee: <strong>{currencySymbol}{parseFloat(b.cancellation_fee||0).toFixed(2)}</strong></span>
                          <span>Refund: <strong className="text-emerald-700">{currencySymbol}{parseFloat(b.refund_amount||0).toFixed(2)}</strong></span>
                          <span className={`font-bold ${b.refund_status === 'processed' ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {b.refund_status === 'processed' ? '✓ Refund Processed' : b.refund_status === 'not_applicable' ? 'No Refund' : 'Refund Pending'}
                          </span>
                        </div>
                        {b.refund_amount > 0 && b.refund_status === 'pending' && (
                          <button
                            onClick={async () => {
                              try {
                                await api.adminSetRefundStatus(b.id, 'processed');
                                setBookings(prev => prev.map(bk => bk.id === b.id ? { ...bk, refund_status: 'processed' } : bk));
                                showToast("Refund marked as processed — customer notified.", "success");
                              } catch (e) { showToast(e.message || "Failed", "error"); }
                            }}
                            className="w-full text-xs font-bold text-emerald-700 border border-emerald-200 bg-white rounded-lg py-1.5 hover:bg-emerald-50 transition">
                            ✓ Mark Refund as Processed
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
          );
        }
