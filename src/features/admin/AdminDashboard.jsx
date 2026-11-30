// Author: Sai Kolanupaka
import { useState, useEffect } from "react";
import { api } from "../../api.js";
import { fmtDate } from "../../shared/proData.js";
import { Modal, Inp, PawLogo, SkeletonDashboard } from "../../shared/ui.jsx";
import { Glyph } from "../../components/Icon.jsx";
import { OverviewTab } from "./tabs/OverviewTab.jsx";
import { VerifyTab } from "./tabs/VerifyTab.jsx";
import { UsersTab } from "./tabs/UsersTab.jsx";
import { BookingsTab } from "./tabs/BookingsTab.jsx";
import { LiveTab } from "./tabs/LiveTab.jsx";
import { ReportsTab } from "./tabs/ReportsTab.jsx";
import { LoyaltyTab } from "./tabs/LoyaltyTab.jsx";
import { DbHealthTab } from "./tabs/DbHealthTab.jsx";
import { PayoutsTab } from "./tabs/PayoutsTab.jsx";

/* ══════════════════════════════════════════════
   ADMIN DASHBOARD
══════════════════════════════════════════════ */
export const AdminDashboard = ({ session, onLogout }) => {
  const [view,       setView]       = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [stats,      setStats]      = useState(null);
  const [pending,    setPending]    = useState([]);
  const [users,      setUsers]      = useState([]);
  const [bookings,   setBookings]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [rejectModal,setRejectModal]= useState(null);
  const [rejectReason,setRejectReason]=useState("");
  const [editUserModal, setEditUserModal] = useState(null); // { id, name, email, address, city, area, pincode }
  const [editUserForm,  setEditUserForm]  = useState({});
  const [editUserSaving,setEditUserSaving]= useState(false);
  const [toast,      setToast]      = useState({ msg:"", type:"success" });
  const [health,     setHealth]     = useState(null);
  const [healthRefreshing, setHealthRefreshing] = useState(false);
  const [healthLastAt,     setHealthLastAt]     = useState(null);
  const [dbAudit,    setDbAudit]    = useState(null);
  const [dbAuditLoading, setDbAuditLoading] = useState(false);
  const [dbCleanLoading, setDbCleanLoading] = useState(false);

  /* ── Payout state ── */
  const [payouts, setPayouts] = useState([]);

  /* ── Loyalty Award state ── */
  const [loyaltySearch,       setLoyaltySearch]       = useState("");
  const [loyaltyTarget,       setLoyaltyTarget]       = useState(null);   // selected user object
  const [loyaltyPoints,       setLoyaltyPoints]       = useState("");
  const [loyaltyDesc,         setLoyaltyDesc]         = useState("");
  const [loyaltySubmitting,   setLoyaltySubmitting]   = useState(false);
  const [loyaltyStats,        setLoyaltyStats]        = useState(null);
  const [loyaltyStatsLoading, setLoyaltyStatsLoading] = useState(false);

  /* ── Revenue Reports state ── */
  const [revenueData,    setRevenueData]    = useState(null);
  const [revenueLoading, setRevenueLoading] = useState(false);
  const [revenueFrom,    setRevenueFrom]    = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0,10); });
  const [revenueTo,      setRevenueTo]      = useState(() => new Date().toISOString().slice(0,10));
  // Admin panel shows split INR (India) and USD (US) revenue.
  // currencySymbol used only for legacy stat cards; revenue card uses explicit symbols.
  const currencySymbol = "₹";

  /* ── Admin UX additions ── */
  const [confirmModal,   setConfirmModal]   = useState(null);   // { action, userId?, userName?, userIds?, count? }
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [selectedUsers,  setSelectedUsers]  = useState(new Set());
  const PAGE_SIZE  = 25;
  const [userPage,    setUserPage]    = useState(1);
  const [now,         setNow]         = useState(() => Date.now()); // drives live deletion countdowns
  const [rolePopover, setRolePopover] = useState(null);              // userId whose role dropdown is open

  /* ── Bookings tab filter state — hoisted from inline IIFE to satisfy Rules of Hooks ── */
  const [bSearch,  setBSearch]  = useState("");
  const [bStatus,  setBStatus]  = useState("All");
  const [bService, setBService] = useState("All");

  /* ── Manual assignment modal ── */
  const [assignModal,    setAssignModal]    = useState(null);  // booking object being assigned
  const [assignPros,     setAssignPros]     = useState([]);
  const [assignLoading,  setAssignLoading]  = useState(false);
  const [assignSending,  setAssignSending]  = useState(null);  // professionalId being sent
  const [assignSearch,   setAssignSearch]   = useState("");

  const openAssignModal = async (booking) => {
    setAssignModal(booking);
    setAssignPros([]);
    setAssignSearch("");
    setAssignLoading(true);
    const roleMap = { Groomer:"Groomer", Trainer:"Trainer", Vet:"Vet", Walker:"Walker", Boarding:"Boarding" };
    const subRole = roleMap[booking.service_type] || "";
    try {
      const res = await api.getProfessionals("", subRole);
      setAssignPros(res.professionals || []);
    } catch { setAssignPros([]); }
    setAssignLoading(false);
  };

  const doAssign = async (professionalId, proName) => {
    if (!assignModal) return;
    setAssignSending(professionalId);
    try {
      await api.adminAssignBooking(assignModal.id, professionalId);
      setBookings(prev => prev.map(b => b.id === assignModal.id
        ? { ...b, assignment_status: "offered", professional_id: professionalId }
        : b
      ));
      showToast(`Assigned to ${proName} — notification sent!`, "success");
      setAssignModal(null);
    } catch (e) {
      showToast(e.message || "Assignment failed", "error");
    }
    setAssignSending(null);
  };

  useEffect(() => {
    Promise.all([
      api.getAdminStats().catch(() => null),
      api.getPendingVerifications().catch(() => ({ pending:[] })),
      api.getAdminUsers().catch(() => ({ users:[] })),
      api.getBookings().catch(() => ({ bookings:[] })),
      api.adminHealth().catch(() => null),
    ]).then(([statsRes, pendRes, usersRes, bkRes, healthRes]) => {
      if (statsRes?.stats) setStats(statsRes.stats);
      setPending(pendRes?.pending || []);
      setUsers(usersRes?.users || []);
      setBookings(bkRes?.bookings || []);
      if (healthRes) { setHealth(healthRes); setHealthLastAt(new Date()); }
    }).finally(() => setLoading(false));
  }, []);

  // ── Platform Status auto-refresh every 60 s ──────────────────────────────
  useEffect(() => {
    const t = setInterval(() => {
      api.adminHealth().then(r => { if (r) { setHealth(r); setHealthLastAt(new Date()); } }).catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  const refreshHealth = async () => {
    if (healthRefreshing) return;
    setHealthRefreshing(true);
    try {
      const r = await api.adminHealth();
      if (r) { setHealth(r); setHealthLastAt(new Date()); }
    } catch {}
    setHealthRefreshing(false);
  };

  // Live tracking auto-refresh — poll every 15s when "live" tab is active
  useEffect(() => {
    if (view !== "live") return;
    const t = setInterval(() => {
      api.getBookings().then(r => setBookings(r.bookings || [])).catch(() => {});
    }, 15000);
    return () => clearInterval(t);
  }, [view]);

  // Tick every 60s to keep deletion countdown timers accurate
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Load payouts whenever the payouts tab is opened
  useEffect(() => {
    if (view !== "payouts") return;
    api.adminGetPayouts().then(r => setPayouts(r.payouts || [])).catch(() => {});
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load loyalty programme stats whenever the loyalty tab is opened
  useEffect(() => {
    if (view !== "loyalty" || loyaltyStats || loyaltyStatsLoading) return;
    setLoyaltyStatsLoading(true);
    api.loyaltyStats(30).then(r => setLoyaltyStats(r)).catch(() => {}).finally(() => setLoyaltyStatsLoading(false));
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset pagination + selection when the user changes filters or search
  useEffect(() => {
    setUserPage(1);
    setSelectedUsers(new Set());
  }, [search, roleFilter]);

  const showToast = (msg, type="success") => { setToast({ msg, type }); setTimeout(() => setToast({ msg:"", type:"success" }), 3500); };

  const approve = async id => {
    try {
      await api.verifyProfessional(id, "approve");
      setPending(l => l.filter(p => p.id !== id));
      showToast("Professional approved and notified!");
    } catch (e) { showToast(e.message, "error"); }
  };
  const reject = async id => {
    try {
      await api.verifyProfessional(id, "reject", rejectReason);
      setPending(l => l.filter(p => p.id !== id));
      setRejectModal(null); setRejectReason("");
      showToast("Application rejected and applicant notified.");
    } catch (e) { showToast(e.message, "error"); }
  };
  // Suspend routes through confirm modal for active→suspended; restore is instant
  const suspend = userId => {
    const u = users.find(u => u.id === userId);
    if (u?.is_active) {
      setConfirmModal({ action: "suspend", userId, userName: u.name || "this user" });
    } else {
      api.suspendUser(userId)
        .then(res => {
          setUsers(l => l.map(u => u.id === userId
            ? { ...u, is_active: res.is_active, suspended_at: res.suspended_at ?? u.suspended_at }
            : u));
          showToast("User restored.");
        })
        .catch(() => showToast("Failed to restore user.", "error"));
    }
  };

  // Delete always requires confirmation
  const deleteUser = userId => {
    const u = users.find(u => u.id === userId);
    setConfirmModal({ action: "delete", userId, userName: u?.name || "this user" });
  };

  /* ── Execute the action confirmed in the modal ── */
  const executeConfirm = async () => {
    if (!confirmModal) return;
    setConfirmLoading(true);
    const { action, userId, userIds } = confirmModal;
    try {
      if (action === "suspend") {
        const res = await api.suspendUser(userId);
        setUsers(l => l.map(u => u.id === userId
          ? { ...u, is_active: res.is_active, suspended_at: res.suspended_at ?? u.suspended_at }
          : u));
        showToast("User suspended — will be deleted in 24 hrs.");
      } else if (action === "delete") {
        await api.deleteUser(userId);
        setUsers(l => l.filter(u => u.id !== userId));
        showToast("User permanently deleted.");
      } else if (action === "bulk_suspend") {
        const ids = [...userIds];
        await Promise.allSettled(ids.map(id => api.suspendUser(id)));
        setUsers(l => l.map(u => userIds.has(u.id)
          ? { ...u, is_active: false, suspended_at: new Date().toISOString() } : u));
        setSelectedUsers(new Set());
        showToast(`${ids.length} user${ids.length !== 1 ? "s" : ""} suspended.`);
      } else if (action === "bulk_delete") {
        const ids = [...userIds];
        const results = await Promise.allSettled(ids.map(id => api.deleteUser(id)));
        const deleted  = ids.filter((_, i) => results[i].status === "fulfilled");
        setUsers(l => l.filter(u => !deleted.includes(u.id)));
        setSelectedUsers(new Set());
        showToast(`${deleted.length} user${deleted.length !== 1 ? "s" : ""} deleted.`);
      } else if (action === "purge_all_suspended") {
        await handlePurgeAllSuspended();
        return; // handlePurgeAllSuspended closes modal + shows toast itself
      }
    } catch (e) { showToast((e.message || "Action failed."), "error"); }
    setConfirmLoading(false);
    setConfirmModal(null);
  };

  /* ── Purge all suspended ── */
  const handlePurgeAllSuspended = async () => {
    try {
      const res = await api.purgeAllSuspended();
      setUsers(u => u.filter(x => x.is_active || x.role === 'admin'));
      setConfirmModal(null);
      showToast(`Deleted ${res.deleted} suspended account${res.deleted !== 1 ? 's' : ''}.`);
    } catch (e) {
      showToast(e.message, "error");
      setConfirmModal(null);
    }
  };

  /* ── Bulk action entry-points ── */
  const handleBulkSuspend = () => {
    if (!selectedUsers.size) return;
    setConfirmModal({ action: "bulk_suspend", userIds: new Set(selectedUsers), count: selectedUsers.size });
  };
  const handleBulkDelete = () => {
    if (!selectedUsers.size) return;
    const hasActive = [...selectedUsers].some(id => users.find(u => u.id === id)?.is_active);
    if (hasActive) { showToast("Bulk delete only works on already-suspended users. Suspend them first.", "error"); return; }
    setConfirmModal({ action: "bulk_delete", userIds: new Set(selectedUsers), count: selectedUsers.size });
  };

  const saveEditUser = async () => {
    if (!editUserModal) return;
    setEditUserSaving(true);
    try {
      await api.adminEditUser(editUserModal.id, {
        name:    editUserForm.name    ?? editUserModal.name,
        email:   editUserForm.email   ?? editUserModal.email,
        address: editUserForm.address ?? editUserModal.address,
        city:    editUserForm.city    ?? editUserModal.city,
        area:    editUserForm.area    ?? editUserModal.area,
        pincode: editUserForm.pincode ?? editUserModal.pincode,
      });
      setUsers(l => l.map(u => u.id === editUserModal.id
        ? { ...u, name: editUserForm.name ?? u.name, email: editUserForm.email ?? u.email }
        : u));
      setEditUserModal(null); setEditUserForm({});
      showToast("User profile updated.");
    } catch (e) { showToast(e.message, "error"); }
    setEditUserSaving(false);
  };

  // Real-time deletion countdown — driven by the `now` ticker (updates every 60 s)
  const deletionCountdown = suspendedAt => {
    if (!suspendedAt) return null;
    const deletesAt = new Date(new Date(suspendedAt).getTime() + 24 * 60 * 60 * 1000);
    const msLeft = deletesAt - now;
    if (msLeft <= 0) return "Deletes imminently";
    const h   = Math.floor(msLeft / 3_600_000);
    const m   = Math.floor((msLeft % 3_600_000) / 60_000);
    const at  = deletesAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const day = deletesAt.toDateString() !== new Date().toDateString()
      ? ` ${deletesAt.toLocaleDateString([], { month:"short", day:"numeric" })}` : "";
    if (h >= 1) return `Deletes in ${h}h ${m}m (at ${at}${day})`;
    return `Deletes in ${m}m (at ${at})`;
  };

  const filteredUsers = users.filter(u =>
    (roleFilter === "All" || u.role === roleFilter.toLowerCase() || u.professional_profiles?.[0]?.sub_role === roleFilter) &&
    (!search || u.name?.toLowerCase().includes(search.toLowerCase()) || u.phone?.includes(search))
  );
  const pageCount      = Math.ceil(filteredUsers.length / PAGE_SIZE);
  const paginatedUsers = filteredUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);

  // Short date formatter used in user cards
  const fmtShort = d => { try { return new Date(d).toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" }); } catch { return "—"; } };

  // Revenue split by currency — use bookings.currency field set server-side at creation
  const completedAll  = bookings.filter(b => b.status === "completed");
  const inrBookings   = completedAll.filter(b => (b.currency || "INR") !== "USD");
  const usdBookings   = completedAll.filter(b => (b.currency || "INR") === "USD");
  const revINR = {
    gross:    inrBookings.reduce((s,b) => s + parseFloat(b.total_amount||b.amount||0), 0),
    platform: inrBookings.reduce((s,b) => s + parseFloat(b.platform_fee||0), 0),
    provider: inrBookings.reduce((s,b) => s + parseFloat(b.provider_earnings||0), 0),
    count:    inrBookings.length,
  };
  const revUSD = {
    gross:    usdBookings.reduce((s,b) => s + parseFloat(b.total_amount||b.amount||0), 0),
    platform: usdBookings.reduce((s,b) => s + parseFloat(b.platform_fee||0), 0),
    provider: usdBookings.reduce((s,b) => s + parseFloat(b.provider_earnings||0), 0),
    count:    usdBookings.length,
  };

  const NAV = [
    { id:"overview", icon:"📊", label:"Overview" },
    { id:"live",     icon:"🗺️", label:"Live",     badge: bookings.filter(b=>["on_the_way","in_progress"].includes(b.assignment_status)).length || 0 },
    { id:"verify",   icon:"🔍", label:"Verify",   badge: pending.length },
    { id:"users",    icon:"👥", label:"Users" },
    { id:"bookings", icon:"📅", label:"Bookings" },
    { id:"reports",  icon:"📈", label:"Reports" },
    { id:"loyalty",  icon:"🎁", label:"Loyalty" },
    { id:"payouts",  icon:"💸", label:"Payouts" },
    { id:"dbhealth", icon:"🗄️", label:"DB" },
  ];

  if (loading) return <SkeletonDashboard label="Loading admin dashboard" stats={4} />;

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-800 text-sm">
      <aside className="hidden md:flex flex-col w-60 min-h-screen bg-gray-950 text-white shrink-0 fixed left-0 top-0 bottom-0">
        <div className="p-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <PawLogo sz={32}/>
            <div>
              <div className="font-extrabold text-orange-400 text-base">PETclub</div>
              <div className="text-xs text-red-400 font-bold tracking-widest">ADMIN</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {NAV.map(n => (
            <button key={n.id} onClick={() => setView(n.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${view === n.id ? "bg-orange-500 text-white shadow-sm" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
              <span className="text-base"><Glyph e={n.icon} /></span>
              <span className="flex-1 text-left">{n.label}</span>
              {n.badge > 0 && <span className="bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center"><Glyph e={n.badge} /></span>}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/5">
          <div className="bg-white/5 rounded-xl p-3 text-center mb-3">
            <div className="text-2xl mb-1"><Glyph e="🛡️" /></div>
            <div className="text-sm font-bold text-white">{session.name || "Admin"}</div>
            <div className="text-xs text-gray-400">Super Admin</div>
          </div>
          <button onClick={onLogout} className="w-full text-xs text-gray-500 hover:text-red-400 flex items-center justify-center gap-2 py-2 rounded-xl hover:bg-white/5 transition">
            <Glyph e="🚪" /> Sign Out
          </button>
          <div className="text-center mt-1">
            <span className="text-[10px] text-gray-700 font-mono tracking-wider">v{__APP_VERSION__}</span>
          </div>
        </div>
      </aside>

      {/* Mobile header + slide-down menu */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-gray-950 text-white flex items-center px-4 py-3 shadow-lg gap-3">
        <PawLogo sz={24}/>
        <span className="font-extrabold text-orange-400 text-sm">PETclub</span>
        <span className="text-xs text-red-400 font-bold tracking-widest">ADMIN</span>
        {health && <span className="ml-auto text-[11px] font-semibold text-emerald-400">● Live</span>}
      </div>
      {mobileMenuOpen && (
        <div className="md:hidden fixed bottom-16 left-0 right-0 z-40 bg-gray-950 text-white p-4 space-y-1 shadow-2xl border-t border-white/10">
          {NAV.map(n => (
            <button key={n.id} onClick={() => { setView(n.id); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${view === n.id ? "bg-orange-500 text-white" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
              <span><Glyph e={n.icon} /></span><span>{n.label}</span>
              {n.badge > 0 && <span className="ml-auto bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center"><Glyph e={n.badge} /></span>}
            </button>
          ))}
          <button onClick={onLogout} className="w-full text-xs text-gray-500 hover:text-red-400 flex items-center gap-2 px-4 py-3 rounded-xl hover:bg-white/5 transition">
            <Glyph e="🚪" /> Sign Out
          </button>
        </div>
      )}

      <main className="flex-1 min-w-0 md:ml-60 pt-14 md:pt-0 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-8 min-h-screen">
        {toast.msg && (
          <div className={`fixed top-16 md:top-4 left-1/2 -translate-x-1/2 z-50 text-sm font-medium px-5 py-3 rounded-full shadow-xl ${toast.type === "error" ? "bg-red-600 text-white" : "bg-gray-900 text-white"}`}>
            {toast.msg}
          </div>
        )}

        {view === "overview" && <OverviewTab bookings={bookings} completedAll={completedAll} health={health} healthLastAt={healthLastAt} healthRefreshing={healthRefreshing} pending={pending} refreshHealth={refreshHealth} revINR={revINR} revUSD={revUSD} setView={setView} stats={stats} users={users} />}

        {view === "verify" && <VerifyTab approve={approve} pending={pending} reject={reject} rejectModal={rejectModal} rejectReason={rejectReason} setRejectModal={setRejectModal} setRejectReason={setRejectReason} />}

        {view === "users" && <UsersTab deleteUser={deleteUser} deletionCountdown={deletionCountdown} filteredUsers={filteredUsers} fmtShort={fmtShort} handleBulkDelete={handleBulkDelete} handleBulkSuspend={handleBulkSuspend} pageCount={pageCount} paginatedUsers={paginatedUsers} roleFilter={roleFilter} rolePopover={rolePopover} search={search} selectedUsers={selectedUsers} setConfirmModal={setConfirmModal} setEditUserForm={setEditUserForm} setEditUserModal={setEditUserModal} setRoleFilter={setRoleFilter} setRolePopover={setRolePopover} setSearch={setSearch} setSelectedUsers={setSelectedUsers} setUserPage={setUserPage} setUsers={setUsers} showToast={showToast} suspend={suspend} userPage={userPage} users={users} />}

        {view === "bookings" && <BookingsTab bSearch={bSearch} bService={bService} bStatus={bStatus} bookings={bookings} currencySymbol={currencySymbol} openAssignModal={openAssignModal} setBSearch={setBSearch} setBService={setBService} setBStatus={setBStatus} setBookings={setBookings} showToast={showToast} />}

        {/* ── LIVE TRIPS OVERVIEW ── */}
        {view === "live" && <LiveTab bookings={bookings} currencySymbol={currencySymbol} setBookings={setBookings} />}

        {/* ══ REPORTS ═══════════════════════════════════════════════════ */}
        {view === "reports" && <ReportsTab revenueData={revenueData} revenueFrom={revenueFrom} revenueLoading={revenueLoading} revenueTo={revenueTo} setRevenueData={setRevenueData} setRevenueFrom={setRevenueFrom} setRevenueLoading={setRevenueLoading} setRevenueTo={setRevenueTo} showToast={showToast} />}

        {/* ══ LOYALTY ════════════════════════════════════════════════════ */}
        {view === "loyalty" && <LoyaltyTab loyaltyDesc={loyaltyDesc} loyaltyPoints={loyaltyPoints} loyaltySearch={loyaltySearch} loyaltyStats={loyaltyStats} loyaltyStatsLoading={loyaltyStatsLoading} loyaltySubmitting={loyaltySubmitting} loyaltyTarget={loyaltyTarget} setLoyaltyDesc={setLoyaltyDesc} setLoyaltyPoints={setLoyaltyPoints} setLoyaltySearch={setLoyaltySearch} setLoyaltyStats={setLoyaltyStats} setLoyaltyStatsLoading={setLoyaltyStatsLoading} setLoyaltySubmitting={setLoyaltySubmitting} setLoyaltyTarget={setLoyaltyTarget} setUsers={setUsers} showToast={showToast} users={users} />}

        {/* ══ DB HEALTH ══════════════════════════════════════════════════ */}
        {view === "dbhealth" && <DbHealthTab dbAudit={dbAudit} dbAuditLoading={dbAuditLoading} dbCleanLoading={dbCleanLoading} setDbAudit={setDbAudit} setDbAuditLoading={setDbAuditLoading} setDbCleanLoading={setDbCleanLoading} setUsers={setUsers} showToast={showToast} />}

        {view === "payouts" && <PayoutsTab payouts={payouts} setPayouts={setPayouts} showToast={showToast} />}

      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-t border-gray-100 z-40 shadow-nav nav-safe">
        <div className="flex">
          {[
            { id:"overview",  icon:"📊", label:"Overview" },
            { id:"verify",    icon:"🔍", label:"Verify",  badge: NAV.find(n=>n.id==="verify")?.badge || 0 },
            { id:"users",     icon:"👥", label:"Users" },
            { id:"bookings",  icon:"📅", label:"Bookings" },
          ].map(n => (
            <button key={n.id} onClick={() => { setView(n.id); setMobileMenuOpen(false); }}
              className={`flex-1 flex flex-col items-center py-3 text-xs font-semibold transition-colors relative ${view === n.id ? "text-orange-500" : "text-gray-400"}`}>
              {view === n.id && <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-orange-500 rounded-full"/>}
              <span className="text-xl mb-0.5 relative">
                <Glyph e={n.icon} />
                {n.badge > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold"><Glyph e={n.badge} /></span>}
              </span>
              {n.label}
            </button>
          ))}
          {/* More — opens the full nav dropdown; badge shows if secondary views have alerts */}
          {(() => {
            const moreBadge = NAV.filter(n => !["overview","verify","users","bookings"].includes(n.id))
              .reduce((s, n) => s + (n.badge || 0), 0);
            const moreActive = !["overview","verify","users","bookings"].includes(view);
            return (
              <button onClick={() => setMobileMenuOpen(o => !o)}
                className={`flex-1 flex flex-col items-center py-3 text-xs font-semibold transition-colors relative ${moreActive || mobileMenuOpen ? "text-orange-500" : "text-gray-400"}`}>
                {(moreActive || mobileMenuOpen) && <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-orange-500 rounded-full"/>}
                <span className="text-xl mb-0.5 relative">
                  <Glyph e={mobileMenuOpen ? "✕" : "⋯"} />
                  {moreBadge > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">{moreBadge}</span>}
                </span>
                More
              </button>
            );
          })()}
        </div>
      </nav>

      {/* ══ GLOBAL CONFIRM MODAL ══════════════════════════════════════════════
          Used for Suspend, Delete, Bulk Suspend, and Bulk Delete.
          Rendered at the root level so it overlays all views correctly.     */}
      {confirmModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99998] flex items-center justify-center p-4"
          onClick={() => !confirmLoading && setConfirmModal(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl p-7 max-w-sm w-full"
            onClick={e => e.stopPropagation()}
          >
            {/* Icon */}
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 ${
              confirmModal.action.includes("delete") ? "bg-red-100" : "bg-amber-100"
            }`}>
              <Glyph e={confirmModal.action.includes("delete") ? "🗑️" : "⏸"} />
            </div>

            {/* Title */}
            <h3 className="text-lg font-extrabold text-gray-900 text-center mb-2">
              {confirmModal.action === "suspend"             && "Suspend User?"}
              {confirmModal.action === "delete"              && "Delete User?"}
              {confirmModal.action === "bulk_suspend"        && `Suspend ${confirmModal.count} Users?`}
              {confirmModal.action === "bulk_delete"         && `Delete ${confirmModal.count} Users?`}
              {confirmModal.action === "purge_all_suspended" && `Purge All ${confirmModal.count} Suspended Accounts?`}
            </h3>

            {/* Body */}
            <p className="text-sm text-gray-500 text-center mb-6 leading-relaxed">
              {confirmModal.action === "purge_all_suspended" && (
                <>Permanently delete all <strong className="text-gray-800">{confirmModal.count} suspended account{confirmModal.count !== 1 ? "s" : ""}</strong>?
                  All their data, profiles, and logs will be removed. This cannot be undone.</>
              )}
              {confirmModal.action === "suspend" && (
                <>Are you sure you want to suspend <strong className="text-gray-800">{confirmModal.userName}</strong>?
                  They will be locked out and permanently deleted after 24 hours if not restored.</>
              )}
              {confirmModal.action === "delete" && (
                <>Permanently delete <strong className="text-gray-800">{confirmModal.userName}</strong>?
                  All data for this account will be removed. This cannot be undone.</>
              )}
              {confirmModal.action === "bulk_suspend" && (
                <>Suspend all <strong className="text-gray-800">{confirmModal.count} selected users</strong>?
                  They will be locked out and scheduled for deletion in 24 hours.</>
              )}
              {confirmModal.action === "bulk_delete" && (
                <>Permanently delete all <strong className="text-gray-800">{confirmModal.count} selected users</strong>?
                  This action cannot be undone.</>
              )}
            </p>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmModal(null)}
                disabled={confirmLoading}
                className="flex-1 border-2 border-gray-200 text-gray-600 font-bold py-3 rounded-2xl text-sm hover:bg-gray-50 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={executeConfirm}
                disabled={confirmLoading}
                className={`flex-1 font-bold py-3 rounded-2xl text-sm text-white transition disabled:opacity-60 ${
                  confirmModal.action.includes("delete")
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-amber-500 hover:bg-amber-600"
                }`}
              >
                {confirmLoading
                  ? "Processing…"
                  : confirmModal.action === "purge_all_suspended" ? "Purge All"
                  : confirmModal.action.includes("delete") ? "Delete" : "Suspend"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ GLOBAL EDIT USER MODAL ═══════════════════════════════════════════
          Moved here from inside the verify view (where it was unreachable).
          The Edit button lives in the users view, so the modal must be global. */}
      {editUserModal && (
        <Modal title={`Edit User — ${editUserModal.name || editUserModal.id}`} onClose={() => { setEditUserModal(null); setEditUserForm({}); }}>
          <p className="text-xs text-gray-400 mb-4">Correct bad data for this user. Leave a field unchanged to keep the current value.</p>
          <Inp label="Full Name" defaultValue={editUserModal.name || ""} onChange={e => setEditUserForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" />
          <div className="mb-3">
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Email</label>
            <input
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all bg-white"
              defaultValue={editUserModal.email || ""}
              onChange={e => setEditUserForm(f => ({ ...f, email: e.target.value }))}
              placeholder="correct@email.com"
              type="email"
            />
            {editUserModal.email && (
              <p className="text-xs text-amber-600 mt-1">
                Current: <strong>{editUserModal.email}</strong>
                {(editUserModal.email.endsWith(".conm") || editUserModal.email.endsWith(".con")) && " Bad TLD"}
              </p>
            )}
          </div>
          <Inp label="Address" defaultValue={editUserModal.address || ""} onChange={e => setEditUserForm(f => ({ ...f, address: e.target.value }))} placeholder="Full address" />
          <div className="grid grid-cols-2 gap-3">
            <Inp label="City"    defaultValue={editUserModal.city    || ""} onChange={e => setEditUserForm(f => ({ ...f, city:    e.target.value }))} placeholder="City" />
            <Inp label="Pincode" defaultValue={editUserModal.pincode || ""} onChange={e => setEditUserForm(f => ({ ...f, pincode: e.target.value }))} placeholder="Pincode" />
          </div>
          <Inp label="Area / Locality" defaultValue={editUserModal.area || ""} onChange={e => setEditUserForm(f => ({ ...f, area: e.target.value }))} placeholder="Area" />
          <div className="flex gap-3 mt-2">
            <button onClick={() => { setEditUserModal(null); setEditUserForm({}); }}
              className="flex-1 border border-gray-200 text-gray-600 font-semibold py-3 rounded-xl text-sm hover:bg-gray-50">
              Cancel
            </button>
            <button onClick={saveEditUser} disabled={editUserSaving}
              className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition">
              {editUserSaving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </Modal>
      )}

      {/* ══ ASSIGN PROVIDER MODAL ══════════════════════════════════════════════ */}
      {assignModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99999] flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <div>
                <h2 className="text-base font-extrabold text-gray-900">Assign Provider</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  {assignModal.service_name || assignModal.service_type} · {assignModal.users?.name || "Customer"} · {fmtDate(assignModal.scheduled_at)}
                </p>
              </div>
              <button onClick={() => setAssignModal(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
            </div>

            {/* Search */}
            <div className="px-5 pt-4 pb-2">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"><Glyph e="🔍" /></span>
                <input
                  value={assignSearch}
                  onChange={e => setAssignSearch(e.target.value)}
                  placeholder="Search by name or city…"
                  className="w-full border border-gray-200 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition"/>
              </div>
            </div>

            {/* Pro list */}
            <div className="flex-1 overflow-y-auto px-5 pb-5">
              {assignLoading ? (
                <div className="py-10 text-center text-gray-400 text-sm">Loading providers…</div>
              ) : assignPros.length === 0 ? (
                <div className="py-10 text-center">
                  <div className="text-3xl mb-2">😔</div>
                  <p className="text-sm font-semibold text-gray-600">No available {assignModal.service_type}s found</p>
                  <p className="text-xs text-gray-400 mt-1">Try approving more providers or check availability settings</p>
                </div>
              ) : (
                <div className="space-y-2 mt-1">
                  {assignPros
                    .filter(p => {
                      const q = assignSearch.trim().toLowerCase();
                      return !q || (p.users?.name || "").toLowerCase().includes(q) || (p.city || "").toLowerCase().includes(q);
                    })
                    .map(p => (
                      <div key={p.id} className="flex items-center justify-between bg-gray-50 rounded-2xl px-4 py-3 hover:bg-orange-50 transition">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-base"><Glyph e={({Groomer:"✂️",Trainer:"🐕‍🦺",Vet:"🏥",Walker:"🦮",Boarding:"🏠"})[p.sub_role] || "👤"} /></span>
                            <span className="font-bold text-sm text-gray-800 truncate">{p.users?.name || "—"}</span>
                            {p.rating && <span className="text-[10px] bg-amber-50 text-amber-600 font-bold px-1.5 py-0.5 rounded-full"><Glyph e="⭐" /> {p.rating}</span>}
                          </div>
                          <div className="text-xs text-gray-400 mt-0.5 ml-7">{p.sub_role} · {p.city || "—"}{p.area ? `, ${p.area}` : ""}</div>
                          {p.service_areas && <div className="text-[10px] text-gray-400 ml-7 truncate">{p.service_areas}</div>}
                        </div>
                        <button
                          disabled={assignSending === p.id}
                          onClick={() => doAssign(p.id, p.users?.name || p.id)}
                          className="ml-3 shrink-0 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-xs px-4 py-2 rounded-xl transition active:scale-95">
                          {assignSending === p.id ? "…" : "Assign"}
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
