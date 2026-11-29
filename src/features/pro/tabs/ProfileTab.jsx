// Author: Sai Kolanupaka
// "profile" tab split out of ProDashboard.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { rIcon } from "../../../shared/proData.js";
import { ProfileRow } from "../proShared.jsx";

export function ProfileTab({ cfg, currencySymbol, grad, idTypes, isIndia, isVerified, onLogout, profile, session, setEditForm, setEditModal, setIdForm, setIdModal, subRole }) {
  return (<div className="max-w-2xl mx-auto">
            <div className={`bg-gradient-to-br ${grad} px-5 pt-8 pb-16`}>
              <div className="md:hidden flex items-center justify-between mb-4">
                <span className="font-bold text-white">My Profile</span>
                <button onClick={onLogout} className="text-white/70 text-xs border border-white/20 px-3 py-1.5 rounded-full">Sign out</button>
              </div>
              <div className="text-center">
                <div className="w-20 h-20 bg-white/20 border-2 border-white/30 rounded-3xl flex items-center justify-center text-5xl text-white mx-auto mb-3"><Glyph e={rIcon(subRole)} /></div>
                <h2 className="text-white text-xl font-extrabold">{profile?.name || session.name}</h2>
                <p className="text-white/70 text-sm mt-1">{subRole} · {profile?.city || "—"}</p>
                <div className="flex justify-center gap-2 mt-3 flex-wrap">
                  {profile?.rating > 0 && <span className="bg-white/20 text-white text-xs font-semibold px-3 py-1 rounded-full"><Glyph e="⭐" /> {profile.rating}</span>}
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${isVerified ? "bg-white/20 text-white" : "bg-white/10 text-white/70"}`}>
                    {isVerified ? "Verified" : "Pending Review"}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 -mt-8 pb-6 space-y-4">

              {/* ── Personal Info ── */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                  <h3 className="font-bold text-gray-800">Personal Info</h3>
                  <button onClick={() => {
                    setEditForm({ name: profile?.name || session.name, email: profile?.email || "", city: profile?.city || "", langs: profile?.langs || "", service_areas: profile?.service_areas || "", bio: profile?.bio || "", experience: profile?.experience || "", certification: profile?.certification || "", license_number: profile?.license_number || "", clinic_name: profile?.clinic_name || "", price_basic: profile?.price_basic || "", price_full: profile?.price_full || "", price_custom: profile?.price_custom || "" });
                    setEditModal(true);
                  }} className="flex items-center gap-1 text-xs font-semibold text-orange-500 border border-orange-200 px-3 py-1.5 rounded-full hover:bg-orange-50 transition">
                    <Glyph e="✏️" /> Edit
                  </button>
                </div>
                <ProfileRow icon="📱" label="Phone"      value={profile?.phone || session.phone}/>
                <ProfileRow icon="📧" label="Email"      value={profile?.email}/>
                <ProfileRow icon="📍" label="City"       value={profile?.city}/>
                <ProfileRow icon="🗣️" label="Languages"  value={profile?.langs}/>
              </div>

              {/* ── Professional Details (role-specific) ── */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="px-5 py-4 border-b border-gray-50">
                  <h3 className="font-bold text-gray-800">{subRole} Details</h3>
                </div>
                <ProfileRow icon="💼" label="Experience"   value={profile?.experience}/>
                {subRole === "Vet" && <>
                  <ProfileRow icon="🏥" label="Clinic"       value={profile?.clinic_name}/>
                  <ProfileRow icon="📋" label="License No."  value={profile?.license_number}/>
                </>}
                {subRole === "Trainer" && <ProfileRow icon="🎖️" label="Certifications" value={profile?.certification}/>}
                <ProfileRow icon="🌍" label="Service Areas" value={profile?.service_areas}/>
                {Array.isArray(profile?.pet_types) && profile.pet_types.length > 0 && (
                  <div className="px-5 py-3 border-b border-gray-50">
                    <div className="text-xs text-gray-400 font-medium mb-2"><Glyph e="🐾" /> Animals I Work With</div>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.pet_types.map(t => (
                        <span key={t} className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-600">{t}</span>
                      ))}
                    </div>
                  </div>
                )}
                {Array.isArray(profile?.services) && profile.services.length > 0 && (
                  <div className="px-5 py-3 border-b border-gray-50 last:border-0">
                    <div className="text-xs text-gray-400 font-medium mb-2">Services Offered</div>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.services.map(s => (
                        <span key={s} className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
                          style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.accent }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {profile?.bio && (
                  <div className="px-5 py-3">
                    <div className="text-xs text-gray-400 font-medium mb-1.5">About</div>
                    <p className="text-sm text-gray-600 leading-relaxed italic">"{profile.bio}"</p>
                  </div>
                )}
              </div>

              {/* ── Pricing ── */}
              {(profile?.price_basic || profile?.price_full || profile?.price_custom) && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-bold text-gray-800 mb-3">Pricing</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { l: cfg.pricing.a, v: profile?.price_basic },
                      { l: cfg.pricing.b, v: profile?.price_full  },
                      { l: cfg.pricing.c, v: profile?.price_custom },
                    ].filter(p => p.v).map(p => (
                      <div key={p.l} className="rounded-xl p-3 text-center" style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                        <div className="text-base font-extrabold" style={{ color: cfg.accent }}>{currencySymbol}{p.v}</div>
                        <div className="text-[10px] text-gray-500 mt-0.5 leading-tight">{p.l}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Government ID ── */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
                  <h3 className="font-bold text-gray-800">Government ID</h3>
                  <button onClick={() => {
                    setIdForm({ idType: idTypes[0]?.value || "", idNumber: "", idPhoto: null });
                    setIdModal(true);
                  }} className="flex items-center gap-1 text-xs font-semibold text-blue-500 border border-blue-200 px-3 py-1.5 rounded-full hover:bg-blue-50 transition">
                    <Glyph e="📷" /> Update ID
                  </button>
                </div>
                <div className="px-5 py-4">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-2xl">{isIndia ? "🇮🇳" : "🇺🇸"}</span>
                    <div>
                      <div className="text-xs font-bold text-gray-600">{isIndia ? "India — Accepted IDs" : "USA — Accepted IDs"}</div>
                      <div className="text-xs text-gray-400">{isIndia ? "Aadhar, PAN, Passport, Driving License" : "Passport, Driver's License, State ID"}</div>
                    </div>
                  </div>
                  <div className={`flex items-center gap-3 p-3 rounded-xl border ${isVerified ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
                    <span className="text-xl"><Glyph e={isVerified ? "✅" : "⏳"} /></span>
                    <div>
                      <div className="text-xs font-bold text-gray-700">{isVerified ? "ID Verified" : "ID Under Review"}</div>
                      <div className="text-xs text-gray-500">{isVerified ? "Your identity has been confirmed by the PETclub team." : "Usually reviewed within 24–48 hours of submission."}</div>
                    </div>
                  </div>
                </div>
              </div>

              <button onClick={onLogout} className="w-full border-2 border-red-100 text-red-400 font-semibold py-3 rounded-2xl text-sm hover:bg-red-50 transition-colors">
                <Glyph e="🚪" /> Sign Out
              </button>
            </div>
          </div>);
}
