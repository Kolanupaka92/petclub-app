// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { api } from "../../../api.js";
import { speciesEmoji } from "../customerData.js";

export function Profile({ bookingsLoaded, goTo, isUSD, loyaltyData, myBookings, numLocale, openPet, pets, redeemLoading, refreshLoyalty, session, setEditAddrMeta, setEditEmailErr, setForm, setModal, setRedeemLoading, setShowLoyaltyExplainer, showToast, totalRecs, userInfo }) {
    const initials = (userInfo.name || "P").split(" ").map(w => w[0]).join("").toUpperCase().slice(0,2);
    return (
    <div className="p-4 animate-fade-in pb-28">
      <h1 className="text-xl font-extrabold text-gray-900 mb-5">My Profile</h1>

      {/* Hero card */}
      <div className="bg-brand-gradient rounded-3xl p-5 mb-4 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-40 h-40 bg-white/10 rounded-full pointer-events-none"/>
        <div className="absolute -left-4 bottom-0 w-28 h-28 bg-black/5 rounded-full pointer-events-none"/>
        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 bg-white/25 rounded-2xl flex items-center justify-center text-2xl font-black text-white shadow-inner border border-white/25 backdrop-blur-sm">
              {initials}
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-black text-white">{userInfo.name || "Pet Parent"}</h2>
              <p className="text-orange-100/80 text-xs mt-0.5">{userInfo.phone || session?.phone || "PETclub Member"}</p>
              <span className="inline-block bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-full mt-1.5 border border-white/20"><Glyph e="🐾" /> Pet Owner</span>
            </div>
          </div>
          <button
            onClick={() => { setForm({ name: userInfo.name || "", email: userInfo.email || "", address: userInfo.address || "", area: userInfo.area || "", city: userInfo.city || "", pincode: userInfo.pincode || "", country: userInfo.country || "India" }); setEditAddrMeta({ lat: null, lng: null, postalCode: "", city: "", state: "" }); setEditEmailErr(""); setModal("editProfile"); }}
            className="w-full bg-white/20 hover:bg-white/30 active:scale-[0.98] text-white font-bold py-2.5 rounded-2xl text-sm transition-all border border-white/20">
            <Glyph e="✏️" /> Edit Profile
          </button>
        </div>
      </div>

      {/* Personal Info */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-card mb-4">
        <div className="px-5 pt-4 pb-2 border-b border-gray-50">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Personal Information</p>
        </div>
        <div className="px-5">
          {[
            ["📱", "Phone", userInfo.phone || session?.phone || "—"],
            ["📧", "Email", userInfo.email || "Not added"],
          ].map(([icon, label, val]) => (
            <div key={label} className="flex items-center gap-3 py-3.5 border-b border-gray-50 last:border-0">
              <span className="text-xl w-8 shrink-0"><Glyph e={icon} /></span>
              <div className="flex-1">
                <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">{label}</p>
                <p className={`text-sm font-semibold ${val === "Not added" ? "text-gray-300 italic" : "text-gray-800"}`}>{val}</p>
              </div>
            </div>
          ))}
          {/* Full Address block */}
          <div className="flex items-start gap-3 py-3.5">
            <span className="text-xl w-8 shrink-0 mt-0.5"><Glyph e="📍" /></span>
            <div className="flex-1">
              <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide mb-0.5">Address</p>
              {(userInfo.address || userInfo.area || userInfo.city || userInfo.pincode) ? (
                <div className="text-sm font-semibold text-gray-800 space-y-0.5">
                  {userInfo.address && <p>{userInfo.address}</p>}
                  {userInfo.area && <p>{userInfo.area}</p>}
                  <p>
                    {[userInfo.city, userInfo.pincode].filter(Boolean).join(" – ")}
                  </p>
                  {userInfo.country && <p className="text-gray-500 text-xs">{userInfo.country}</p>}
                </div>
              ) : (
                <p className="text-sm font-semibold text-gray-300 italic">Not added</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4 mb-4">
        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3">Activity Summary</p>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { v: pets.length,        l: "Pets",     icon: "🐾", bg: "bg-orange-50", tc: "text-orange-500", onClick: () => goTo("pets") },
            { v: totalRecs,          l: "Records",  icon: "📋", bg: "bg-blue-50",   tc: "text-blue-600",   onClick: () => pets[0] ? openPet(pets[0].id) : null },
            { v: bookingsLoaded ? myBookings.length : "—",  l: "Bookings", icon: "📅", bg: "bg-violet-50", tc: "text-violet-600", onClick: () => goTo("bookings") },
          ].map(s => (
            <button key={s.l} onClick={s.onClick}
              className={`${s.bg} rounded-2xl p-3 text-center active:scale-95 transition-all`}>
              <div className="text-base mb-0.5"><Glyph e={s.icon} /></div>
              <div className={`text-xl font-black ${s.tc}`}>{s.v}</div>
              <div className="text-[10px] text-gray-400 font-semibold mt-0.5">{s.l}</div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Loyalty Credits Dashboard ── */}
      {(() => {
        const ld      = loyaltyData;
        const bal     = ld?.balance        ?? 0;
        const pending = ld?.pending_points ?? 0;   // Fix 5: credits locked in unconfirmed payments
        const threshold = ld?.threshold   ?? 1000;
        const pct     = ld ? Math.min(100, Math.round((bal / threshold) * 100)) : 0;
        const needed  = Math.max(0, threshold - bal);
        const canRedeem = bal >= threshold;

        const handleRedeem = async () => {
          setRedeemLoading(true);
          try {
            const r = await api.redeemCredits();
            showToast(`Coupon ready: ${r.couponCode} — Free ${r.serviceName}!`, "success");
            refreshLoyalty();
          } catch (e) { showToast(e.message || "Redemption failed", "error"); }
          setRedeemLoading(false);
        };

        return (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-5 mb-4">
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg"><Glyph e="🎁" /></span>
                <p className="text-xs font-bold text-gray-800 uppercase tracking-wide">PETclub Credits</p>
                <button
                  onClick={() => setShowLoyaltyExplainer(true)}
                  className="text-gray-400 hover:text-orange-500 transition-colors"
                  title="How it Works">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>
                  </svg>
                </button>
              </div>
              {ld?.referral_code && (
                <span className="text-[10px] bg-orange-50 text-orange-600 font-bold px-2 py-0.5 rounded-full border border-orange-100">
                  {ld.referral_code}
                </span>
              )}
            </div>

            {/* Progress */}
            <div className="mb-3">
              <div className="flex justify-between items-end mb-1.5">
                <span className="text-2xl font-black text-gray-900">{bal.toLocaleString(numLocale)}</span>
                <span className="text-xs text-gray-400 font-semibold">{threshold.toLocaleString(numLocale)} Credits</span>
              </div>
              <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${canRedeem ? "bg-emerald-400" : "bg-gradient-to-r from-orange-400 to-amber-400"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                {canRedeem
                  ? "You've unlocked a free Essential Bath!"
                  : `Earn ${needed.toLocaleString(numLocale)} more credits for a free Essential Bath!`}
              </p>
              {/* Fix 5: pending credits notice */}
              {pending > 0 && (
                <div className="flex items-center gap-1.5 mt-2 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  <span className="text-amber-500 text-xs"><Glyph e="⏳" /></span>
                  <p className="text-[10px] text-amber-700 font-semibold">
                    <span className="font-bold">+{pending} credits pending</span> — will be added once payment is verified.
                  </p>
                </div>
              )}
            </div>

            {/* Redeem button */}
            <button
              disabled={!canRedeem || redeemLoading}
              onClick={handleRedeem}
              className={`w-full font-bold py-2.5 rounded-xl text-sm transition-all mb-4 ${canRedeem ? "bg-emerald-500 text-white hover:bg-emerald-600 active:scale-[0.98] shadow-sm" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}>
              {redeemLoading ? "Processing…" : canRedeem ? "Redeem 1,000 Credits — Free Essential Bath" : `Redeem (${bal}/${threshold} Credits)`}
            </button>

            {/* Active coupons */}
            {ld?.coupons?.filter(c => !c.is_used).length > 0 && (
              <div className="mb-4 space-y-2">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Active Coupons</p>
                {ld.coupons.filter(c => !c.is_used).map(c => (
                  <div key={c.code} className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                    <div>
                      <p className="text-xs font-bold text-emerald-700 font-mono tracking-widest">{c.code}</p>
                      <p className="text-[10px] text-emerald-600">Free {c.service_name} · Expires {new Date(c.expires_at).toLocaleDateString(numLocale)}</p>
                    </div>
                    <span className="text-emerald-500 text-base"><Glyph e="🎟️" /></span>
                  </div>
                ))}
              </div>
            )}

            {/* Earn rules */}
            <div className="border-t border-gray-50 pt-3">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-2">How to Earn</p>
              <div className="space-y-1.5">
                {(ld?.earn_rules || [
                  { icon:"📅", event:"Book & pay via app",    points: isUSD ? "1 per $1" : "1 per ₹10" },
                  { icon:"💳", event: isUSD ? "Pay in-app" : "Pay in-app (Razorpay)", points:"+50 bonus" },
                  { icon:"⭐", event:"Write a review",         points:"+50"       },
                  { icon:"👥", event:"Refer a friend",          points:"+200"      },
                ]).map(r => (
                  <div key={r.event} className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 flex items-center gap-1.5"><span><Glyph e={r.icon} /></span>{r.event}</span>
                    <span className="font-bold text-orange-500">{r.points}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent transactions */}
            {ld?.transactions?.length > 0 && (
              <div className="border-t border-gray-50 pt-3 mt-3">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-2">Recent Activity</p>
                <div className="space-y-1.5">
                  {ld.transactions.slice(0, 5).map(t => (
                    <div key={t.id} className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 truncate max-w-[70%]">{t.description || t.type}</span>
                      <span className={`font-bold ${t.points > 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {t.points > 0 ? "+" : ""}{t.points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* My Pets quick list */}
      {pets.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-5 mb-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">My Pets</p>
            <button onClick={() => goTo("pets")} className="text-xs text-orange-500 font-bold">View all →</button>
          </div>
          <div className="space-y-2">
            {pets.slice(0,3).map(p => (
              <button key={p.id} onClick={() => openPet(p.id)}
                className="w-full flex items-center gap-3 text-left hover:bg-gray-50 rounded-xl p-2 transition-colors">
                <span className="text-2xl"><Glyph e={speciesEmoji(p.species)} /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-800">{p.name}</p>
                  <p className="text-xs text-gray-400">{p.breed}{p.gender ? ` · ${p.gender}` : ""}{p.age ? ` · ${p.age}` : ""}</p>
                </div>
                <span className="text-orange-400 text-sm">→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button onClick={() => setModal("logout")} className="w-full border border-red-200 text-red-500 font-bold py-3.5 rounded-2xl text-sm hover:bg-red-50 active:scale-[0.98] transition-all">
        <Glyph e="🚪" /> Sign Out
      </button>
      <div className="flex items-center justify-center gap-4 mt-3 pb-1">
        <a href="/terms.html" target="_blank" rel="noopener noreferrer"
          className="text-[11px] text-gray-400 font-semibold hover:text-orange-500 transition-colors">
          Terms of Service
        </a>
        <span className="text-gray-200 text-xs">·</span>
        <a href="https://mypetclub.app/privacy.html" target="_blank" rel="noopener noreferrer" className="text-[11px] text-gray-300 font-semibold hover:text-white transition">Privacy Policy</a>
      </div>
      <p className="text-center text-[10px] text-gray-300 font-semibold mt-1.5 pb-4">PETclub · Made with <Glyph e="🐾" /> for pets</p>
    </div>
    );
  }
