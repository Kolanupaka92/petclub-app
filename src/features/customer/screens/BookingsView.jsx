// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { useState } from "react";
import { api } from "../../../api.js";
import { Glyph } from "../../../components/Icon.jsx";
import { fmtDate } from "../../../data/mockData.js";
import { SERVICES } from "../customerData.js";
import { Spinner } from "../ui.jsx";
import { SkeletonList } from "../../../shared/ui.jsx";

export function BookingsView({ bookingsLoaded, currencySymbol, handlePayNow, myBookings, payLoading, ratedBookings, setBookingForm, setBookingStep, setCancelModal, setCancelReason, setChatBooking, setModal, setMyBookings, setRatingModal, setRatingReview, setRatingVal, setRescheduleDate, setRescheduleModal, setRescheduleTime, setTrackingBooking }) {
    const [bookFilter, setBookFilter] = useState("all");
    const statusMap = {
      searching:         { icon:"🔍", label:"Finding Pro…",      cls:"bg-blue-50 text-blue-700 border-blue-200" },
      offered:           { icon:"⏳", label:"Pro Notified",       cls:"bg-amber-50 text-amber-700 border-amber-200" },
      confirmed:         { icon:"✅", label:"Confirmed",          cls:"bg-emerald-50 text-emerald-700 border-emerald-200" },
      on_the_way:        { icon:"🚗", label:"Pro On The Way!",    cls:"bg-orange-50 text-orange-700 border-orange-300" },
      in_progress:       { icon:"⚙️", label:"In Progress",        cls:"bg-violet-50 text-violet-700 border-violet-200" },
      completed:         { icon:"🎉", label:"Completed",          cls:"bg-green-50 text-green-700 border-green-200" },
      cancelled:         { icon:"❌", label:"Cancelled",          cls:"bg-red-50 text-red-500 border-red-200" },
      pending:           { icon:"🕐", label:"Pending",            cls:"bg-gray-50 text-gray-500 border-gray-200" },
      no_pros_available: { icon:"😔", label:"No Pro Found",       cls:"bg-gray-100 text-gray-500 border-gray-200" },
    };
    const StarRow = ({ val, onSelect }) => (
      <div className="flex gap-2 justify-center my-3">
        {[1,2,3,4,5].map(n => (
          <button key={n} onClick={() => onSelect(n)}
            className={`text-3xl transition-transform hover:scale-110 ${n <= val ? "text-yellow-400" : "text-gray-200"}`}>★</button>
        ))}
      </div>
    );
    const refreshBookings = () => api.getBookings().then(r => setMyBookings(r.bookings || [])).catch(() => {});

    return (
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-gray-900">My Bookings</h2>
            {myBookings.length > 0 && <p className="text-xs text-gray-400 mt-0.5">{myBookings.length} total booking{myBookings.length!==1?"s":""}</p>}
          </div>
          <div className="flex gap-2">
            <button onClick={refreshBookings} className="text-xs font-semibold text-gray-400 border border-gray-200 w-9 h-9 rounded-xl flex items-center justify-center hover:bg-gray-50 active:scale-95 transition-all"><Glyph e="🔄" /></button>
            <button onClick={() => { setBookingStep(1); setModal("bookService"); }}
              className="text-xs font-bold bg-orange-500 text-white px-4 py-2 rounded-xl hover:bg-orange-600 active:scale-95 transition-all shadow-orange">+ Book</button>
          </div>
        </div>

        {/* Filter tabs */}
        {myBookings.length > 0 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            {[
              { id:"all",    label:"All",      count: myBookings.length },
              { id:"active", label:"Active",   count: myBookings.filter(b => ["searching","offered","confirmed","on_the_way","in_progress"].includes(b.assignment_status)).length },
              { id:"done",   label:"Completed",count: myBookings.filter(b => b.status === "completed" || b.assignment_status === "completed").length },
            ].map(f => (
              <button key={f.id} onClick={() => setBookFilter(f.id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-all ${bookFilter === f.id ? "bg-orange-500 text-white border-orange-500" : "bg-white border-gray-200 text-gray-600"}`}>
                {f.label}
                {f.count > 0 && <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${bookFilter === f.id ? "bg-white/25 text-white" : "bg-gray-100 text-gray-500"}`}>{f.count}</span>}
              </button>
            ))}
          </div>
        )}

        {!bookingsLoaded ? <SkeletonList count={3} label="Loading bookings" /> : myBookings.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-4"><Glyph e="📅" /></div>
            <div className="font-bold text-gray-700 text-base mb-1">No bookings yet</div>
            <div className="text-sm text-gray-400 mb-5">Book grooming, walking, training, boarding, or vet care</div>
            <button onClick={() => { setBookingStep(1); setModal("bookService"); }}
              className="bg-orange-500 text-white font-bold px-6 py-3 rounded-2xl text-sm hover:bg-orange-600 transition">
              Book First Service
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {myBookings.filter(b => {
              if (bookFilter === "active") return ["searching","offered","confirmed","on_the_way","in_progress"].includes(b.assignment_status);
              if (bookFilter === "done")   return b.status === "completed" || b.assignment_status === "completed";
              return true;
            }).map(b => {
              const s = statusMap[b.assignment_status] || statusMap[b.status] || statusMap.pending;
              const svcIcon = ({ Groomer:"✂️", Trainer:"🐕‍🦺", Walker:"🦮", Boarding:"🏠", Vet:"🏥" })[b.service_type] || "📋";
              const svcAccent = ({ Groomer:"border-l-violet-500", Trainer:"border-l-blue-500", Walker:"border-l-green-500", Boarding:"border-l-amber-500", Vet:"border-l-emerald-500" })[b.service_type] || "border-l-orange-400";
              const svcBg = ({ Groomer:"bg-violet-50", Trainer:"bg-blue-50", Walker:"bg-green-50", Boarding:"bg-amber-50", Vet:"bg-emerald-50" })[b.service_type] || "bg-orange-50";
              return (
                <div key={b.id} className={`bg-white rounded-2xl border border-gray-100 shadow-card overflow-hidden border-l-4 ${svcAccent}`}>
                  {/* Status bar */}
                  <div className={`px-4 py-2 flex items-center justify-between border-b ${s.cls}`}>
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span><Glyph e={s.icon} /></span><span>{s.label}</span>
                      {(b.assignment_status === "searching" || b.assignment_status === "offered") && (
                        <span className="inline-block w-1.5 h-1.5 bg-current rounded-full animate-bounce ml-1"/>
                      )}
                    </div>
                    {(b.total_amount || b.amount) && (
                      <div className="text-right">
                        <div className="font-extrabold text-sm text-gray-800">{currencySymbol}{parseFloat(b.total_amount || b.amount).toFixed(2)}</div>
                        <div className="text-[10px] text-gray-400">Total paid</div>
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    <div className="flex items-start gap-3 mb-2.5">
                      <div className={`w-10 h-10 ${svcBg} rounded-xl flex items-center justify-center text-xl shrink-0`}><Glyph e={svcIcon} /></div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-gray-800 leading-tight">{b.service_name || b.service_type}</div>
                        {b.pets && <div className="text-xs text-gray-400 mt-0.5"><Glyph e="🐾" /> {b.pets.name}</div>}
                      </div>
                    </div>
                    {b.scheduled_at && (
                      <div className="text-xs text-gray-500 mb-1 flex items-center gap-1.5"><span><Glyph e="📅" /></span><span>{fmtDate(b.scheduled_at)} at {new Date(b.scheduled_at).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"})}</span></div>
                    )}
                    {b.city && <div className="text-xs text-gray-500 flex items-center gap-1.5"><span><Glyph e="📍" /></span><span>{[b.address, b.city].filter(Boolean).join(", ")}</span></div>}
                    {/* Pro name + Track button when confirmed or on the way */}
                    {(b.assignment_status === "confirmed" || b.assignment_status === "on_the_way") && b.professional_profiles?.users?.name && (
                      <div className="mt-2 space-y-2">
                        <div className="flex items-center gap-2 bg-emerald-50 rounded-xl px-3 py-2">
                          <span className="text-base"><Glyph e="👤" /></span>
                          <div className="flex-1">
                            <div className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                              {b.professional_profiles.users.name}
                              {b.professional_profiles.total_reviews > 0 && (
                                <span className="text-amber-600 font-semibold">
                                  <Glyph e="⭐" /> {parseFloat(b.professional_profiles.rating).toFixed(1)}
                                  <span className="text-emerald-400 font-normal"> ({b.professional_profiles.total_reviews})</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-emerald-500">{b.service_type} · Confirmed</div>
                          </div>
                        </div>
                        {/* On the way banner */}
                        {b.assignment_status === "on_the_way" && (
                          <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-3 py-2 mb-2">
                            <span className="inline-block w-2 h-2 bg-orange-500 rounded-full animate-bounce"/>
                            <span className="text-xs font-bold text-orange-700">Your professional is on the way!</span>
                          </div>
                        )}
                        {/* Live track button */}
                        <button
                          onClick={() => setTrackingBooking(b)}
                          className={`w-full flex items-center justify-center gap-2 ${b.assignment_status === "on_the_way" ? "bg-orange-500 hover:bg-orange-600" : "bg-violet-600 hover:bg-violet-700"} active:scale-[0.97] text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-md`}>
                          <span className="text-sm"><Glyph e="🗺️" /></span>
                          {b.assignment_status === "on_the_way" ? "Track Live — On The Way!" : "Track Live"}
                          <span className="inline-block w-1.5 h-1.5 bg-green-400 rounded-full animate-bounce"/>
                        </button>
                      </div>
                    )}
                    {b.assignment_status === "no_pros_available" && (
                      <div className="mt-3 space-y-2">
                        <div className="text-xs text-gray-400 bg-gray-50 rounded-lg p-2.5 text-center">
                          No professionals available right now. Try rebooking for a different time.
                        </div>
                        <button
                          onClick={() => {
                            const svc = SERVICES.find(s => s.role === b.service_type);
                            setBookingForm(f => ({ ...f, service_type: b.service_type, service_name: b.service_name || "", pet_id: b.pet_id || "", city: b.city || "", address: "", pet_size: "", addons: [], date: "", time: "10:00", notes: "", coupon_code: "" }));
                            setBookingStep(svc ? 2 : 1);
                            setModal("bookService");
                          }}
                          className="w-full flex items-center justify-center gap-2 text-xs font-bold text-orange-600 border border-orange-200 bg-orange-50 rounded-xl py-2 hover:bg-orange-100 transition">
                          <Glyph e="🔁" /> Try Again — Pick a New Time
                        </button>
                      </div>
                    )}
                    {/* Pay Now — unpaid bookings with an amount. Stripe for USD, Razorpay for INR */}
                    {(b.total_amount || b.amount) > 0 && b.payment_status !== "paid" && !["completed","cancelled"].includes(b.status) && b.assignment_status !== "no_pros_available" && (
                      <button
                        onClick={() => handlePayNow(b)}
                        disabled={payLoading === b.id}
                        className="mt-3 w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 active:scale-[0.97] disabled:opacity-60 text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-md">
                        {payLoading === b.id ? <Spinner sm /> : <><Glyph e="💳" /> Pay {currencySymbol}{parseFloat(b.total_amount || b.amount).toFixed(2)} Now</>}
                      </button>
                    )}
                    {b.payment_status === "paid" && (
                      <div className="mt-3 flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl py-2">
                        <Glyph e="✅" /> Paid
                      </div>
                    )}
                    {/* Chat with provider — available once a pro is assigned */}
                    {["confirmed","on_the_way","in_progress","completed"].includes(b.assignment_status) && (
                      <button
                        onClick={() => setChatBooking(b)}
                        className="mt-3 w-full flex items-center justify-center gap-2 text-xs font-bold text-blue-600 border border-blue-200 bg-blue-50 rounded-xl py-2 hover:bg-blue-100 transition">
                        <span><Glyph e="💬" /></span> Chat with Provider
                      </button>
                    )}
                    {/* Reschedule — only until 2 hours before the appointment (mirrors backend cutoff) */}
                    {["searching","offered","confirmed","upcoming"].includes(b.assignment_status) && !["completed","cancelled"].includes(b.status)
                      && (new Date(b.scheduled_at).getTime() - Date.now()) / 3_600_000 >= 2 && (
                      <button
                        onClick={() => { setRescheduleDate(""); setRescheduleTime("10:00"); setRescheduleModal({ booking: b }); }}
                        className="mt-2 w-full flex items-center justify-center gap-2 text-xs font-semibold text-blue-600 border border-blue-200 bg-blue-50 rounded-xl py-2 hover:bg-blue-100 transition">
                        <Glyph e="📅" /> Reschedule
                      </button>
                    )}
                    {/* Cancel booking — only for active (not yet completed/cancelled) */}
                    {!["completed","cancelled"].includes(b.status) && b.assignment_status !== "no_pros_available" && (
                      <button
                        onClick={async () => {
                          setCancelReason("");
                          setCancelModal({ booking: b, preview: null });
                          try {
                            const p = await api.getCancelPreview(b.id);
                            setCancelModal(prev => prev ? { ...prev, preview: p } : null);
                          } catch { setCancelModal(prev => prev ? { ...prev, preview: { error: true } } : null); }
                        }}
                        className="mt-2 w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-400 border border-gray-200 rounded-xl py-2 hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition">
                        ✕ Cancel Booking
                      </button>
                    )}
                    {/* Cancelled booking info */}
                    {b.status === "cancelled" && (b.refund_amount != null || b.cancellation_fee != null) && (
                      <div className="mt-3 bg-red-50 border border-red-100 rounded-xl p-3 text-xs space-y-0.5">
                        <div className="font-bold text-red-700">Booking Cancelled</div>
                        {b.cancellation_fee > 0 && <div className="text-red-600">Cancellation fee: {currencySymbol}{parseFloat(b.cancellation_fee).toFixed(2)}</div>}
                        {b.refund_amount > 0 && <div className="text-emerald-700 font-semibold">Refund: {currencySymbol}{parseFloat(b.refund_amount).toFixed(2)} — {b.refund_status === 'processed' ? 'Processed ✓' : 'Pending (2-5 days)'}</div>}
                        {b.cancelled_by === "no_show" && <div className="text-gray-500">Reason: Customer no-show at location</div>}
                      </div>
                    )}
                    {/* Rate session button for completed bookings */}
                    {b.status === "completed" && !ratedBookings.has(b.id) && (
                      <button
                        onClick={() => { setRatingModal({ bookingId: b.id, serviceName: b.service_name || b.service_type }); setRatingVal(0); setRatingReview(""); }}
                        className="mt-3 w-full text-center text-xs font-bold text-yellow-600 border border-yellow-200 bg-yellow-50 rounded-xl py-2 hover:bg-yellow-100 transition">
                        <Glyph e="⭐" /> Rate this session
                      </button>
                    )}
                    {ratedBookings.has(b.id) && (
                      <div className="mt-3 text-center text-xs text-gray-400 font-medium"><Glyph e="✅" /> Thanks for your review!</div>
                    )}
                    {/* Book Again for completed */}
                    {(b.status === "completed" || b.assignment_status === "completed") && (
                      <button
                        onClick={() => {
                          const svc = SERVICES.find(s => s.role === b.service_type);
                          setBookingForm(f => ({ ...f, service_type: b.service_type, service_name: b.service_name || "", pet_id: b.pet_id || "", city: b.city || "", address: "" }));
                          setBookingStep(svc ? 2 : 1);
                          setModal("bookService");
                        }}
                        className="mt-2 w-full text-center text-xs font-bold text-orange-600 border border-orange-200 bg-orange-50 rounded-xl py-2 hover:bg-orange-100 transition">
                        <Glyph e="🔁" /> Book Again
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }
