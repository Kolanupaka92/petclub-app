// Author: Sai Kolanupaka
import { useState, useEffect, useRef } from "react";
import { api } from "../../api.js";
import EmailVerify from "../../components/EmailVerify.jsx";
import { bufferPosition, saveTokenToGpsDb } from "../../utils/gpsBuffer.js";
import WhatsAppFAB from "../../components/WhatsAppFAB.jsx";
import ChatModal from "../../components/ChatModal.jsx";
import { rIcon, rColor, getIdTypes, ROLE_CONFIG } from "../../shared/proData.js";
import { Modal, Inp, Sel, Txta, PhotoUpload, PawLogo, SkeletonDashboard } from "../../shared/ui.jsx";
import { Glyph } from "../../components/Icon.jsx";
import { HomeTab } from "./tabs/HomeTab.jsx";
import { RequestsTab } from "./tabs/RequestsTab.jsx";
import { BookingsTab } from "./tabs/BookingsTab.jsx";
import { EarningsTab } from "./tabs/EarningsTab.jsx";
import { ProfileTab } from "./tabs/ProfileTab.jsx";

/* ── Countdown Timer (Uber-style request expiry) ── */

/* One labelled row on the profile tab. */

export const ProfessionalDashboard = ({ session, onLogout }) => {
  const [view,      setView]      = useState("home");
  const [profile,   setProfile]   = useState(null);
  const [bookings,  setBookings]  = useState([]);
  const [requests,  setRequests]  = useState([]);
  const [health,    setHealth]    = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [available, setAvailable] = useState(true);
  const [editModal, setEditModal] = useState(false);
  const [idModal,   setIdModal]   = useState(false);
  const [editForm,  setEditForm]  = useState({});
  const [idForm,    setIdForm]    = useState({ idType: "", idNumber: "", idPhoto: null });
  const [saving,    setSaving]    = useState(false);
  const [toast,     setToast]     = useState({ msg: "", type: "success" });
  const [responding,   setResponding]   = useState({});
  const [earnings,     setEarnings]     = useState(null);  // { total, paid, pending, bookings[] }
  const [earningsLoad, setEarningsLoad] = useState(false);
  const [sharingLocId,    setSharingLocId]    = useState(null);  // bookingId being shared
  const [bgWarning,       setBgWarning]       = useState(false); // page-hidden warning
  const [chatBooking,     setChatBooking]     = useState(null);  // booking open in chat
  const [serviceNotes,    setServiceNotes]    = useState({});    // { [bookingId]: text }
  const [noShowLoading,   setNoShowLoading]   = useState(null);  // bookingId being marked
  const [payoutModal,     setPayoutModal]     = useState(false);
  const [payoutForm,      setPayoutForm]      = useState({ payment_type: "upi", upi_id: "", bank_name: "", account_number: "", account_holder: "", ifsc_code: "" });
  const [payoutSaving,    setPayoutSaving]    = useState(false);
  const watchIdRef        = useRef(null);  // watchPosition ID
  const lastSentRef       = useRef(0);     // throttle: min 10s between sends
  const wakeLockRef       = useRef(null);  // Screen Wake Lock sentinel (keeps screen on during transit)
  const visCleanupRef     = useRef(null);  // visibilitychange cleanup fn — stored here, NOT on the numeric watchPosition ID

  // ── Screen Wake Lock helpers ────────────────────────────────────────────────
  // Keeps the provider's screen on so watchPosition keeps firing normally.
  // The Web Geolocation API runs in the main browser thread; when the screen
  // locks the OS suspends the thread (especially on iOS Safari). Holding a
  // wake lock is the only reliable PWA-based solution.
  //
  // Service workers CANNOT access navigator.geolocation — it is not in the SW
  // spec. Background Sync in the SW handles offline *buffering* (network drops),
  // not GPS suspension from screen lock.
  const acquireWakeLock = async () => {
    if (!('wakeLock' in navigator) || document.hidden) return; // API absent or screen already off
    try {
      if (wakeLockRef.current) return; // already held
      wakeLockRef.current = await navigator.wakeLock.request('screen');
      // If the OS releases the lock (battery saver, incoming call, etc.) auto-reacquire
      wakeLockRef.current.addEventListener('release', () => {
        wakeLockRef.current = null;
        // Re-acquire only if we're still actively tracking
        if (watchIdRef.current !== null) acquireWakeLock();
      }, { once: true });
    } catch (e) {
      // NotAllowedError is expected when document is hidden; others are benign
      console.warn('[WakeLock] Could not acquire:', e.message);
    }
  };

  const releaseWakeLock = () => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  };
  // ─────────────────────────────────────────────────────────────────────────

  // "On My Way" — notify customer + start continuous GPS watchPosition
  const startJourney = async (bookingId) => {
    if (!navigator.geolocation) { showToast("GPS not available on this device."); return; }
    try {
      await api.startJourney(bookingId);
      showToast("Journey started! Customer has been notified.");
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, assignment_status: 'on_the_way' } : b));
    } catch (e) { showToast((e.message || "Failed to start journey")); return; }
    startLocationSharing(bookingId);
  };

  // "Start Service" — transition on_the_way → in_progress when pro arrives
  const startService = async (bookingId) => {
    try {
      await api.updateBookingStatus(bookingId, 'in_progress');
      showToast("Service started! Good luck!");
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'in_progress', assignment_status: 'in_progress' } : b));
    } catch (e) { showToast((e.message || "Failed to start service")); }
  };

  // "Mark Complete" — mark service done by professional
  const markComplete = async (bookingId, notes = "") => {
    try {
      await api.updateBookingStatus(bookingId, 'completed', notes ? { service_notes: notes } : {});
      showToast("Service marked as complete!");
      stopLocationSharing();
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'completed', assignment_status: 'completed' } : b));
      setServiceNotes(prev => { const n = { ...prev }; delete n[bookingId]; return n; });
    } catch (e) { showToast((e.message || "Failed to mark complete")); }
  };

  // watchPosition — fires continuously as device moves; throttled to max 1 send/10s
  // More reliable than setInterval on mobile (browser-native, lower battery drain)
  const startLocationSharing = (bookingId) => {
    if (!navigator.geolocation) return;

    // ── Clean up any previous watch + visibility listener ──────────────────
    if (visCleanupRef.current) {
      document.removeEventListener('visibilitychange', visCleanupRef.current);
      visCleanupRef.current = null;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setSharingLocId(bookingId);
    lastSentRef.current = 0;

    // Token is now an httpOnly cookie — SW background sync uses credentials:'include'
    saveTokenToGpsDb('').catch(() => {});

    // Acquire wake lock — keeps screen on so watchPosition isn't suspended
    acquireWakeLock();

    // ── GPS watch ───────────────────────────────────────────────────────────
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSentRef.current < 10000) return; // throttle: send max every 10s
        lastSentRef.current = now;
        api.updateLocation(bookingId, pos.coords.latitude, pos.coords.longitude)
          .catch(() => {
            // Network drop — buffer position in IndexedDB for SW Background Sync retry
            bufferPosition(bookingId, pos.coords.latitude, pos.coords.longitude).catch(() => {});
          });
      },
      (err) => {
        console.warn('[GPS watch error]', err.code, err.message);
        if (err.code === 1) showToast("GPS permission denied — location sharing paused.");
      },
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 5000 }
    );

    // ── Visibility change handler ───────────────────────────────────────────
    // When the screen wakes back up: re-acquire wake lock + re-attach watch
    // (some browsers cancel watchPosition while the page is hidden)
    // NOTE: stored in visCleanupRef — NOT on the numeric watchPosition ID
    // (setting properties on primitives silently fails in JS non-strict mode)
    const onVisibility = () => {
      if (document.hidden) {
        setBgWarning(true);
      } else {
        setBgWarning(false);
        acquireWakeLock(); // re-acquire if OS released it while hidden
        // Re-attach the watch if the browser suspended it
        if (watchIdRef.current !== null) startLocationSharing(bookingId);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    visCleanupRef.current = onVisibility;
  };

  const stopLocationSharing = () => {
    // Remove visibility listener
    if (visCleanupRef.current) {
      document.removeEventListener('visibilitychange', visCleanupRef.current);
      visCleanupRef.current = null;
    }
    // Stop GPS watch
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    // Release wake lock — screen can sleep normally again
    releaseWakeLock();
    setSharingLocId(null);
    setBgWarning(false);
    showToast("Location sharing stopped.");
  };

  // Clean up on unmount — runs when the pro navigates away mid-journey
  useEffect(() => () => {
    if (visCleanupRef.current)
      document.removeEventListener('visibilitychange', visCleanupRef.current);
    if (watchIdRef.current !== null)
      navigator.geolocation.clearWatch(watchIdRef.current);
    releaseWakeLock();
  }, []);

  const subRole  = session.subRole || "Groomer";
  const cfg      = ROLE_CONFIG[subRole] || ROLE_CONFIG.Groomer;
  const idTypes  = getIdTypes(session.phone);
  const isIndia  = session.phone?.startsWith("+91");
  const currencySymbol = (() => {
    const phone = session?.phone || "";
    if (phone.startsWith("+91"))  return "₹";
    if (phone.startsWith("+1"))   return "$";
    if (phone.startsWith("+44"))  return "£";
    if (phone.startsWith("+61"))  return "A$";
    if (phone.startsWith("+971")) return "AED";
    if (phone.startsWith("+65"))  return "S$";
    if (phone.startsWith("+60"))  return "RM";
    return "₹";
  })();
  const numLocale = (() => {
    const phone = session?.phone || "";
    if (phone.startsWith("+91"))  return "en-IN";
    if (phone.startsWith("+1"))   return "en-US";
    if (phone.startsWith("+44"))  return "en-GB";
    if (phone.startsWith("+61"))  return "en-AU";
    if (phone.startsWith("+971")) return "ar-AE";
    if (phone.startsWith("+65"))  return "en-SG";
    if (phone.startsWith("+60"))  return "ms-MY";
    return "en-IN";
  })();

  const refreshRequests = () => api.getIncomingBookings().then(r => setRequests(r.bookings || [])).catch(() => {});

  useEffect(() => {
    Promise.all([
      api.getMyProProfile().catch(() => null),
      api.getBookings().catch(() => ({ bookings: [] })),
      api.getIncomingBookings().catch(() => ({ bookings: [] })),
      api.health().catch(() => null),
    ]).then(([profRes, bkRes, reqRes, healthRes]) => {
      if (profRes?.profile) { setProfile(profRes.profile); setAvailable(profRes.profile?.is_available ?? true); }
      setBookings(bkRes?.bookings || []);
      setRequests(reqRes?.bookings || []);
      if (healthRes) setHealth(healthRes);
    }).finally(() => setLoading(false));

    // Auto-refresh requests every 30 seconds (like Ola/Uber)
    const interval = setInterval(refreshRequests, 30000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Poll for approval while pending ─────────────────────────────────────
  // Checks every 30 s whether verification_status has changed to "approved".
  // Stops automatically once approved so it doesn't run forever.
  useEffect(() => {
    if (!profile || profile.verification_status === "approved") return;
    const t = setInterval(() => {
      api.getMyProProfile().then(res => {
        if (res?.profile?.verification_status === "approved") {
          setProfile(res.profile);
          setAvailable(res.profile.is_available ?? false);
          showToast("You're verified! You can now go Online and accept bookings.");
        }
      }).catch(() => {});
    }, 30_000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.verification_status]);

  // Load earnings data lazily when the Earnings tab is first opened
  useEffect(() => {
    if (view !== 'earnings' || earnings !== null) return;
    setEarningsLoad(true);
    api.getEarnings().then(r => setEarnings(r.earnings || { total: 0, paid: 0, pending: 0, bookings: [] }))
      .catch(() => setEarnings({ total: 0, paid: 0, pending: 0, bookings: [] }))
      .finally(() => setEarningsLoad(false));
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast({ msg: "", type: "success" }), 3500); };

  const handleRespond = async (bookingId, action) => {
    setResponding(r => ({ ...r, [bookingId]: action }));
    try {
      const res = await api.respondBooking(bookingId, action);
      showToast(action === "accept" ? "Booking accepted! Customer notified." : "Request passed to next professional.");
      setRequests(prev => prev.filter(r => r.id !== bookingId));
      if (action === "accept") {
        api.getBookings().then(r => setBookings(r.bookings || [])).catch(() => {});
      }
    } catch (e) { showToast((e.message || "Failed")); }
    setResponding(r => { const n = {...r}; delete n[bookingId]; return n; });
  };

  const todayBk     = bookings.filter(b => { try { return new Date(b.scheduled_at).toDateString() === new Date().toDateString(); } catch { return false; } });
  const upcomingBk  = bookings.filter(b => ["upcoming","confirmed","on_the_way","in_progress"].includes(b.assignment_status || b.status));
  const completedBk = bookings.filter(b => b.status === "completed" || b.assignment_status === "completed");
  const activeRequests = requests.filter(r => new Date(r.response_deadline) > new Date());

  const isVerified  = profile?.verification_status === "approved";
  const grad        = rColor(subRole);

  const [verifyEmail, setVerifyEmail] = useState(null); // new address awaiting its code

  const saveProfile = async () => {
    setSaving(true);
    try {
      const newEmail = editForm.email?.trim().toLowerCase();
      const saved = await api.updateMyProProfile({ ...editForm, email: newEmail || undefined });
      // email stays as is until the new address is confirmed with a code
      setProfile(p => ({ ...p, ...editForm, email: p?.email }));
      setEditModal(false);
      if (saved?.email_verification_required) setVerifyEmail(newEmail);
      showToast(saved?.email_verification_required ? "Saved. Confirm your new email to finish." : "Profile updated!");
    } catch (e) { showToast(e.message); }
    setSaving(false);
  };

  const saveId = async () => {
    setSaving(true);
    try {
      await api.uploadIdPhoto({ docType: idForm.idType, docNumber: idForm.idNumber, docPhoto: idForm.idPhoto });
      setIdModal(false);
      showToast("ID uploaded — pending admin review");
    } catch (e) { showToast(e.message); }
    setSaving(false);
  };

  const NAV = [
    { id:"home",     icon:"🏠", label:"Home" },
    { id:"requests", icon:"🔔", label:"Requests",  badge: activeRequests.length || null },
    { id:"bookings", icon:"📅", label:"Bookings" },
    { id:"earnings", icon:"💰", label:"Earnings" },
    { id:"profile",  icon:"👤", label:"Profile" },
  ];

  if (loading) return <SkeletonDashboard label="Loading your dashboard" header={rColor(session.subRole)} />;

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-800 text-sm">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-60 min-h-screen bg-gray-950 text-white shrink-0 fixed left-0 top-0 bottom-0">
        <div className="p-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <PawLogo sz={32}/>
            <div>
              <div className="font-extrabold text-orange-400 text-base">PETclub</div>
              <div className="text-xs text-gray-400">Professional Portal</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {NAV.map(n => (
            <button key={n.id} onClick={() => setView(n.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${view === n.id ? "bg-orange-500 text-white shadow-sm" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
              <span className="text-base"><Glyph e={n.icon} /></span>
              <span className="flex-1 text-left">{n.label}</span>
              {n.badge ? <span className="bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center"><Glyph e={n.badge} /></span> : null}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/5">
          <div className={`bg-gradient-to-br ${grad} rounded-xl p-4 mb-3 text-center`}>
            <div className="text-3xl mb-1 text-white flex justify-center"><Glyph e={rIcon(subRole)} /></div>
            <div className="font-bold text-white text-sm truncate">{profile?.name || session.name || "Pro"}</div>
            <div className="text-white/70 text-xs">{subRole}</div>
            <div className={`mt-2 inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-full ${isVerified ? "bg-white/20 text-white" : "bg-white/10 text-white/70"}`}>
              {isVerified ? (available ? "Online" : "Offline") : "Pending"}
            </div>
          </div>
          <button onClick={onLogout} className="w-full text-xs text-gray-500 hover:text-red-400 flex items-center justify-center gap-2 py-2 rounded-xl hover:bg-white/5 transition">
            <Glyph e="🚪" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 md:ml-60 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-8 min-h-[100dvh]">
        {/* Toast */}
        {toast.msg && (
          <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 text-sm font-medium px-5 py-3 rounded-full shadow-xl ${toast.type === "error" ? "bg-red-600 text-white" : "bg-gray-900 text-white"}`}>
            {toast.msg}
          </div>
        )}

        {/* ── HOME ── */}
        {view === "home" && <HomeTab available={available} completedBk={completedBk} grad={grad} isVerified={isVerified} onLogout={onLogout} profile={profile} session={session} setAvailable={setAvailable} showToast={showToast} subRole={subRole} todayBk={todayBk} />}

        {/* ── REQUESTS (Incoming offers — Uber/Ola style) ── */}
        {view === "requests" && <RequestsTab activeRequests={activeRequests} currencySymbol={currencySymbol} handleRespond={handleRespond} health={health} refreshRequests={refreshRequests} responding={responding} />}

        {/* ── BOOKINGS ── */}
        {view === "bookings" && <BookingsTab bgWarning={bgWarning} bookings={bookings} completedBk={completedBk} currencySymbol={currencySymbol} isIndia={isIndia} markComplete={markComplete} noShowLoading={noShowLoading} serviceNotes={serviceNotes} setBookings={setBookings} setChatBooking={setChatBooking} setNoShowLoading={setNoShowLoading} setServiceNotes={setServiceNotes} sharingLocId={sharingLocId} showToast={showToast} startJourney={startJourney} startLocationSharing={startLocationSharing} startService={startService} stopLocationSharing={stopLocationSharing} todayBk={todayBk} upcomingBk={upcomingBk} />}

        {/* ── EARNINGS ── */}
        {view === "earnings" && <EarningsTab currencySymbol={currencySymbol} earnings={earnings} earningsLoad={earningsLoad} grad={grad} isIndia={isIndia} numLocale={numLocale} setPayoutModal={setPayoutModal} />}

        {/* ── PROFILE ── */}
        {view === "profile" && <ProfileTab cfg={cfg} currencySymbol={currencySymbol} grad={grad} idTypes={idTypes} isIndia={isIndia} isVerified={isVerified} onLogout={onLogout} profile={profile} session={session} setEditForm={setEditForm} setEditModal={setEditModal} setIdForm={setIdForm} setIdModal={setIdModal} subRole={subRole} />}
      </main>

      {/* Mobile nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-t border-gray-100 z-40 shadow-nav nav-safe">
        <div className="flex">
          {NAV.map(n => (
            <button key={n.id} onClick={() => setView(n.id)}
              className={`flex-1 flex flex-col items-center py-3 text-xs font-semibold transition-colors relative ${view === n.id ? "text-orange-500" : "text-gray-400"}`}>
              {view === n.id && <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-orange-500 rounded-full"/>}
              <span className="relative">
                <span className="text-xl"><Glyph e={n.icon} /></span>
                {n.badge ? <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center"><Glyph e={n.badge} /></span> : null}
              </span>
              <span className="mt-0.5">{n.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Confirm new email */}
      {verifyEmail && (
        <Modal title="Confirm your email" onClose={() => setVerifyEmail(null)}>
          <EmailVerify
            email={verifyEmail}
            skipLabel="Keep my current email"
            onSkip={() => setVerifyEmail(null)}
            onVerified={verified => { setProfile(p => ({ ...p, email: verified })); setVerifyEmail(null); showToast("Email confirmed!"); }}
          />
        </Modal>
      )}

      {/* Edit Profile Modal */}
      {editModal && (
        <Modal title="Edit Profile" onClose={() => setEditModal(false)}>
          <Inp label="Full Name"    value={editForm.name||""}          onChange={e => setEditForm(f => ({...f, name:e.target.value}))}/>
          <Inp label="Email"        type="email" value={editForm.email||""} onChange={e => setEditForm(f => ({...f, email:e.target.value}))}/>
          <Inp label="City"         value={editForm.city||""}          onChange={e => setEditForm(f => ({...f, city:e.target.value}))}/>
          <Sel label="Experience"   opts={["<1 year","1–2 years","2–5 years","5–8 years","8+ years"]} value={editForm.experience||""} onChange={e => setEditForm(f => ({...f, experience:e.target.value}))}/>
          <Inp label="Languages"    placeholder="Hindi, English" value={editForm.langs||""} onChange={e => setEditForm(f => ({...f, langs:e.target.value}))}/>
          <Inp label="Service Areas" placeholder="Andheri, Juhu" value={editForm.service_areas||""} onChange={e => setEditForm(f => ({...f, service_areas:e.target.value}))}/>
          {subRole === "Vet" && <>
            <Inp label="Clinic Name"    value={editForm.clinic_name||""}    onChange={e => setEditForm(f => ({...f, clinic_name:e.target.value}))}/>
            <Inp label="License Number" value={editForm.license_number||""} onChange={e => setEditForm(f => ({...f, license_number:e.target.value}))}/>
          </>}
          {subRole === "Trainer" && <Inp label="Certifications" value={editForm.certification||""} onChange={e => setEditForm(f => ({...f, certification:e.target.value}))}/>}
          <Txta label="Bio / About Me" value={editForm.bio||""} onChange={e => setEditForm(f => ({...f, bio:e.target.value}))} rows={4}/>
          <div className="mt-4 mb-1">
            <label className="block text-xs font-semibold text-gray-500 mb-2">Pricing ({currencySymbol} per session)</label>
            <div className="grid grid-cols-3 gap-2">
              <Inp label={cfg.pricing.a} type="number" placeholder={isIndia?"599":"29"}  value={editForm.price_basic||""}  onChange={e => setEditForm(f => ({...f, price_basic:e.target.value}))}/>
              <Inp label={cfg.pricing.b} type="number" placeholder={isIndia?"999":"59"}  value={editForm.price_full||""}   onChange={e => setEditForm(f => ({...f, price_full:e.target.value}))}/>
              <Inp label={cfg.pricing.c} type="number" placeholder={isIndia?"1499":"99"} value={editForm.price_custom||""} onChange={e => setEditForm(f => ({...f, price_custom:e.target.value}))}/>
            </div>
          </div>
          <button onClick={saveProfile} disabled={saving} className="w-full bg-orange-500 text-white font-bold py-3.5 rounded-2xl hover:bg-orange-600 disabled:opacity-60 transition mt-2">
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </Modal>
      )}

      {/* Update ID Modal */}
      {idModal && (
        <Modal title="Update Government ID" onClose={() => setIdModal(false)}>
          <div className={`flex items-center gap-3 p-3 rounded-xl mb-4 ${isIndia ? "bg-orange-50 border border-orange-200" : "bg-blue-50 border border-blue-200"}`}>
            <span className="text-xl">{isIndia ? "🇮🇳" : "🇺🇸"}</span>
            <div className="text-xs text-gray-600 font-medium">{isIndia ? "Accepted: Aadhar, PAN, Passport, DL" : "Accepted: Passport, Driver's License, State ID"}</div>
          </div>
          <Sel label="ID Type" opts={idTypes.map(t => ({ value: t.value, label: t.label }))} value={idForm.idType} onChange={e => setIdForm(f => ({...f, idType:e.target.value}))}/>
          <Inp label="ID Number *" placeholder={idTypes.find(t => t.value === idForm.idType)?.hint || "Enter number"} value={idForm.idNumber} onChange={e => setIdForm(f => ({...f, idNumber:e.target.value}))}/>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-500 mb-2">ID Photo (front side)</label>
            <PhotoUpload value={idForm.idPhoto} onChange={(b64) => setIdForm(f => ({...f, idPhoto:b64}))} label="Upload ID photo" hint="JPG / PNG · Max 5 MB"/>
          </div>
          <p className="text-xs text-gray-400 mb-4"><Glyph e="🔒" /> Seen only by PETclub admins. Never shared publicly.</p>
          <button onClick={saveId} disabled={saving || !idForm.idNumber.trim()} className="w-full bg-blue-600 text-white font-bold py-3.5 rounded-2xl hover:bg-blue-700 disabled:opacity-60 transition">
            {saving ? "Uploading…" : "Submit ID"}
          </button>
        </Modal>
      )}

      {/* In-app chat with customer */}
      {chatBooking && (
        <ChatModal
          booking={chatBooking}
          currentUserId={session.id}
          onClose={() => setChatBooking(null)}
        />
      )}

      {/* Payout request modal — collect bank / UPI details before submitting */}
      {payoutModal && (
        <Modal title="Request Payout" onClose={() => setPayoutModal(false)}>
          <p className="text-xs text-gray-500 mb-4">
            Enter your payout details. Admin will transfer your pending earnings within 2 business days.
          </p>

          {/* Payment type toggle */}
          <div className="flex gap-2 mb-4">
            {["upi", "bank"].map(t => (
              <button
                key={t}
                onClick={() => setPayoutForm(f => ({ ...f, payment_type: t }))}
                className={`flex-1 py-2 rounded-xl text-sm font-bold border transition ${payoutForm.payment_type === t ? "bg-orange-500 text-white border-orange-500" : "bg-white text-gray-600 border-gray-200"}`}>
                {t === "upi" ? "UPI" : "Bank Transfer"}
              </button>
            ))}
          </div>

          {payoutForm.payment_type === "upi" ? (
            <div className="mb-3">
              <label className="block text-xs font-semibold text-gray-500 mb-1">UPI ID *</label>
              <input
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                placeholder="yourname@upi"
                value={payoutForm.upi_id}
                onChange={e => setPayoutForm(f => ({ ...f, upi_id: e.target.value }))}
              />
            </div>
          ) : (
            <>
              {[
                { key: "bank_name",      label: "Bank Name *",          placeholder: "e.g. HDFC Bank" },
                { key: "account_holder", label: "Account Holder Name *", placeholder: "Full name as on passbook" },
                { key: "account_number", label: "Account Number *",      placeholder: "10–18 digit account number" },
                { key: "ifsc_code",      label: "IFSC Code *",           placeholder: "e.g. HDFC0001234" },
              ].map(({ key, label, placeholder }) => (
                <div key={key} className="mb-3">
                  <label className="block text-xs font-semibold text-gray-500 mb-1">{label}</label>
                  <input
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    placeholder={placeholder}
                    value={payoutForm[key]}
                    onChange={e => setPayoutForm(f => ({ ...f, [key]: e.target.value }))}
                  />
                </div>
              ))}
            </>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-4 text-xs text-amber-800">
            <Glyph e="⚠️" /> Double-check your details — incorrect information may delay your payout.
          </div>

          <button
            disabled={payoutSaving || (payoutForm.payment_type === "upi" ? !payoutForm.upi_id.trim() : !payoutForm.account_number.trim() || !payoutForm.ifsc_code.trim())}
            onClick={async () => {
              setPayoutSaving(true);
              try {
                const payload = payoutForm.payment_type === "upi"
                  ? { payment_type: "upi", upi_id: payoutForm.upi_id.trim() }
                  : { payment_type: "bank", bank_name: payoutForm.bank_name.trim(), account_holder: payoutForm.account_holder.trim(), account_number: payoutForm.account_number.trim(), ifsc_code: payoutForm.ifsc_code.trim().toUpperCase() };
                await api.requestPayout(payload);
                setPayoutModal(false);
                showToast("Payout request sent! You'll receive payment within 2 business days.");
              } catch (e) { showToast((e.message || "Payout request failed")); }
              finally { setPayoutSaving(false); }
            }}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold py-3.5 rounded-2xl transition">
            {payoutSaving ? "Submitting…" : "Submit Payout Request"}
          </button>
        </Modal>
      )}

      {/* WhatsApp support chat */}
      <WhatsAppFAB role="professional" />
    </div>
  );
};
