// Author: Sai Kolanupaka
// "users" tab split out of AdminDashboard.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { rIcon, roleLabel, sColor } from "../../../shared/proData.js";
import { EmptyState } from "../../../shared/ui.jsx";
import { api } from "../../../api.js";

export function UsersTab({ deleteUser, deletionCountdown, filteredUsers, fmtShort, handleBulkDelete, handleBulkSuspend, pageCount, paginatedUsers, roleFilter, rolePopover, search, selectedUsers, setConfirmModal, setEditUserForm, setEditUserModal, setRoleFilter, setRolePopover, setSearch, setSelectedUsers, setUserPage, setUsers, showToast, suspend, userPage, users }) {
  return (<div className="max-w-2xl mx-auto px-4 py-5">

            {/* ── Header ── */}
            <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-gray-800">Users</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1.5 rounded-full font-semibold">
                  {filteredUsers.length} / {users.length} total
                </span>
                {users.some(u => !u.is_active && u.role !== 'admin') && (
                  <button
                    onClick={() => {
                      const count = users.filter(u => !u.is_active && u.role !== 'admin').length;
                      setConfirmModal({ action: "purge_all_suspended", count });
                    }}
                    className="text-xs font-bold px-3 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 transition flex items-center gap-1">
                    <Glyph e="🗑️" /> Purge All Suspended ({users.filter(u => !u.is_active && u.role !== 'admin').length})
                  </button>
                )}
              </div>
            </div>

            {/* ── Search ── */}
            <div className="relative mb-3">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"><Glyph e="🔍" /></span>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or phone…"
                className="w-full border border-gray-200 rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 bg-white transition"/>
            </div>

            {/* ── Role filter chips ── */}
            <div className="flex gap-2 mb-4 overflow-x-auto pb-1 -mx-1 px-1">
              {["All","customer","Groomer","Trainer","Vet","Walker","Boarding"].map(r => (
                <button key={r} onClick={() => setRoleFilter(r)}
                  className={`text-xs font-semibold px-3 py-2 rounded-full whitespace-nowrap transition-all shrink-0 ${roleFilter === r ? "bg-orange-500 text-white shadow-sm" : "bg-white border border-gray-200 text-gray-600"}`}>
                  {r === "customer" ? "Owners" : r === "All" ? "All" : `${rIcon(r)} ${r}s`}
                </button>
              ))}
            </div>

            {/* ── Sticky bulk action bar (appears on selection) ── */}
            {selectedUsers.size > 0 && (
              <div className="bg-gray-900 text-white rounded-2xl px-4 py-3 mb-4 flex items-center justify-between gap-3 sticky top-4 z-30 shadow-2xl">
                <span className="text-sm font-bold shrink-0">
                  {selectedUsers.size} user{selectedUsers.size !== 1 ? "s" : ""} selected
                </span>
                <div className="flex gap-2 flex-wrap justify-end">
                  <button onClick={handleBulkSuspend}
                    className="text-xs font-bold px-3 py-2 bg-amber-500 hover:bg-amber-600 rounded-xl transition">
                    <Glyph e="⏸" /> Suspend All
                  </button>
                  <button onClick={handleBulkDelete}
                    className="text-xs font-bold px-3 py-2 bg-red-600 hover:bg-red-700 rounded-xl transition">
                    <Glyph e="🗑️" /> Delete All
                  </button>
                  <button onClick={() => setSelectedUsers(new Set())}
                    className="text-xs font-semibold px-3 py-2 bg-white/10 hover:bg-white/20 rounded-xl transition">
                    ✕ Clear
                  </button>
                </div>
              </div>
            )}

            {filteredUsers.length === 0 ? <EmptyState icon="👥" title="No users found" desc="Try a different search or filter."/> : (
              <>
                {/* ── Select all on this page ── */}
                <div className="flex items-center gap-2 mb-2 px-1">
                  <input type="checkbox" className="w-4 h-4 accent-orange-500 cursor-pointer"
                    checked={paginatedUsers.length > 0 && paginatedUsers.every(u => selectedUsers.has(u.id))}
                    onChange={e => {
                      const next = new Set(selectedUsers);
                      if (e.target.checked) paginatedUsers.forEach(u => next.add(u.id));
                      else paginatedUsers.forEach(u => next.delete(u.id));
                      setSelectedUsers(next);
                    }}
                  />
                  <span className="text-xs text-gray-400 font-medium">
                    Select all on page {userPage} ({paginatedUsers.length})
                  </span>
                </div>

                {/* ── User cards ── */}
                <div className="space-y-2">
                  {paginatedUsers.map(u => {
                    const proRole    = u.professional_profiles?.[0]?.sub_role;
                    const verStatus  = u.professional_profiles?.[0]?.verification_status;
                    const custDoc    = u.customer_profiles?.[0];
                    const hasCustDoc = custDoc?.id_photo_url;
                    const isSelected = selectedUsers.has(u.id);

                    const openCustDoc = async () => {
                      try { const r = await api.getSignedDocUrl(custDoc.id_photo_url); window.open(r.url, "_blank", "noopener,noreferrer"); }
                      catch { showToast("Could not load document", "error"); }
                    };

                    return (
                      <div key={u.id} className={`bg-white rounded-2xl border shadow-sm p-4 transition-all ${
                        isSelected ? "border-orange-300 ring-2 ring-orange-100 bg-orange-50/20" :
                        !u.is_active ? "border-red-100 bg-red-50/30" : "border-gray-100"
                      }`}>

                        {/* Top row: checkbox + avatar + info */}
                        <div className="flex items-start gap-3">
                          {/* Checkbox */}
                          <div className="pt-0.5 shrink-0">
                            <input type="checkbox" className="w-4 h-4 accent-orange-500 cursor-pointer"
                              checked={isSelected}
                              onChange={e => {
                                const next = new Set(selectedUsers);
                                if (e.target.checked) next.add(u.id); else next.delete(u.id);
                                setSelectedUsers(next);
                              }}
                            />
                          </div>
                          {/* Avatar */}
                          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-lg shrink-0 mt-0.5">
                            <Glyph e={rIcon(proRole || u.role)} />
                          </div>
                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-sm text-gray-800 truncate">{u.name || "—"}</div>
                            <div className="text-xs text-gray-400 capitalize truncate">{proRole || roleLabel(u.role)} · {u.phone}</div>
                            {u.email && <div className="text-xs text-gray-400 truncate">{u.email}</div>}

                            {/* Date Registered + Last Active */}
                            <div className="flex flex-wrap gap-x-3 mt-1 text-[11px] text-gray-400">
                              {u.created_at && <span title="Date Registered"><Glyph e="📅" /> Joined {fmtShort(u.created_at)}</span>}
                              {(u.updated_at || u.last_active_at) &&
                                <span title="Last Active"><Glyph e="🕐" /> Active {fmtShort(u.last_active_at || u.updated_at)}</span>}
                            </div>

                            {/* Status badges */}
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${sColor(u.is_active ? "active" : "suspended")}`}>
                                {u.is_active ? "active" : "suspended"}
                              </span>
                              {proRole && verStatus &&
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${sColor(verStatus)}`}>{verStatus}</span>}
                              {hasCustDoc &&
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-blue-50 text-blue-600 border-blue-200"><Glyph e="🪪" /> ID on file</span>}
                            </div>

                            {/* Real-time deletion countdown */}
                            {!u.is_active && u.suspended_at && (
                              <div className="text-xs font-semibold text-red-500 mt-1">
                                {deletionCountdown(u.suspended_at)}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action row */}
                        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-50">
                          {hasCustDoc && (
                            <button onClick={openCustDoc}
                              className="text-xs font-bold px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 transition">
                              <Glyph e="🪪" /> View ID
                            </button>
                          )}
                          {custDoc && custDoc.id_doc_type && !hasCustDoc && (
                            <span className="text-xs text-gray-400 px-2 py-1.5">{custDoc.id_doc_type}: {custDoc.id_doc_number || "—"} (no photo)</span>
                          )}

                          {/* Edit */}
                          <button onClick={() => {
                            const cp = u.customer_profiles?.[0] || {};
                            const pp = u.professional_profiles?.[0] || {};
                            setEditUserModal({ id: u.id, name: u.name, email: u.email,
                              address: cp.address || pp.address || "",
                              city: cp.city || pp.city || "",
                              area: cp.area || pp.area || "",
                              pincode: cp.pincode || "" });
                            setEditUserForm({});
                          }}
                            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">
                            <Glyph e="✏️" /> Edit
                          </button>

                          {/* Suspend / Restore */}
                          <button onClick={() => suspend(u.id)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition ${u.is_active ? "border-red-200 text-red-500 hover:bg-red-50" : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"}`}>
                            {u.is_active ? "Suspend" : "▶ Restore"}
                          </button>

                          {/* Delete (suspended only) */}
                          {!u.is_active && (
                            <button onClick={() => deleteUser(u.id)}
                              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-300 text-red-600 bg-red-50 hover:bg-red-100 transition">
                              <Glyph e="🗑️" /> Delete
                            </button>
                          )}

                          {/* Clean role assignment popover — replaces the raw <select> */}
                          {u.role === "professional" && !proRole && (
                            <div className="relative">
                              <button onClick={() => setRolePopover(rp => rp === u.id ? null : u.id)}
                                className="text-xs font-bold px-3 py-1.5 rounded-lg border border-orange-200 text-orange-600 bg-orange-50 hover:bg-orange-100 transition flex items-center gap-1">
                                <Glyph e="🏷" /> Assign Role <span className="text-[10px]">{rolePopover === u.id ? "▲" : "▼"}</span>
                              </button>
                              {rolePopover === u.id && (
                                <>
                                  <div className="fixed inset-0 z-30" onClick={() => setRolePopover(null)} />
                                  <div className="absolute left-0 bottom-full mb-1 bg-white border border-gray-200 rounded-2xl shadow-2xl z-40 min-w-[168px] py-1.5 overflow-hidden">
                                    {[["Groomer","✂️"],["Trainer","🐕‍🦺"],["Vet","🏥"],["Walker","🦮"],["Boarding","🏠"]].map(([role, icon]) => (
                                      <button key={role}
                                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-orange-50 hover:text-orange-700 transition text-left"
                                        onClick={async () => {
                                          setRolePopover(null);
                                          try {
                                            await api.setUserSubRole(u.id, role);
                                            setUsers(l => l.map(x => x.id === u.id
                                              ? { ...x, professional_profiles: [{ ...(x.professional_profiles?.[0] || {}), sub_role: role }] }
                                              : x));
                                            showToast(`Set as ${role}`);
                                          } catch (err) { showToast((err.message || "Failed"), "error"); }
                                        }}>
                                        <span><Glyph e={icon} /></span> {role}
                                      </button>
                                    ))}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ── Pagination ── */}
                {pageCount > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6 flex-wrap">
                    <button onClick={() => setUserPage(p => Math.max(1, p - 1))} disabled={userPage === 1}
                      className="px-4 py-2 text-xs font-semibold rounded-xl border border-gray-200 text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition">
                      ← Prev
                    </button>
                    <div className="flex gap-1">
                      {(() => {
                        // Show up to 7 page numbers, windowed around current page
                        const total = pageCount;
                        const pages = total <= 7
                          ? Array.from({ length: total }, (_, i) => i + 1)
                          : userPage <= 4
                            ? [...Array.from({ length: 5 }, (_, i) => i + 1), "…", total]
                            : userPage >= total - 3
                              ? [1, "…", ...Array.from({ length: 5 }, (_, i) => total - 4 + i)]
                              : [1, "…", userPage - 1, userPage, userPage + 1, "…", total];
                        return pages.map((p, i) =>
                          p === "…"
                            ? <span key={`e${i}`} className="w-8 h-8 flex items-center justify-center text-xs text-gray-400">…</span>
                            : <button key={p} onClick={() => setUserPage(p)}
                                className={`w-8 h-8 text-xs font-bold rounded-xl transition ${userPage === p ? "bg-orange-500 text-white shadow-sm" : "border border-gray-200 text-gray-500 hover:bg-gray-50"}`}>
                                {p}
                              </button>
                        );
                      })()}
                    </div>
                    <button onClick={() => setUserPage(p => Math.min(pageCount, p + 1))} disabled={userPage === pageCount}
                      className="px-4 py-2 text-xs font-semibold rounded-xl border border-gray-200 text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition">
                      Next →
                    </button>
                    <span className="w-full text-center text-xs text-gray-400 mt-1">
                      Page {userPage} of {pageCount} · {filteredUsers.length} users
                    </span>
                  </div>
                )}
              </>
            )}
          </div>);
}
