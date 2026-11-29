// Author: Sai Kolanupaka
// "verify" tab split out of AdminDashboard.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { rColor, rIcon } from "../../../shared/proData.js";
import { Bdg, Modal, Txta } from "../../../shared/ui.jsx";
import { dialog } from "../../../components/Dialog.jsx";
import { api } from "../../../api.js";

export function VerifyTab({ approve, pending, reject, rejectModal, rejectReason, setRejectModal, setRejectReason }) {
  return (<div className="max-w-2xl mx-auto px-5 py-6">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-gray-800 mb-1">Verifications</h1>
              <p className="text-sm text-gray-400">Review and approve professional applications</p>
            </div>
            {pending.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
                <div className="text-5xl mb-4"><Glyph e="🎉" /></div>
                <div className="font-bold text-gray-700 text-lg mb-1">All caught up!</div>
                <div className="text-sm text-gray-400">No pending verifications at this time.</div>
              </div>
            ) : (
              <div className="space-y-4">
                {pending.map(pro => (
                  <div key={pro.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className={`bg-gradient-to-r ${rColor(pro.sub_role)} px-5 py-3 flex items-center justify-between`}>
                      <div className="flex items-center gap-2">
                        <span className="text-white text-base"><Glyph e={rIcon(pro.sub_role)} /></span>
                        <span className="text-white font-bold text-sm">{pro.sub_role}</span>
                      </div>
                      <Bdg text="Pending" cls="bg-white/20 text-white border-white/20"/>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start gap-3 mb-4">
                        <div className="w-12 h-12 bg-gray-100 rounded-2xl flex items-center justify-center text-2xl shrink-0">
                          {(pro.users?.name || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-gray-800 text-base">{pro.users?.name || "—"}</div>
                          <div className="text-xs text-gray-500 mt-0.5"><Glyph e="📱" /> {pro.users?.phone || "—"}</div>
                          <div className="text-xs text-gray-400 mt-0.5"><Glyph e="📍" /> {pro.city || "—"} · <Glyph e="💼" /> {pro.experience || "—"}</div>
                          {pro.license_number && <div className="text-xs text-gray-400 mt-0.5"><Glyph e="📋" /> License: {pro.license_number}</div>}
                          {pro.clinic_name && <div className="text-xs text-gray-400 mt-0.5"><Glyph e="🏥" /> {pro.clinic_name}</div>}
                        </div>
                      </div>
                      {pro.bio && <div className="bg-gray-50 rounded-xl p-3 mb-4"><p className="text-xs text-gray-600 italic leading-relaxed">"{pro.bio}"</p></div>}
                      {Array.isArray(pro.pet_types) && pro.pet_types.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {pro.pet_types.map(t => <span key={t} className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full font-semibold">{t}</span>)}
                        </div>
                      )}
                      {Array.isArray(pro.services) && pro.services.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {pro.services.map(s => <span key={s} className="text-xs bg-orange-50 text-orange-600 border border-orange-100 px-2.5 py-0.5 rounded-full font-medium">{s}</span>)}
                        </div>
                      )}
                      {/* ── ID Documents (signed URL — opens for 60s) ── */}
                      {(() => {
                        const doc = Array.isArray(pro.id_documents) ? pro.id_documents[0] : pro.id_documents;
                        if (!doc) return (
                          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-700 font-medium"><Glyph e="⚠️" /> No ID documents uploaded yet</div>
                        );
                        const openDoc = async (path) => {
                          if (!path) return dialog.notify({ title: "No document uploaded", message: "This field has no file yet." });
                          try {
                            const r = await api.getSignedDocUrl(path);
                            window.open(r.url, "_blank", "noopener,noreferrer");
                          } catch { dialog.notify({ title: "Could not load document", message: "Please try again." }); }
                        };
                        return (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-4 space-y-2">
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider"><Glyph e="🪪" /> Submitted Documents</p>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500">ID Type: <strong className="text-gray-800">{doc.doc_type || "—"}</strong></span>
                              <span className="text-gray-500">No: <strong className="text-gray-800">{doc.doc_number || "—"}</strong></span>
                            </div>
                            {doc.cert_type && (
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-gray-500">Cert Type: <strong className="text-gray-800">{doc.cert_type}</strong></span>
                                {doc.cert_number && <span className="text-gray-500">No: <strong className="text-gray-800">{doc.cert_number}</strong></span>}
                              </div>
                            )}
                            <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-xs text-blue-800">
                              <span className="shrink-0 mt-0.5"><Glyph e="📧" /></span>
                              <span>ID photo was emailed to your admin inbox as an attachment — check <strong>admin@mypetclub.app</strong></span>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="flex gap-2">
                        <button onClick={() => approve(pro.id)} className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-xl text-sm transition"><Glyph e="✅" /> Approve</button>
                        <button onClick={() => setRejectModal(pro.id)} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-xl text-sm transition"><Glyph e="❌" /> Reject</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {rejectModal && (
              <Modal title="Reject Application" onClose={() => setRejectModal(null)}>
                <p className="text-sm text-gray-500 mb-4">The reason will be sent to the professional via SMS and email.</p>
                <Txta label="Reason for rejection *" placeholder="e.g. Please provide clearer ID photo and add bio details, then resubmit." value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={4}/>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => setRejectModal(null)} className="flex-1 border-2 border-gray-200 text-gray-600 font-semibold py-3 rounded-xl text-sm hover:bg-gray-50 transition">Cancel</button>
                  <button onClick={() => reject(rejectModal)} disabled={!rejectReason.trim()} className="flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition">Confirm Reject</button>
                </div>
              </Modal>
            )}

          </div>);
}
