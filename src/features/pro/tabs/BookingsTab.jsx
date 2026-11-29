// Author: Sai Kolanupaka
// "bookings" tab split out of ProDashboard.jsx; receives the parent state it uses as props.
import { EmptyState, Bdg } from "../../../shared/ui.jsx";
import { fmtDate, fmtTime, aStatusLabel, sColor } from "../../../shared/proData.js";
import { Glyph } from "../../../components/Icon.jsx";
import { dialog } from "../../../components/Dialog.jsx";
import { api } from "../../../api.js";

export function BookingsTab({ bgWarning, bookings, completedBk, currencySymbol, isIndia, markComplete, noShowLoading, serviceNotes, setBookings, setChatBooking, setNoShowLoading, setServiceNotes, sharingLocId, showToast, startJourney, startLocationSharing, startService, stopLocationSharing, todayBk, upcomingBk }) {
  return (<div className="max-w-2xl mx-auto px-5 py-6">
            <div className="flex items-center justify-between mb-5">
              <h1 className="text-2xl font-extrabold text-gray-800">My Bookings</h1>
              <span className="text-sm text-gray-400">{bookings.length} total</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-5">
              {[
                { l:"Upcoming",  v:upcomingBk.length,  c:"bg-blue-50 text-blue-700" },
                { l:"Today",     v:todayBk.length,     c:"bg-orange-50 text-orange-700" },
                { l:"Completed", v:completedBk.length, c:"bg-emerald-50 text-emerald-700" },
              ].map(s => (
                <div key={s.l} className={`rounded-xl p-3 text-center ${s.c}`}>
                  <div className="text-lg font-extrabold">{s.v}</div>
                  <div className="text-xs font-semibold opacity-70">{s.l}</div>
                </div>
              ))}
            </div>
            {bookings.length === 0 ? <EmptyState icon="📅" title="No bookings yet" desc="They'll appear here after your profile is verified."/> : (
              <div className="space-y-3">
                {bookings.map(b => {
                  const isActive = ["confirmed","on_the_way","in_progress"].includes(b.assignment_status);
                  const isSharing = sharingLocId === b.id;
                  return (
                    <div key={b.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <div className="font-bold text-sm text-gray-800">{b.service_name || b.service_type || "Service"}</div>
                          <div className="text-xs text-gray-400 mt-0.5">{b.scheduled_at ? `${fmtDate(b.scheduled_at)} at ${fmtTime(b.scheduled_at)}` : "Date TBD"}</div>
                        </div>
                        <Bdg text={aStatusLabel(b.assignment_status || b.status)} cls={sColor(b.assignment_status || b.status)}/>
                      </div>
                      {(b.provider_earnings || b.amount) && (
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-gray-400 font-medium">
                            {(b.status === 'completed' || b.assignment_status === 'completed') ? 'Earned' : 'Expected earning'}
                          </span>
                          <div className="text-right">
                            <span className="text-sm font-extrabold text-emerald-600">
                              {currencySymbol}{parseFloat(b.provider_earnings || b.amount * 0.70 || 0).toFixed(2)}
                            </span>
                            {b.payout_status && (
                              <span className={`ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${b.payout_status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                {b.payout_status === 'paid' ? '✓ Paid' : 'Pending'}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      {/* Pet health notes — shown to assigned professional */}
                      {b.pets?.health_notes && (
                        <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 mb-2">
                          <p className="text-xs font-bold text-rose-700 mb-0.5"><Glyph e="⚕️" /> {b.pets?.name || "Pet"} Health Notes</p>
                          <p className="text-xs text-rose-800 leading-relaxed">{b.pets.health_notes}</p>
                        </div>
                      )}
                      {/* Navigate to customer — shown when coords available */}
                      {(b.address_lat && b.address_lng) && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${b.address_lat},${b.address_lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-2 bg-blue-50 border border-blue-200 text-blue-700 font-bold text-xs py-2.5 rounded-xl transition-all hover:bg-blue-100 active:scale-[0.97] mb-2">
                          <Glyph e="🗺️" /> Navigate to Customer
                        </a>
                      )}
                      {/* On My Way + Location sharing */}
                      {isActive && (
                        b.assignment_status === 'confirmed' ? (
                          <div className="space-y-2">
                            <button
                              onClick={() => startJourney(b.id)}
                              className="w-full flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 active:scale-[0.97] text-white font-bold text-sm py-3 rounded-xl transition-all shadow-md">
                              <Glyph e="🚗" /> I&apos;m On My Way — Start Journey
                            </button>
                            {/* Emergency cancel — professional unable to attend */}
                            <button
                              onClick={async () => {
                                if (!(await dialog.confirm({ title: "Cancel this booking?", message: "The customer will be notified and we'll find them another professional. Only use this for genuine emergencies.", confirmLabel: "Cancel booking", cancelLabel: "Keep booking", danger: true }))) return;
                                try {
                                  await api.cancelBooking(b.id, "Professional unable to attend");
                                  stopLocationSharing();
                                  setBookings(prev => prev.filter(bk => bk.id !== b.id));
                                  showToast("Booking returned to queue. Customer will be notified.", "success");
                                } catch (e) { showToast((e.message || "Failed"), "error"); }
                              }}
                              className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-400 border border-gray-200 rounded-xl py-2 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition">
                              <Glyph e="⚠️" /> Emergency Cancel — Can&apos;t Attend
                            </button>
                          </div>
                        ) : b.assignment_status === 'on_the_way' ? (
                          <div className="space-y-2">
                            {isSharing ? (
                              <>
                                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                                  <span className="inline-block w-2 h-2 bg-emerald-500 rounded-full animate-pulse"/>
                                  <span className="text-xs font-bold text-emerald-700">Live GPS — customer is tracking you</span>
                                </div>
                                {bgWarning && (
                                  <div className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 text-xs text-amber-800 font-semibold">
                                    <Glyph e="⚠️" /> App is in background — keep screen ON for GPS accuracy.
                                  </div>
                                )}
                                <button
                                  onClick={stopLocationSharing}
                                  className="w-full flex items-center justify-center gap-2 bg-red-50 border border-red-200 text-red-600 font-bold text-xs py-2.5 rounded-xl transition-all hover:bg-red-100 active:scale-[0.97]">
                                  <Glyph e="⏹" /> Stop Sharing Location
                                </button>
                              </>
                            ) : (
                              <>
                                <div className="bg-orange-50 border border-orange-200 rounded-xl px-3 py-2 text-xs font-bold text-orange-700 flex items-center gap-2">
                                  <span className="inline-block w-2 h-2 bg-orange-500 rounded-full animate-bounce"/>
                                  On my way — tap Resume to share GPS
                                </div>
                                <button
                                  onClick={() => startLocationSharing(b.id)}
                                  className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:scale-[0.97] text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-sm">
                                  <Glyph e="📍" /> Resume Location Sharing
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => startService(b.id)}
                              className="w-full flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 active:scale-[0.97] text-white font-bold text-sm py-3 rounded-xl transition-all shadow-md">
                              <Glyph e="🔧" /> I&apos;ve Arrived — Start Service
                            </button>
                          </div>
                        ) : b.assignment_status === 'in_progress' ? (
                          <div className="space-y-2">
                            {isSharing ? (
                              <>
                                <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                                  <span className="inline-block w-2 h-2 bg-blue-500 rounded-full animate-pulse"/>
                                  <span className="text-xs font-bold text-blue-700">Service in progress — GPS live</span>
                                </div>
                                {bgWarning && (
                                  <div className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 text-xs text-amber-800 font-semibold">
                                    <Glyph e="⚠️" /> Keep screen ON for GPS accuracy.
                                  </div>
                                )}
                                <button
                                  onClick={stopLocationSharing}
                                  className="w-full flex items-center justify-center gap-2 bg-red-50 border border-red-200 text-red-600 font-bold text-xs py-2.5 rounded-xl transition-all hover:bg-red-100 active:scale-[0.97]">
                                  <Glyph e="⏹" /> Stop Sharing Location
                                </button>
                              </>
                            ) : (
                              <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-xs font-bold text-blue-700 flex items-center gap-2">
                                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full animate-bounce"/>
                                Service in progress
                              </div>
                            )}
                            {/* Service notes input before completing */}
                            <textarea
                              value={serviceNotes[b.id] || ""}
                              onChange={e => setServiceNotes(prev => ({ ...prev, [b.id]: e.target.value }))}
                              placeholder="Service notes (optional) — shampoo used, coat condition, behaviour…"
                              rows={2}
                              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-orange-400 resize-none transition"
                            />
                            <button
                              onClick={() => markComplete(b.id, serviceNotes[b.id] || "")}
                              className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:scale-[0.97] text-white font-bold text-sm py-3 rounded-xl transition-all shadow-md">
                              <Glyph e="✅" /> Mark Service Complete
                            </button>
                            {/* No-show button — customer not at location */}
                            <button
                              disabled={noShowLoading === b.id}
                              onClick={async () => {
                                if (!(await dialog.confirm({ title: "Mark customer as no-show?", message: `A ${currencySymbol}${isIndia ? "300" : "5"} cancellation fee will apply and the remainder will be refunded.`, confirmLabel: "Mark no-show", danger: true }))) return;
                                setNoShowLoading(b.id);
                                try {
                                  await api.markNoShow(b.id);
                                  setBookings(prev => prev.map(bk => bk.id === b.id ? { ...bk, status: 'cancelled', assignment_status: 'cancelled' } : bk));
                                  showToast("Marked as no-show. Customer will be notified.", "success");
                                } catch (e) { showToast(e.message || "Failed", "error"); }
                                setNoShowLoading(null);
                              }}
                              className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-400 border border-gray-200 rounded-xl py-2 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition disabled:opacity-50">
                              {noShowLoading === b.id ? "Processing…" : "Customer No-Show"}
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startLocationSharing(b.id)}
                            className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:scale-[0.97] text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-sm">
                            <Glyph e="📍" /> Share My Location with Customer
                          </button>
                        )
                      )}
                      {/* No-show also available when on_the_way (customer might not answer door) */}
                      {b.assignment_status === "on_the_way" && (
                        <button
                          disabled={noShowLoading === b.id}
                          onClick={async () => {
                            if (!(await dialog.confirm({ title: "Mark customer as no-show?", message: `A ${currencySymbol}${isIndia ? "300" : "5"} cancellation fee will apply.`, confirmLabel: "Mark no-show", danger: true }))) return;
                            setNoShowLoading(b.id);
                            try {
                              await api.markNoShow(b.id);
                              setBookings(prev => prev.map(bk => bk.id === b.id ? { ...bk, status: 'cancelled', assignment_status: 'cancelled' } : bk));
                              showToast("Marked as no-show. Customer notified.", "success");
                            } catch (e) { showToast(e.message || "Failed", "error"); }
                            setNoShowLoading(null);
                          }}
                          className="mt-2 w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-400 border border-gray-200 rounded-xl py-2 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition disabled:opacity-50">
                          <Glyph e="🚫" /> Customer No-Show
                        </button>
                      )}
                      {/* Chat with customer */}
                      {["confirmed","on_the_way","in_progress","completed"].includes(b.assignment_status) && (
                        <button
                          onClick={() => setChatBooking(b)}
                          className="mt-2 w-full flex items-center justify-center gap-2 text-xs font-bold text-blue-600 border border-blue-200 bg-blue-50 rounded-xl py-2 hover:bg-blue-100 transition">
                          <span><Glyph e="💬" /></span> Chat with Customer
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>);
}
