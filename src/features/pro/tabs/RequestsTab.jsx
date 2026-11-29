// Author: Sai Kolanupaka
// "requests" tab split out of ProDashboard.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { EmptyState } from "../../../shared/ui.jsx";
import { CountdownTimer } from "../proShared.jsx";
import { fmtDate, fmtTime } from "../../../shared/proData.js";

export function RequestsTab({ activeRequests, currencySymbol, handleRespond, health, refreshRequests, responding }) {
  return (<div className="max-w-2xl mx-auto px-5 py-6">
            <div className="flex items-center justify-between mb-2">
              <h1 className="text-2xl font-extrabold text-gray-800">Incoming Requests</h1>
              <button onClick={refreshRequests} className="text-xs font-semibold text-orange-500 border border-orange-200 px-3 py-1.5 rounded-full hover:bg-orange-50 transition"><Glyph e="🔄" /> Refresh</button>
            </div>
            <p className="text-xs text-gray-400 mb-5">Accept or Reject within <strong>{health?.config?.booking_response_timeout_mins ?? 5} minutes</strong> — unanswered requests auto-pass to the next professional.</p>

            {activeRequests.length === 0 ? (
              <EmptyState icon="🔔" title="No incoming requests" desc="New booking requests will appear here. Refreshes every 30 sec automatically."/>
            ) : (
              <div className="space-y-4">
                {activeRequests.map(bk => {
                  const svcIcon = ({ Groomer:"✂️", Trainer:"🐕‍🦺", Vet:"🏥", Walker:"🦮", Boarding:"🏠" })[bk.service_type] || "📋";
                  const pet = bk.pets;
                  const customer = bk.users;
                  const custFirstName = (customer?.name || "Customer").split(" ")[0];
                  const isAccepting = responding[bk.id] === "accept";
                  const isRejecting = responding[bk.id] === "reject";
                  const isBusy = !!(responding[bk.id]);
                  return (
                    <div key={bk.id} className="bg-white rounded-2xl border-2 border-orange-200 shadow-md overflow-hidden">
                      {/* Urgent banner */}
                      <div className="bg-orange-500 px-4 py-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-white text-lg"><Glyph e={svcIcon} /></span>
                          <span className="text-white font-bold text-sm">New Request!</span>
                        </div>
                        <CountdownTimer deadline={bk.response_deadline}/>
                      </div>

                      <div className="p-4">
                        {/* Service + Pet row */}
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="font-extrabold text-gray-800 text-base">{bk.service_name || bk.service_type || "Service"}</div>
                            {pet && (
                              <div className="text-sm text-gray-500 mt-0.5"><Glyph e="🐾" /> {pet.name} {pet.breed ? `· ${pet.breed}` : ""} {pet.species ? `(${pet.species})` : ""}</div>
                            )}
                            {pet?.health_notes && (
                              <div className="mt-1.5 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                                <p className="text-xs font-bold text-rose-700 mb-0.5"><Glyph e="⚕️" /> Health Notes</p>
                                <p className="text-xs text-rose-800 leading-relaxed">{pet.health_notes}</p>
                              </div>
                            )}
                          </div>
                          {bk.provider_earnings && (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-right">
                              <div className="text-xs text-emerald-600 font-medium">Your Earning</div>
                              <div className="font-extrabold text-emerald-700 text-base">{currencySymbol}{parseFloat(bk.provider_earnings).toFixed(2)}</div>
                              <div className="text-[10px] text-emerald-500">70% of booking</div>
                            </div>
                          )}
                        </div>

                        {/* Details */}
                        <div className="space-y-1.5 mb-4">
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <span><Glyph e="👤" /></span>
                            <span>{custFirstName} (Customer)</span>
                          </div>
                          {bk.scheduled_at && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <span><Glyph e="📅" /></span>
                              <span>{fmtDate(bk.scheduled_at)} at {fmtTime(bk.scheduled_at)}</span>
                            </div>
                          )}
                          {(bk.city || bk.address) && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <span><Glyph e="📍" /></span>
                              <span>{[bk.address, bk.city].filter(Boolean).join(", ")}</span>
                            </div>
                          )}
                          {bk.notes && (
                            <div className="flex items-start gap-2 text-sm text-gray-500 italic">
                              <span><Glyph e="📝" /></span>
                              <span>"{bk.notes}"</span>
                            </div>
                          )}
                        </div>

                        {/* Accept / Reject buttons */}
                        <div className="flex gap-3">
                          <button
                            disabled={isBusy}
                            onClick={() => handleRespond(bk.id, "reject")}
                            className="flex-1 border-2 border-red-200 text-red-500 font-bold py-3 rounded-xl text-sm hover:bg-red-50 transition disabled:opacity-50">
                            {isRejecting ? "Passing…" : "Reject"}
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={() => handleRespond(bk.id, "accept")}
                            className="flex-1 bg-emerald-500 text-white font-bold py-3 rounded-xl text-sm hover:bg-emerald-600 transition disabled:opacity-50 shadow-md">
                            {isAccepting ? "Accepting…" : "Accept"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>);
}
