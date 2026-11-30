// Author: Sai Kolanupaka
import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { subscribeToBookings, supabaseAnon } from "./utils/realtimeBookings.js";
import { api } from "./api.js";
import { useServiceCatalog, useLoyalty, useMe } from "./hooks/queries.js";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "./queryClient.js";
import { loadPets, savePets } from "./utils/storage.js";
import { fmtDate } from "./data/mockData.js";
import { getEmailSuggestion } from "./Login.jsx";
import { AddressPicker } from "./components/AddressPicker.jsx";
import EmailVerify from "./components/EmailVerify.jsx";
import WhatsAppFAB from "./components/WhatsAppFAB.jsx";
import ChatModal from "./components/ChatModal.jsx";
import {
  PLATFORM_DISCOUNT,
  PLATFORM_DISCOUNT_USD,
  GROOMING_PACKAGES,
  PET_SIZES,
  GROOMING_ADDONS,
  TRAINING_PACKAGES,
  WALKING_PACKAGES,
  BOARDING_PACKAGES,
  VET_PACKAGES,
  VET_QUOTED_ON_SITE,
} from "./pricingFallback.js";
import { today, daysUntil, isDueSoon, addDays, HEALTH_RECORD_TYPES, TAB_META, VACCINE_SCHEDULE, SERVICES } from "./features/customer/customerData.js";
import { Modal, Fld, Inp, Sel, Txta, Toast } from "./features/customer/ui.jsx";
import PlansView from "./features/customer/PlansView.jsx";
import { openRazorpayCheckout } from "./firebase.js";
import { Glyph } from "./components/Icon.jsx";
import { Header } from "./features/customer/screens/Header.jsx";
import { BottomNav } from "./features/customer/screens/BottomNav.jsx";
import { BookingsView } from "./features/customer/screens/BookingsView.jsx";
import { Home } from "./features/customer/screens/Home.jsx";
import { MyPets } from "./features/customer/screens/MyPets.jsx";
import { PetDetail } from "./features/customer/screens/PetDetail.jsx";
import { Profile } from "./features/customer/screens/Profile.jsx";

// Lazy-load heavy map component (Mapbox GL is ~500 KB)
const TrackingMap = lazy(() => import("./components/TrackingMap.jsx"));
// Lazy-load Stripe checkout (@stripe/stripe-js only loads when a USD user taps Pay)
const StripePayModal = lazy(() => import("./features/customer/StripePayModal.jsx"));

const INITIAL_PETS = [];

/* ══════════ MAIN APP ══════════ */
// /users/me embeds customer_profiles as a single OBJECT (one-to-one relation),
// not an array — code that indexed it as `customer_profiles[0]` silently read
// undefined, which is why the saved address never rendered on the profile.
// Accept both shapes so this stays correct if the embed ever returns a list.
const pickProfile = (cp) => (Array.isArray(cp) ? cp[0] : cp) || {};;

export default function PetclubApp({ session, onLogout }) {
  // Derive currency symbol and number locale from the user's phone country prefix
  const { currencySymbol, numLocale } = (() => {
    const phone = session?.phone || "";
    if (phone.startsWith("+91"))  return { currencySymbol: "₹",   numLocale: "en-IN" };
    if (phone.startsWith("+1"))   return { currencySymbol: "$",   numLocale: "en-US" };
    if (phone.startsWith("+44"))  return { currencySymbol: "£",   numLocale: "en-GB" };
    if (phone.startsWith("+61"))  return { currencySymbol: "A$",  numLocale: "en-AU" };
    if (phone.startsWith("+971")) return { currencySymbol: "AED", numLocale: "ar-AE" };
    if (phone.startsWith("+65"))  return { currencySymbol: "S$",  numLocale: "en-SG" };
    if (phone.startsWith("+60"))  return { currencySymbol: "RM",  numLocale: "ms-MY" };
    return { currencySymbol: "₹", numLocale: "en-IN" };
  })();
  // true only for USD — used to select regional price fields
  const isUSD = currencySymbol === "$";

  const [pets, setPets] = useState(() => loadPets(INITIAL_PETS));
  const [apiMode, setApiMode] = useState(false);
  // React Query: profile is derived from the /users/me cache rather than held
  // in local state. Until the fetch lands (or if it fails / returns no name)
  // we fall back to the session values, exactly as the old useState seed did.
  const { data: meResp } = useMe();
  const meUser = meResp?.user?.name ? meResp.user : null;
  const userInfo = useMemo(() => {
    if (!meUser) return { name: session?.name, phone: session?.phone };
    const cp = pickProfile(meUser.customer_profiles);
    return {
      name: meUser.name,
      phone: meUser.phone,
      email: meUser.email,
      address: cp.address || "",
      area: cp.area || "",
      city: cp.city || "",
      pincode: cp.pincode || "",
      country: cp.country || "India",
    };
  }, [meUser, session?.name, session?.phone]);
  const [view, setView] = useState("home");
  const [activePetId, setActivePetId] = useState(null);
  const [activeTab, setActiveTab] = useState("grooming");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [loadingPets, setLoadingPets] = useState(true);
  const [myBookings, setMyBookings] = useState([]);
  // false until the first bookings fetch settles, so screens show skeletons
  // instead of "No bookings yet" while the request is in flight
  const [bookingsLoaded, setBookingsLoaded] = useState(false);
  // React Query: same shape as before — `loyaltyData` is the raw response when
  // the call succeeded, else null (the API returns 403 for non-customers, and
  // every read site already guards with `loyaltyData?.` / `loyaltyData &&`).
  const queryClient = useQueryClient();
  const { data: loyaltyResp } = useLoyalty();
  const loyaltyData = loyaltyResp?.success ? loyaltyResp : null;
  const refreshLoyalty = () => queryClient.invalidateQueries({ queryKey: qk.loyalty });
  const [loyaltyLoading, setLoyaltyLoading] = useState(false);
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [showLoyaltyExplainer, setShowLoyaltyExplainer] = useState(false); // "How it Works" modal
  const [bookingStep, setBookingStep] = useState(1); // 1=service 2=details 3=confirm
  const [bookingForm, setBookingForm] = useState({ service_type:"", service_name:"", pet_size:"", addons:[], pet_id:"", date:"", time:"10:00", address:"", city:"", notes:"", amount:"", coupon_code:"" });
  const [termsAccepted, setTermsAccepted] = useState(false); // Clickwrap — must be true before Confirm
  const [bookingAddrMeta, setBookingAddrMeta] = useState({ lat: null, lng: null });
  const [bookingAddrErr,  setBookingAddrErr]  = useState("");
  const [editAddrMeta,   setEditAddrMeta]   = useState({ lat: null, lng: null, postalCode: "", city: "", state: "" });
  const [editEmailErr,   setEditEmailErr]   = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [ratingModal, setRatingModal] = useState(null); // { bookingId, serviceName }
  const [ratingVal, setRatingVal] = useState(0);
  const [ratingReview, setRatingReview] = useState("");
  const [ratingLoading, setRatingLoading] = useState(false);
  const [ratedBookings, setRatedBookings] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("petclub_rated") || "[]")); } catch { return new Set(); }
  });
  const [chatBooking,   setChatBooking]   = useState(null);  // booking open in chat
  const [cancelModal,   setCancelModal]   = useState(null);  // { booking, preview: null | {...} }
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelReason,  setCancelReason]  = useState("");
  // O-3 fix: live service catalog fetched from backend — overrides fallback constants above.
  // Shape: { platform_discount, grooming: { packages, addons, pet_sizes }, training: { packages } }
  // React Query: caches for 5 min (staleTime set in the hook), retries transient
  // failures automatically — same fallback behavior as before (catalog stays
  // undefined on failure, downstream `?? MODULE_CONSTANT` fallbacks unchanged).
  const { data: catalog } = useServiceCatalog();
  const [trackingBooking, setTrackingBooking] = useState(null); // booking object → open TrackingMap
  const [loadedPetRecs, setLoadedPetRecs] = useState(new Set()); // tracks which pet IDs have had API records fetched

  // Digital pet passport — scan-a-document flow (US accounts only).
  // step: 'pick' → 'uploading' → 'extracting' → 'review' → 'saving'
  const [healthScan, setHealthScan] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [rescheduleModal, setRescheduleModal] = useState(null); // { booking }
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("10:00");
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [payBooking, setPayBooking] = useState(null);   // booking open in Stripe checkout (USD)
  const [payLoading, setPayLoading] = useState(null);   // booking id with Razorpay checkout in flight

  const sf = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const bsf = k => e => setBookingForm(f => ({ ...f, [k]: typeof e === "string" ? e : e.target.value }));
  const pet = pets.find(p => p.id === activePetId);

  // Load from API
  useEffect(() => {
    // Profile fetch now handled by useMe() (React Query) above.
    api.getPets().then(r => {
      if (r.pets?.length) {
        setPets(r.pets.map(p => ({ id: p.id, name: p.name, species: p.species || "dog", breed: p.breed || "Mixed", age: p.age || "", dob: p.dob || "", weight: p.weight || "", gender: p.gender || "", color: p.color || "", chip: p.chip || "", records: { grooming:[], training:[], food:[], vet:[] } })));
      }
      // Always enable API mode once the server responds — even for users with no pets yet.
      // Without this, new users' pet add/edit operations stay localStorage-only and never
      // reach the database.
      setApiMode(true);
    }).catch(() => {}).finally(() => setLoadingPets(false));
    api.getBookings().then(r => setMyBookings(r.bookings || [])).catch(() => {}).finally(() => setBookingsLoaded(true));
    // Loyalty fetch now handled by useLoyalty() (React Query) above; the
    // is_new_member welcome modal is triggered by its own effect below.
    // Service catalog fetch now handled by useServiceCatalog() (React Query) above.
    // W-6 fix: sync rated booking IDs from server and merge with localStorage.
    // Prevents the rating dialog from reappearing after localStorage is cleared
    // (private mode, browser reset, new device). The DB unique constraint is the
    // authoritative gate — this just keeps the UI consistent.
    api.getMyRatings().then(r => {
      if (r.success && r.ratedIds?.length) {
        setRatedBookings(prev => new Set([...prev, ...r.ratedIds]));
      }
    }).catch(() => {});
    // Notification inbox
    api.getNotifications().then(r => {
      if (r.success) { setNotifications(r.notifications || []); setUnreadCount(r.unread || 0); }
    }).catch(() => {});
  }, []);

  // Welcome/explainer modal for brand-new loyalty members. Fires at most once
  // per session — useLoyalty() refetches in the background (window focus, after
  // a rating or redemption), and without this guard a stale is_new_member flag
  // would re-open the modal on top of whatever the user is doing.
  const loyaltyWelcomeShown = useRef(false);
  useEffect(() => {
    if (loyaltyWelcomeShown.current) return;
    if (loyaltyData?.is_new_member) {
      loyaltyWelcomeShown.current = true;
      setShowLoyaltyExplainer(true);
    }
  }, [loyaltyData]);

  // Smart polling: 5s when searching/offered, 15s otherwise. Paused when tab is hidden.
  useEffect(() => {
    const hasActive = myBookings.some(b => b.assignment_status === "searching" || b.assignment_status === "offered");
    const delay = hasActive ? 5000 : 15000;
    let tid = null;
    const poll = () => {
      if (document.visibilityState === "hidden") return;
      api.getBookings().then(r => setMyBookings(r.bookings || [])).catch(() => {});
    };
    tid = setInterval(poll, delay);
    document.addEventListener("visibilitychange", poll);
    return () => { clearInterval(tid); document.removeEventListener("visibilitychange", poll); };
  }, [myBookings]);

  // Supabase Realtime: instant booking updates (replaces the need to wait for next poll)
  useEffect(() => {
    if (!session?.id) return;
    const unsub = subscribeToBookings(session.id, () => {
      api.getBookings().then(r => setMyBookings(r.bookings || [])).catch(() => {});
    });
    return unsub;
  }, [session?.id]);

  useEffect(() => { if (!apiMode) savePets(pets); }, [pets, apiMode]);
  useEffect(() => { localStorage.setItem("petclub_rated", JSON.stringify([...ratedBookings])); }, [ratedBookings]);

  // When a booking flips to completed, invalidate that pet's record cache so
  // the auto-created service record appears next time the pet profile is opened.
  useEffect(() => {
    const justCompleted = myBookings.filter(
      b => (b.status === "completed" || b.assignment_status === "completed") && b.pet_id
    );
    if (justCompleted.length === 0) return;
    const petIdsToInvalidate = new Set(justCompleted.map(b => b.pet_id));
    setLoadedPetRecs(prev => {
      const next = new Set(prev);
      petIdsToInvalidate.forEach(id => next.delete(id));
      return next;
    });
  }, [myBookings]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lazy-load pet records from API when a pet detail view is opened
  useEffect(() => {
    if (!activePetId || !apiMode || loadedPetRecs.has(activePetId)) return;
    const types = ["grooming", "training", "food", "vet"];
    Promise.allSettled(types.map(t => api.getRecords(activePetId, t)))
      .then(results => {
        const recs = {};
        types.forEach((t, i) => {
          recs[t] = results[i].status === "fulfilled" ? (results[i].value?.records || []) : [];
        });
        setPets(prev => prev.map(p => p.id === activePetId ? { ...p, records: recs } : p));
        setLoadedPetRecs(prev => new Set([...prev, activePetId]));
      });
  }, [activePetId, apiMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = v => { setView(v); if (v !== "petDetail") setActivePetId(null); };
  const openPet = id => { setActivePetId(id); setActiveTab("grooming"); setView("petDetail"); };
  const showToast = (msg, type="success") => setToast({ msg, type });

  const addPet = async () => {
    if (!form.name?.trim()) return;
    const data = {
      name: form.name.trim(),
      species: form.species || "dog",
      breed: form.breed || "Mixed",
      age: form.age || "",
      dob: form.dob || "",
      weight: form.weight || "",
      gender: form.gender || "",
      color: form.color || "",
      chip: form.chip || "",
      insurance: form.insurance || "",
      health_notes: form.health_notes || "",
    };
    try {
      let newPet;
      if (apiMode) {
        const r = await api.addPet(data);
        newPet = { ...r.pet, records: { grooming:[], training:[], food:[], vet:[] } };
      } else {
        newPet = { id: `p${Date.now()}`, ...data, records: { grooming:[], training:[], food:[], vet:[] } };
      }
      setPets(prev => [...prev, newPet]);
      setModal(null); setForm({});
      showToast(`${data.name} added!`);
    } catch { showToast("Failed to save pet", "error"); }
  };

  const updatePet = async () => {
    if (!form.name?.trim() || !activePetId) return;
    const data = {
      name: form.name.trim(),
      species: form.species || "dog",
      breed: form.breed || "",
      age: form.age || "",
      dob: form.dob || "",
      weight: form.weight || "",
      gender: form.gender || "",
      color: form.color || "",
      chip: form.chip || "",
      insurance: form.insurance || "",
      health_notes: form.health_notes || "",
    };
    try {
      if (apiMode) { await api.updatePet(activePetId, data); }
      setPets(prev => prev.map(p => p.id === activePetId ? { ...p, ...data } : p));
      setModal(null); setForm({});
      showToast("Pet profile updated!");
    } catch (e) { showToast(e.message || "Failed to update pet", "error"); }
  };

  const updateProfile = async () => {
    if (!form.name?.trim()) return showToast("Name is required", "error");

    // Email validation
    if (form.email) {
      const em = form.email.trim().toLowerCase();
      const sugg = getEmailSuggestion(em);
      if (sugg) {
        setEditEmailErr(`"${em.split('@')[1]}" doesn't look right. Did you mean ${sugg}?`);
        return;
      }
      // Block obviously fake TLDs
      const fakeTlds = ['.con','.cmo','.cim','.ocm','.cm','.co.'];
      if (fakeTlds.some(t => em.endsWith(t))) {
        setEditEmailErr(`"${em}" is not a valid email address. Please check the domain.`);
        return;
      }
    }

    // If address was changed, try to get GPS from dropdown — but don't block save if not selected
    // (user may be on poor connection or just correcting a typo)

    try {
      const city = editAddrMeta.city || form.city || "";
      const pincode = editAddrMeta.postalCode || form.pincode || "";
      const saved = await api.updateMe({
        name: form.name.trim(),
        email: form.email?.trim() || undefined,
        address: form.address || "",
        area: form.area || "",
        city,
        pincode,
        country: form.country || "India",
        addressLat: editAddrMeta.lat || null,
        addressLng: editAddrMeta.lng || null,
        addressPostalCode: editAddrMeta.postalCode || null,
        addressCity: editAddrMeta.city || null,
        addressState: editAddrMeta.state || null,
      });
      // Write straight into the /users/me cache, preserving the server's
      // nested shape (user.customer_profiles[0]) so a later background
      // refetch merges cleanly instead of reverting the display.
      queryClient.setQueryData(qk.me, (old) => {
        if (!old?.user) return old;
        const prev = old.user.customer_profiles;
        const merged = {
          ...pickProfile(prev),
          address: form.address || "",
          area: form.area || "",
          city,
          pincode,
          country: form.country || "India",
        };
        return {
          ...old,
          user: {
            ...old.user,
            name: form.name.trim(),
            // email stays as is until the new address is confirmed with a code
            // Write back in the same shape the server sent, so a later
            // background refetch doesn't change how this is read.
            customer_profiles: Array.isArray(prev) ? [merged, ...prev.slice(1)] : merged,
          },
        };
      });
      const newEmail = form.email?.trim().toLowerCase();
      setModal(saved?.email_verification_required ? "verifyEmail" : null);
      setForm(saved?.email_verification_required ? { verifyEmail: newEmail } : {});
      setEditAddrMeta({ lat: null, lng: null, postalCode: "", city: "", state: "" });
      setEditEmailErr("");
      showToast(saved?.email_verification_required ? "Saved. Confirm your new email to finish." : "Profile updated!");
    } catch (e) { showToast(e.message || "Failed to update", "error"); }
  };

  const submitRating = async () => {
    if (!ratingVal || !ratingModal) return;
    setRatingLoading(true);
    try {
      await api.rateBooking(ratingModal.bookingId, ratingVal, ratingReview);
      setRatedBookings(prev => new Set([...prev, ratingModal.bookingId]));
      setRatingModal(null); setRatingVal(0); setRatingReview("");
      showToast("Thanks! +50 PETclub Credits earned!");
      // Refresh loyalty balance in background
      refreshLoyalty();
    } catch (e) { showToast(e.message || "Failed to submit rating", "error"); }
    setRatingLoading(false);
  };

  const addRecord = async () => {
    if (!activePetId) return;
    const date = form.date || today();
    const base = { id: `r${Date.now()}`, date };
    let rec;
    if (activeTab === "grooming")      rec = { ...base, service: form.service || "Grooming", by: form.by || "", cost: form.cost || "", notes: form.notes || "", rating: form.rating ? Number(form.rating) : 0 };
    else if (activeTab === "training") rec = { ...base, session: form.service || "Training", by: form.by || "", notes: form.notes || "", rating: form.rating ? Number(form.rating) : 0 };
    else if (activeTab === "food")     rec = { ...base, product: form.service || "Food", brand: form.by || "", qty: form.qty || "", cost: form.cost || "", notes: form.notes || "" };
    else {
      // When service=Vaccination and a specific vaccine was picked, use the vaccine name as the record detail
      const vetDetail = (form.service === "Vaccination" && form.vaccineType)
        ? form.vaccineType
        : form.service || "Vet Visit";
      rec = { ...base, detail: vetDetail, vet: form.by || "", clinic: form.clinic || "", vtype: form.service || "General Check-up", nextDue: form.nextDue || undefined, cost: form.cost || "", notes: form.notes || "" };
    }
    try {
      if (apiMode) {
        const ap = { date, service: rec.service, session: rec.session, product: rec.product, detail: rec.detail, by: rec.by, brand: rec.brand, qty: rec.qty, vet: rec.vet, clinic: rec.clinic, vtype: rec.vtype, cost: rec.cost, notes: rec.notes, rating: rec.rating, next_due: rec.nextDue };
        await api.addRecord(activePetId, activeTab, ap);
      }
      setPets(prev => prev.map(p => p.id === activePetId ? { ...p, records: { ...p.records, [activeTab]: [rec, ...p.records[activeTab]] } } : p));
      setModal(null); setForm({});
      showToast("Record saved!");
    } catch (e) { showToast(e.message || "Failed to save record", "error"); }
  };

  // ── Digital pet passport: scan a paper vaccination card / vet report ──
  // US accounts only — the button that opens this is itself gated by isUSD,
  // and the backend independently re-checks the owner's phone region, so
  // this never reaches a non-US account even if the UI gate is bypassed.
  const openHealthScan = (petId) => setHealthScan({ step: "pick", petId });
  const closeHealthScan = () => setHealthScan(null);

  const handleHealthScanFile = async (file) => {
    if (!file || !healthScan) return;
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    setHealthScan(s => ({ ...s, step: "uploading" }));
    try {
      const presign = await api.presignHealthDocument(healthScan.petId, "vaccination_card", ext);
      if (!presign.success) throw new Error(presign.error || "Could not start upload");

      if (!supabaseAnon) throw new Error("Upload is unavailable right now — please try again shortly.");
      const { error: upErr } = await supabaseAnon.storage
        .from("pet-health-docs")
        .uploadToSignedUrl(presign.path, presign.token, file);
      if (upErr) throw new Error(upErr.message || "Upload failed");

      setHealthScan(s => ({ ...s, step: "extracting", documentId: presign.documentId }));
      const extracted = await api.extractHealthDocument(healthScan.petId, presign.documentId);
      if (!extracted.success) throw new Error(extracted.error || "Could not read the document");

      const records = (extracted.document.extracted?.records || []).map(r => ({ ...r }));
      setHealthScan(s => ({
        ...s,
        step: "review",
        warning: extracted.document.extracted?.warning || null,
        records,
      }));
    } catch (e) {
      setHealthScan(s => ({ ...s, step: "error", error: e.message || "Something went wrong" }));
    }
  };

  const updateHealthScanRecord = (idx, field, value) =>
    setHealthScan(s => ({ ...s, records: s.records.map((r, i) => i === idx ? { ...r, [field]: value } : r) }));

  const removeHealthScanRecord = (idx) =>
    setHealthScan(s => ({ ...s, records: s.records.filter((_, i) => i !== idx) }));

  const confirmHealthScan = async () => {
    if (!healthScan) return;
    setHealthScan(s => ({ ...s, step: "saving" }));
    try {
      const res = await api.confirmHealthDocument(healthScan.petId, healthScan.documentId, healthScan.records);
      if (!res.success) throw new Error(res.error || "Could not save records");
      // Force the pet-detail view to refetch vet records so the new entries appear.
      setLoadedPetRecs(prev => { const next = new Set(prev); next.delete(healthScan.petId); return next; });
      showToast(`Saved ${res.records.length} health record${res.records.length === 1 ? "" : "s"}!`);
      setHealthScan(null);
    } catch (e) {
      setHealthScan(s => ({ ...s, step: "review", error: e.message || "Could not save records" }));
    }
  };

  // O-3 fix: resolved pricing uses live catalog when available; falls back to
  // module-level constants while the catalog is loading or if fetch failed.
  // USD users get USD price fields; all others get the default INR prices.
  const activePlatformDiscount = isUSD
    ? PLATFORM_DISCOUNT_USD
    : (catalog?.platform_discount ?? PLATFORM_DISCOUNT);
  const activeGroomingPackages = catalog?.grooming?.packages ?? GROOMING_PACKAGES;
  const activeGroomingAddons   = catalog?.grooming?.addons   ?? GROOMING_ADDONS;
  const activeTrainingPackages = catalog?.training?.packages ?? TRAINING_PACKAGES;
  const activeWalkingPackages  = catalog?.walking?.packages  ?? WALKING_PACKAGES;
  const activeBoardingPackages = catalog?.boarding?.packages ?? BOARDING_PACKAGES;
  const activeVetPackages      = catalog?.vet?.packages      ?? VET_PACKAGES;

  // Helper: pick the right per-package price based on region
  const pkgPrice     = (pkg) => isUSD ? (pkg.price_usd   ?? pkg.price)   : pkg.price;
  const pkgPriceSize = (pkg, size) => isUSD
    ? ((pkg.prices_usd?.[size]) ?? pkg.prices?.[size] ?? 0)
    : (pkg.prices?.[size] ?? 0);
  const addonPrice   = (addon) => isUSD ? (addon.price_usd ?? addon.price) : addon.price;

  // Calculate final booking amount shown to customer (platform discount applied)
  const calcAmount = (form) => {
    if (form.service_type === "Groomer") {
      const pkg = activeGroomingPackages.find(p => p.name === form.service_name);
      if (!pkg || !form.pet_size) return null;
      const base     = pkgPriceSize(pkg, form.pet_size);
      const addonSum = (form.addons || []).reduce((s, id) => {
        const a = activeGroomingAddons.find(a => a.id === id);
        return s + (a ? addonPrice(a) : 0);
      }, 0);
      return { base, addonSum, discount: activePlatformDiscount, total: Math.max(0, base + addonSum - activePlatformDiscount) };
    }
    if (form.service_type === "Trainer") {
      const pkg = activeTrainingPackages.find(p => p.name === form.service_name);
      if (!pkg) return null;
      const base = pkgPrice(pkg);
      return { base, addonSum: 0, discount: activePlatformDiscount, total: Math.max(0, base - activePlatformDiscount) };
    }
    if (form.service_type === "Walker") {
      const pkg = activeWalkingPackages.find(p => p.name === form.service_name);
      if (!pkg) return null;
      const base = pkgPrice(pkg);
      return { base, addonSum: 0, discount: activePlatformDiscount, total: Math.max(0, base - activePlatformDiscount) };
    }
    if (form.service_type === "Boarding") {
      const pkg = activeBoardingPackages.find(p => p.name === form.service_name);
      if (!pkg) return null;
      const base = pkgPrice(pkg);
      return { base, addonSum: 0, discount: activePlatformDiscount, total: Math.max(0, base - activePlatformDiscount) };
    }
    if (form.service_type === "Vet") {
      if (VET_QUOTED_ON_SITE.has(form.service_name)) return null;
      const pkg = activeVetPackages.find(p => p.name === form.service_name);
      if (!pkg) return null;
      const base = pkgPrice(pkg);
      return { base, addonSum: 0, discount: activePlatformDiscount, total: Math.max(0, base - activePlatformDiscount) };
    }
    return null;
  };

  const createBooking = async () => {
    if (!bookingForm.service_type) return showToast("Select a service type", "error");
    if (!bookingForm.service_name) return showToast("Select a service", "error");
    if (!bookingForm.date)         return showToast("Pick a date", "error");
    if (!termsAccepted)            return showToast("Please accept the Terms of Service to continue.", "error");
    setBookingLoading(true);
    try {
      const scheduled_at = bookingForm.date && bookingForm.time
        ? new Date(`${bookingForm.date}T${bookingForm.time}:00`).toISOString() : null;
      const pricing = calcAmount(bookingForm);
      const res = await api.createBooking({
        service_type: bookingForm.service_type,
        service_name: bookingForm.service_name,
        pet_id: bookingForm.pet_id || null,
        pet_size: bookingForm.pet_size || null,
        addons: bookingForm.addons?.length ? bookingForm.addons : [],
        scheduled_at,
        city: bookingForm.city || userInfo.city || "",
        address: bookingForm.address || "",
        notes: bookingForm.notes || "",
        amount: pricing ? pricing.total : (bookingForm.amount ? parseFloat(bookingForm.amount) : null),
        lat: bookingAddrMeta.lat,
        lng: bookingAddrMeta.lng,
        coupon_code: bookingForm.coupon_code || null,
        // Clickwrap consent — server validates this; client sends proof of checkbox tick
        terms_accepted: true,
        terms_version:  'v1',
      });
      setMyBookings(prev => [res.booking, ...prev]);
      setModal(null);
      setBookingStep(1);
      setTermsAccepted(false);
      setBookingAddrMeta({ lat: null, lng: null });
      setBookingAddrErr("");
      setBookingForm({ service_type:"", service_name:"", pet_size:"", addons:[], pet_id:"", date:"", time:"10:00", address:"", city:"", notes:"", amount:"", coupon_code:"" });
      setView("bookings");
      showToast("Booking placed! Finding your professional…");
    } catch (e) { showToast(e.message || "Failed to book", "error"); }
    setBookingLoading(false);
  };

  const firstName = (userInfo.name || session?.name || "there").split(" ")[0];
  const totalRecs = pets.reduce((s,p) => s + p.records.grooming.length + p.records.training.length + p.records.food.length + p.records.vet.length, 0);
  const allUpcoming = pets.flatMap(p => p.records.vet.filter(v => v.nextDue && isDueSoon(v.nextDue, 60)).map(v => ({ ...v, petName: p.name, petId: p.id })));
  const filteredPets = pets.filter(p => !search.trim() || p.name.toLowerCase().includes(search.toLowerCase()) || p.breed.toLowerCase().includes(search.toLowerCase()));
  // Show badge on bookings tab when any booking is still being matched
  const activeMatchingCount = myBookings.filter(b => b.assignment_status === "searching" || b.assignment_status === "offered").length;

  /* ── NAV ── */
  const NAV = [
    { id:"home",     icon:"🏠", label:"Home" },
    { id:"bookings", icon:"📅", label:"Bookings", badge: activeMatchingCount || null },
    { id:"plans",    icon:"💎", label:"Plans" },
    { id:"pets",     icon:"🐾", label:"My Pets" },
    { id:"profile",  icon:"👤", label:"Profile" },
  ];

  /* ── PAY NOW — Stripe (USD) or Razorpay (INR) based on booking currency ── */
  const markBookingPaid = (bookingId) =>
    setMyBookings(prev => prev.map(b => b.id === bookingId ? { ...b, payment_status: "paid" } : b));

  const handlePayNow = async (b) => {
    if ((b.currency || "INR") === "USD") {
      setPayBooking(b);      // → StripePayModal
      return;
    }
    setPayLoading(b.id);
    await openRazorpayCheckout({
      amount: parseFloat(b.total_amount || b.amount),
      bookingId: b.id,
      userName: userInfo.name,
      userPhone: userInfo.phone,
      userEmail: userInfo.email,
      description: b.service_name || b.service_type,
      onSuccess: (result) => {
        setPayLoading(null);
        if (result?.offline) { showToast("In-app payments coming soon — pay at service.", "success"); return; }
        markBookingPaid(b.id);
        showToast("Payment successful!");
      },
      onFailure: (e) => {
        setPayLoading(null);
        if (e?.message !== "Payment cancelled") showToast(e?.message || "Payment failed", "error");
      },
    });
  };

  /* ── HEADER ── */
  

  /* ── BOTTOM NAV ── */
  

  /* ── BOOKINGS VIEW ── */
  

  /* ── HOME DASHBOARD ── */
  

  /* ── MY PETS ── */
  

  /* ── PET DETAIL ── */
  

  /* ── PROFILE ── */
  

  return (
    <div className="app-shell">
      <Header allUpcoming={allUpcoming} firstName={firstName} setModal={setModal} setNotifications={setNotifications} setShowNotifs={setShowNotifs} setUnreadCount={setUnreadCount} unreadCount={unreadCount} />
      <main className="safe-bottom min-h-[100dvh]">
        {view === "home"      && <Home bookingsLoaded={bookingsLoaded} allUpcoming={allUpcoming} firstName={firstName} goTo={goTo} loadingPets={loadingPets} loyaltyData={loyaltyData} myBookings={myBookings} numLocale={numLocale} openPet={openPet} pets={pets} setBookingForm={setBookingForm} setBookingStep={setBookingStep} setForm={setForm} setModal={setModal} totalRecs={totalRecs} />}
        {view === "bookings"  && <BookingsView bookingsLoaded={bookingsLoaded} currencySymbol={currencySymbol} handlePayNow={handlePayNow} myBookings={myBookings} payLoading={payLoading} ratedBookings={ratedBookings} setBookingForm={setBookingForm} setBookingStep={setBookingStep} setCancelModal={setCancelModal} setCancelReason={setCancelReason} setChatBooking={setChatBooking} setModal={setModal} setMyBookings={setMyBookings} setRatingModal={setRatingModal} setRatingReview={setRatingReview} setRatingVal={setRatingVal} setRescheduleDate={setRescheduleDate} setRescheduleModal={setRescheduleModal} setRescheduleTime={setRescheduleTime} setTrackingBooking={setTrackingBooking} />}
        {view === "plans"     && <PlansView isUSD={isUSD} currencySymbol={currencySymbol} numLocale={numLocale} showToast={showToast} />}
        {view === "pets"      && <MyPets loadingPets={loadingPets} filteredPets={filteredPets} openPet={openPet} pets={pets} search={search} setForm={setForm} setModal={setModal} setSearch={setSearch} />}
        {view === "petDetail" && <PetDetail activeTab={activeTab} goTo={goTo} isUSD={isUSD} openHealthScan={openHealthScan} pet={pet} setActiveTab={setActiveTab} setBookingForm={setBookingForm} setBookingStep={setBookingStep} setForm={setForm} setModal={setModal} />}
        {view === "profile"   && <Profile bookingsLoaded={bookingsLoaded} goTo={goTo} isUSD={isUSD} loyaltyData={loyaltyData} myBookings={myBookings} numLocale={numLocale} openPet={openPet} pets={pets} redeemLoading={redeemLoading} refreshLoyalty={refreshLoyalty} session={session} setEditAddrMeta={setEditAddrMeta} setEditEmailErr={setEditEmailErr} setForm={setForm} setModal={setModal} setRedeemLoading={setRedeemLoading} setShowLoyaltyExplainer={setShowLoyaltyExplainer} showToast={showToast} totalRecs={totalRecs} userInfo={userInfo} />}
      </main>
      <BottomNav NAV={NAV} goTo={goTo} view={view} />
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}

      {/* LIVE TRACKING MAP — full-screen overlay for confirmed bookings */}
      {trackingBooking && (
        <Suspense fallback={
          <div style={{ position:"fixed", inset:0, zIndex:1000, background:"#1a1825",
            display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:12 }}>
            <div style={{ width:40, height:40, borderRadius:"50%", border:"3px solid #7c3aed",
              borderTopColor:"transparent", animation:"spin 0.8s linear infinite" }}/>
            <div style={{ color:"#fff", fontSize:14, fontWeight:600 }}>Loading map…</div>
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
        }>
          <TrackingMap booking={trackingBooking} onClose={() => setTrackingBooking(null)} session={session} />
        </Suspense>
      )}

      {/* STRIPE CHECKOUT — USD bookings; coming_soon handled inside the modal */}
      {payBooking && (
        <Suspense fallback={null}>
          <StripePayModal
            booking={payBooking}
            onClose={() => setPayBooking(null)}
            onPaid={() => { markBookingPaid(payBooking.id); setPayBooking(null); }}
            showToast={showToast}
          />
        </Suspense>
      )}

      {/* ── LOYALTY EXPLAINER / WELCOME MODAL ─────────────────────────── */}
      {showLoyaltyExplainer && (
        <Modal
          title={loyaltyData?.transactions?.length === 0 ? "Welcome to PETclub Rewards" : "How PETclub Credits Work"}
          onClose={() => setShowLoyaltyExplainer(false)}>
          <div className="space-y-4 text-sm text-gray-600">
            {loyaltyData?.transactions?.length === 0 && (
              <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 rounded-xl p-3 text-center">
                <p className="text-base font-bold text-gray-800 mb-1">You're in! <Glyph e="🐾" /></p>
                <p className="text-xs text-gray-500">Every booking, review, and referral earns you credits towards a <strong>free Essential Bath</strong>.</p>
              </div>
            )}
            {/* What is 1 credit worth */}
            <div>
              <p className="text-xs font-bold text-gray-800 uppercase tracking-wide mb-2"><Glyph e="💡" /> What is 1 credit worth?</p>
              <div className="bg-gray-50 rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-500">1,000 credits =</span>
                  <span className="font-bold text-emerald-600">1 Free Essential Bath ({currencySymbol}{isUSD ? "35" : "800"}+ value)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Earn rate:</span>
                  <span className="font-bold text-gray-700">1 credit per {currencySymbol}{isUSD ? "1" : "10"} spent</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">To earn 1,000 credits from bookings alone:</span>
                  <span className="font-bold text-gray-700">~{currencySymbol}{isUSD ? "1,000" : "10,000"} in bookings</span>
                </div>
              </div>
            </div>
            {/* How to earn faster */}
            <div>
              <p className="text-xs font-bold text-gray-800 uppercase tracking-wide mb-2"><Glyph e="🚀" /> Earn Faster</p>
              <div className="space-y-2">
                {[
                  { icon:"📅", label:"Book & pay via app",      val:`1 credit / ${currencySymbol}${isUSD ? "1" : "10"}`, note:"Every booking counts" },
                  { icon:"💳", label: isUSD ? "Pay in-app" : "Pay via Razorpay", val:"+50 bonus",           note:"One-time bonus per payment" },
                  { icon:"⭐", label:"Write a review",            val:"+50 bonus",           note:"Once per booking" },
                  { icon:"👥", label:"Refer a friend",            val:"+200 bonus",          note:"You earn when they book" },
                ].map(r => (
                  <div key={r.label} className="flex items-start gap-2.5 bg-gray-50 rounded-xl px-3 py-2">
                    <span className="text-base mt-0.5"><Glyph e={r.icon} /></span>
                    <div className="flex-1">
                      <div className="flex justify-between items-baseline">
                        <span className="text-xs font-semibold text-gray-700">{r.label}</span>
                        <span className="text-xs font-bold text-orange-500">{r.val}</span>
                      </div>
                      <p className="text-[10px] text-gray-400">{r.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Referral code highlight */}
            {loyaltyData?.referral_code && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-3">
                <p className="text-xs font-bold text-gray-700 mb-1">Your referral code</p>
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-orange-600 text-base tracking-widest">{loyaltyData.referral_code}</span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(loyaltyData.referral_code);
                        showToast("Referral code copied!", "success");
                      }}
                      className="text-[10px] font-bold text-orange-600 bg-orange-100 px-2 py-1 rounded-lg hover:bg-orange-200 transition-colors">
                      Copy
                    </button>
                    {navigator.share && (
                      <button
                        onClick={() => navigator.share({
                          title: "Join PETclub!",
                          text: `Use my referral code ${loyaltyData.referral_code} on PETclub and get ${currencySymbol}${activePlatformDiscount} off your first booking!`,
                          url: "https://app.mypetclub.app",
                        }).catch(() => {})}
                        className="text-[10px] font-bold text-orange-600 bg-orange-100 px-2 py-1 rounded-lg hover:bg-orange-200 transition-colors">
                        Share
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[10px] text-orange-500 mt-1">Share this with friends — you earn +200 credits when they complete their first booking.</p>
              </div>
            )}
            {/* Fine print */}
            <p className="text-[10px] text-gray-400 text-center">
              Credits have no cash value. PETclub reserves the right to modify earn rules at any time. Coupons are valid for 6 months.
            </p>
            <button
              onClick={() => setShowLoyaltyExplainer(false)}
              className="w-full bg-orange-500 text-white font-bold py-3 rounded-xl text-sm hover:bg-orange-600 active:scale-[0.98] transition-all">
              Got it
            </button>
          </div>
        </Modal>
      )}

      {/* ADD PET */}
      {modal === "addPet" && (
        <Modal title="Add New Pet" onClose={() => { setModal(null); setForm({}); }}>
          <Fld label="Pet Name *"><Inp autoFocus placeholder="e.g. Bruno" value={form.name||""} onChange={sf("name")} /></Fld>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Species">
              <Sel opts={["dog","cat","bird","rabbit","other"]} value={form.species||"dog"} onChange={sf("species")} />
            </Fld>
            <Fld label="Gender">
              <Sel opts={["","Male","Female"]} value={form.gender||""} onChange={sf("gender")} />
            </Fld>
          </div>
          <Fld label="Breed"><Inp placeholder="e.g. Labrador Retriever" value={form.breed||""} onChange={sf("breed")} /></Fld>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Date of Birth"><Inp type="date" max={today()} value={form.dob||""} onChange={sf("dob")} /></Fld>
            <Fld label="Age"><Inp placeholder="e.g. 3 years" value={form.age||""} onChange={sf("age")} /></Fld>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Weight"><Inp placeholder="e.g. 12 kg" value={form.weight||""} onChange={sf("weight")} /></Fld>
            <Fld label="Coat Color"><Inp placeholder="e.g. Golden" value={form.color||""} onChange={sf("color")} /></Fld>
          </div>
          <Fld label="Microchip ID"><Inp placeholder="15-digit chip number" value={form.chip||""} onChange={sf("chip")} /></Fld>
          <Fld label="Insurance Provider"><Inp placeholder="e.g. PetSure (optional)" value={form.insurance||""} onChange={sf("insurance")} /></Fld>
          <Fld label="Health Notes / Special Conditions">
            <Txta placeholder="e.g. Allergic to chicken, arthritis in rear legs, on heart medication — this is shared with your assigned provider before appointments" value={form.health_notes||""} onChange={sf("health_notes")} rows={3} />
          </Fld>
          <button onClick={addPet} disabled={!form.name?.trim()} className="btn-primary mt-2">Add Pet <Glyph e="🐾" /></button>
        </Modal>
      )}

      {/* EDIT PET */}
      {modal === "editPet" && pet && (
        <Modal title={`Edit ${pet.name}`} onClose={() => { setModal(null); setForm({}); }}>
          <Fld label="Pet Name *"><Inp autoFocus value={form.name||""} onChange={sf("name")} /></Fld>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Species">
              <Sel opts={["dog","cat","bird","rabbit","other"]} value={form.species||"dog"} onChange={sf("species")} />
            </Fld>
            <Fld label="Gender">
              <Sel opts={["","Male","Female"]} value={form.gender||""} onChange={sf("gender")} />
            </Fld>
          </div>
          <Fld label="Breed"><Inp value={form.breed||""} onChange={sf("breed")} /></Fld>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Date of Birth"><Inp type="date" max={today()} value={form.dob||""} onChange={sf("dob")} /></Fld>
            <Fld label="Age"><Inp placeholder="e.g. 3 years" value={form.age||""} onChange={sf("age")} /></Fld>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Weight"><Inp placeholder="e.g. 12 kg" value={form.weight||""} onChange={sf("weight")} /></Fld>
            <Fld label="Coat Color"><Inp placeholder="e.g. Golden" value={form.color||""} onChange={sf("color")} /></Fld>
          </div>
          <Fld label="Microchip ID"><Inp placeholder="15-digit chip number" value={form.chip||""} onChange={sf("chip")} /></Fld>
          <Fld label="Insurance Provider"><Inp value={form.insurance||""} onChange={sf("insurance")} /></Fld>
          <Fld label="Health Notes / Special Conditions">
            <Txta placeholder="e.g. Allergic to chicken, on heart medication… shared with your provider" value={form.health_notes||""} onChange={sf("health_notes")} rows={3} />
          </Fld>
          <button onClick={updatePet} disabled={!form.name?.trim()} className="btn-primary mt-2">Save Changes</button>
        </Modal>
      )}

      {/* ADD RECORD */}
      {modal === "addRecord" && pet && (
        <Modal title={`Add ${TAB_META[activeTab].label} Record`} onClose={() => { setModal(null); setForm({}); }}>
          <Fld label={activeTab==="food"?"Product":"Service Type"}>
            <Sel opts={HEALTH_RECORD_TYPES[activeTab]} value={form.service||""} onChange={v => {
              setForm(f => {
                // Clear vaccine-specific fields when switching service type
                const next = { ...f, service: v, vaccineType: "", nextDue: "" };
                return next;
              });
            }} />
          </Fld>

          {/* ── Smart vaccine picker — only shown when service = Vaccination ── */}
          {activeTab === "vet" && form.service === "Vaccination" && (() => {
            const speciesKey = pet?.species || "dog";
            const available = VACCINE_SCHEDULE.filter(v => v.species.includes(speciesKey));
            return (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 -mt-1">
                <p className="text-xs font-bold text-rose-700 mb-2"><Glyph e="💉" /> Select Vaccine</p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {available.map(v => {
                    const sel = form.vaccineType === v.name;
                    return (
                      <button key={v.name} type="button"
                        onClick={() => setForm(f => ({ ...f, vaccineType: v.name, nextDue: addDays(f.date || today(), v.days) }))}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${sel ? "bg-rose-600 text-white border-rose-600 shadow-sm" : "bg-white text-gray-600 border-gray-200 hover:border-rose-300"}`}>
                        <Glyph e={v.icon} /> {v.name}
                      </button>
                    );
                  })}
                </div>
                {form.vaccineType && (() => {
                  const vax = VACCINE_SCHEDULE.find(v => v.name === form.vaccineType);
                  return (
                    <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 border border-rose-100">
                      <span className="text-xs text-rose-600 font-semibold"><Glyph e="⏰" /> Next due auto-set:</span>
                      <span className="text-xs font-bold text-gray-900">{fmtDate(form.nextDue)}</span>
                      <span className="ml-auto text-xs text-gray-400">{vax?.note}</span>
                    </div>
                  );
                })()}
              </div>
            );
          })()}

          <Fld label={activeTab==="food"?"Brand":activeTab==="vet"?"Vet / Doctor Name":"Provider"}>
            <Inp placeholder={activeTab==="vet"?"Dr. Kavitha":"Arjun Mehta"} value={form.by||""} onChange={sf("by")} />
          </Fld>
          {activeTab==="vet" && <Fld label="Clinic / Hospital"><Inp placeholder="PetCare Clinic" value={form.clinic||""} onChange={sf("clinic")} /></Fld>}
          {activeTab==="food" && <Fld label="Quantity"><Inp placeholder="3 kg" value={form.qty||""} onChange={sf("qty")} /></Fld>}
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Date *"><Inp type="date" max={today()} value={form.date||""} onChange={v => {
              // If a vaccine is already selected, update the auto-due date when visit date changes
              setForm(f => {
                if (f.vaccineType) {
                  const vax = VACCINE_SCHEDULE.find(vx => vx.name === f.vaccineType);
                  return { ...f, date: v, nextDue: vax ? addDays(v, vax.days) : f.nextDue };
                }
                return { ...f, date: v };
              });
            }} /></Fld>
            <Fld label={`Cost (${currencySymbol})`}><Inp placeholder={`${currencySymbol}${currencySymbol === "₹" ? "999" : "29"}`} value={form.cost||""} onChange={sf("cost")} /></Fld>
          </div>
          {activeTab==="vet" && (
            <Fld label={form.vaccineType ? "Next Due Date (auto-calculated — edit if needed)" : "Next Due Date"}>
              <Inp type="date" value={form.nextDue||""} onChange={sf("nextDue")} />
            </Fld>
          )}
          {(activeTab==="grooming"||activeTab==="training") && (
            <Fld label="Rating"><Sel opts={["","5 ★","4 ★","3 ★","2 ★","1 ★"]} value={form.rating||""} onChange={sf("rating")} /></Fld>
          )}
          <Fld label="Notes"><Txta placeholder="Additional notes…" value={form.notes||""} onChange={sf("notes")} /></Fld>
          <button onClick={addRecord} disabled={!form.date} className="btn-primary mt-1">Save Record</button>
        </Modal>
      )}

      {/* Digital pet passport — scan-a-document flow */}
      {healthScan && (
        <Modal title="Scan Vaccination Card" onClose={healthScan.step === "uploading" || healthScan.step === "extracting" || healthScan.step === "saving" ? undefined : closeHealthScan}>
          {healthScan.step === "pick" && (
            <div className="text-center py-2">
              <div className="text-5xl mb-3"><Glyph e="📋" /></div>
              <p className="text-sm text-gray-600 mb-5 leading-relaxed">
                Photograph a paper vaccination card or vet report — we'll read it
                and pull out the vaccine, dates, and vet details for you to review.
              </p>
              <label className="btn-primary block cursor-pointer mb-2">
                <Glyph e="📷" /> Take Photo / Choose File
                <input type="file" accept="image/*" capture="environment" className="hidden"
                  onChange={e => handleHealthScanFile(e.target.files?.[0])} />
              </label>
              <p className="text-xs text-gray-400">JPG, PNG, or WebP. You'll review everything before it's saved.</p>
            </div>
          )}

          {(healthScan.step === "uploading" || healthScan.step === "extracting" || healthScan.step === "saving") && (
            <div className="flex flex-col items-center justify-center py-10">
              <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mb-4" />
              <p className="text-sm font-semibold text-gray-600">
                {healthScan.step === "uploading"  && "Uploading photo…"}
                {healthScan.step === "extracting" && "Reading the document with AI…"}
                {healthScan.step === "saving"      && "Saving records…"}
              </p>
            </div>
          )}

          {healthScan.step === "error" && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3">😕</div>
              <p className="text-sm text-rose-600 font-semibold mb-4">{healthScan.error}</p>
              <button onClick={() => setHealthScan(s => ({ petId: s.petId, step: "pick" }))} className="btn-primary">Try Again</button>
            </div>
          )}

          {healthScan.step === "review" && (
            <div>
              <p className="text-xs text-gray-500 mb-3">
                Review what we found — edit anything that's wrong, remove rows that
                don't apply, then save. Nothing is added to {pet?.name}'s records until you confirm.
              </p>
              {healthScan.warning && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-3">
                  <p className="text-xs text-amber-700"><Glyph e="⚠️" /> {healthScan.warning}</p>
                </div>
              )}
              {healthScan.error && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 mb-3">
                  <p className="text-xs text-rose-700">{healthScan.error}</p>
                </div>
              )}
              {healthScan.records.length === 0 && (
                <div className="text-center py-6 text-gray-400 text-sm">No records were found on this image.</div>
              )}
              <div className="space-y-4">
                {healthScan.records.map((r, i) => (
                  <div key={i} className="border border-gray-200 rounded-2xl p-3 relative">
                    <button onClick={() => removeHealthScanRecord(i)}
                      className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full text-gray-300 hover:text-rose-500 hover:bg-rose-50 text-sm">✕</button>
                    <Fld label="Vaccine / Procedure *">
                      <Inp value={r.vtype || ""} onChange={e => updateHealthScanRecord(i, "vtype", e.target.value)} placeholder="e.g. Rabies" />
                    </Fld>
                    <div className="grid grid-cols-2 gap-3">
                      <Fld label="Date Given"><Inp type="date" value={r.date || ""} onChange={e => updateHealthScanRecord(i, "date", e.target.value)} /></Fld>
                      <Fld label="Next Due"><Inp type="date" value={r.next_due || ""} onChange={e => updateHealthScanRecord(i, "next_due", e.target.value)} /></Fld>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Fld label="Vet"><Inp value={r.vet || ""} onChange={e => updateHealthScanRecord(i, "vet", e.target.value)} /></Fld>
                      <Fld label="Clinic"><Inp value={r.clinic || ""} onChange={e => updateHealthScanRecord(i, "clinic", e.target.value)} /></Fld>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Fld label="Batch / Lot #"><Inp value={r.batch_no || ""} onChange={e => updateHealthScanRecord(i, "batch_no", e.target.value)} /></Fld>
                      <Fld label="Vet Licence #"><Inp value={r.vet_licence || ""} onChange={e => updateHealthScanRecord(i, "vet_licence", e.target.value)} /></Fld>
                    </div>
                    <Fld label="Notes"><Txta value={r.notes || ""} onChange={e => updateHealthScanRecord(i, "notes", e.target.value)} rows={2} /></Fld>
                  </div>
                ))}
              </div>
              <button onClick={confirmHealthScan} disabled={healthScan.records.length === 0}
                className="btn-primary mt-4 w-full">
                Save {healthScan.records.length || ""} Record{healthScan.records.length === 1 ? "" : "s"}
              </button>
            </div>
          )}
        </Modal>
      )}

      {/* NOTIFICATION INBOX — slide-down panel */}
      {showNotifs && (
        <div className="fixed inset-0 z-50 flex flex-col" onClick={() => setShowNotifs(false)}>
          <div className="bg-white border-b border-gray-100 shadow-xl max-w-lg mx-auto w-full mt-[64px] rounded-b-2xl max-h-[70vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <span className="font-bold text-gray-900 text-sm">Notifications</span>
              <button onClick={() => setShowNotifs(false)} className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
            </div>
            {notifications.length === 0
              ? <p className="text-sm text-gray-400 py-8 text-center">No notifications yet</p>
              : notifications.map(n => (
                <div key={n.id} className={`px-4 py-3 border-b border-gray-50 last:border-0 ${!n.read_at ? "bg-orange-50" : ""}`}>
                  <p className="text-sm font-bold text-gray-900">{n.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>
                  <p className="text-[10px] text-gray-400 mt-1">{new Date(n.created_at).toLocaleString("en-IN", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })}</p>
                </div>
              ))
            }
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {rescheduleModal && (
        <Modal title="Reschedule Booking" onClose={() => setRescheduleModal(null)}>
          <p className="text-sm text-gray-600 mb-4">
            Choose a new date and time for <strong>{rescheduleModal.booking.service_name || rescheduleModal.booking.service_type}</strong>.
          </p>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">New Date</label>
              <input type="date" min={today()} value={rescheduleDate} onChange={e => setRescheduleDate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">New Time</label>
              <input type="time" value={rescheduleTime} onChange={e => setRescheduleTime(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
            </div>
            <button
              disabled={!rescheduleDate || rescheduleLoading}
              onClick={async () => {
                setRescheduleLoading(true);
                try {
                  const dt = `${rescheduleDate}T${rescheduleTime}:00`;
                  await api.rescheduleBooking(rescheduleModal.booking.id, dt);
                  setMyBookings(prev => prev.map(b => b.id === rescheduleModal.booking.id ? { ...b, scheduled_at: new Date(dt).toISOString(), rescheduled_from: b.scheduled_at } : b));
                  showToast("Booking rescheduled! The professional has been notified.", "success");
                  setRescheduleModal(null);
                } catch (e) { showToast(e.message || "Failed to reschedule", "error"); }
                finally { setRescheduleLoading(false); }
              }}
              className={`w-full font-bold py-3 rounded-2xl text-sm transition-all ${(!rescheduleDate || rescheduleLoading) ? "bg-gray-200 text-gray-400 cursor-not-allowed" : "bg-orange-500 text-white hover:bg-orange-600"}`}>
              {rescheduleLoading ? "Rescheduling…" : "Confirm New Time"}
            </button>
          </div>
        </Modal>
      )}

      {/* REMINDERS */}
      {modal === "reminders" && (
        <Modal title="Reminders" onClose={() => setModal(null)}>
          {allUpcoming.length === 0
            ? <p className="text-sm text-gray-400 py-6 text-center">No upcoming reminders! All caught up <Glyph e="✅" /></p>
            : allUpcoming.map((v, i) => (
              <button key={i} onClick={() => { setModal(null); openPet(v.petId); }}
                className="w-full text-left bg-gray-50 rounded-2xl p-3.5 mb-2 last:mb-0 hover:bg-orange-50 transition-colors">
                <p className="font-bold text-sm text-gray-900">{v.petName} — {v.detail}</p>
                <p className="text-xs text-gray-400 mt-0.5">{daysUntil(v.nextDue)===0?"Due today":daysUntil(v.nextDue)===1?"Due tomorrow":`Due in ${daysUntil(v.nextDue)} days`} · {fmtDate(v.nextDue)}</p>
              </button>
            ))
          }
        </Modal>
      )}

      {/* BOOK SERVICE — Multi-step */}
      {modal === "bookService" && (
        <Modal title={bookingStep === 1 ? "Select Service" : bookingStep === 2 ? "Booking Details" : "Confirm Booking"} onClose={() => { setModal(null); setBookingStep(1); setTermsAccepted(false); setBookingForm({ service_type:"", service_name:"", pet_size:"", addons:[], pet_id:"", date:"", time:"10:00", address:"", city:"", notes:"", amount:"", coupon_code:"" }); setBookingAddrMeta({ lat: null, lng: null }); setBookingAddrErr(""); }}>

          {/* Step indicators */}
          <div className="flex items-center mb-5">
            {["Service","Details","Confirm"].map((s,i) => (
              <div key={s} className="flex items-center flex-1 last:flex-none">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${i+1 < bookingStep ? "bg-emerald-500 text-white" : i+1 === bookingStep ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-400"}`}>
                  {i+1 < bookingStep ? "✓" : i+1}
                </div>
                <div className="text-xs font-semibold ml-1 mr-2 text-gray-500">{s}</div>
                {i < 2 && <div className={`flex-1 h-0.5 mr-2 ${i+1 < bookingStep ? "bg-emerald-400" : "bg-gray-200"}`}/>}
              </div>
            ))}
          </div>

          {/* STEP 1: Service type */}
          {bookingStep === 1 && (
            <div className="space-y-2">
              {SERVICES.filter(s => s.role !== null).map(s => {
                const selected = bookingForm.service_type === s.role;
                return (
                  <button key={s.id} onClick={() => bsf("service_type")(s.role)}
                    className={`w-full flex items-center gap-4 p-3.5 rounded-2xl border-2 transition-all ${selected ? "border-orange-400 bg-orange-50" : `border-gray-100 ${s.bg}`}`}>
                    <div className="text-2xl w-8 shrink-0"><Glyph e={s.icon} /></div>
                    <div className="text-left flex-1">
                      <div className={`font-bold text-sm ${selected ? "text-orange-600" : s.tc}`}>{s.label}</div>
                      <div className="text-xs text-gray-500">{s.desc}</div>
                    </div>
                    {selected && <span className="text-orange-500 font-bold text-lg">✓</span>}
                  </button>
                );
              })}
              <button disabled={!bookingForm.service_type} onClick={() => setBookingStep(2)}
                className="w-full bg-orange-500 text-white font-bold py-3.5 rounded-2xl mt-2 disabled:opacity-40 hover:bg-orange-600 transition">
                Next →
              </button>
            </div>
          )}

          {/* STEP 2: Details */}
          {bookingStep === 2 && (
            <div>

              {/* ── GROOMING: size selector + package cards + add-ons ── */}
              {bookingForm.service_type === "Groomer" && (<>
                {/* Pet size */}
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Pet Size *</p>
                <div className="grid grid-cols-4 gap-2 mb-4">
                  {PET_SIZES.map(sz => (
                    <button key={sz.id} onClick={() => setBookingForm(f => ({ ...f, pet_size: sz.id, service_name: "" }))}
                      className={`flex flex-col items-center py-2.5 px-1 rounded-xl border-2 text-center transition-all ${bookingForm.pet_size === sz.id ? "border-orange-400 bg-orange-50" : "border-gray-100 bg-gray-50 hover:border-gray-200"}`}>
                      <span className="text-xs font-bold text-gray-700">{sz.label}</span>
                      <span className="text-[10px] text-gray-400 leading-tight mt-0.5">{sz.sub}</span>
                    </button>
                  ))}
                </div>

                {/* Package cards — show only once size is selected */}
                {bookingForm.pet_size && (<>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Choose Package *</p>
                  <div className="space-y-2 mb-4">
                    {activeGroomingPackages.map(pkg => {
                      const price = pkgPriceSize(pkg, bookingForm.pet_size);
                      const sel   = bookingForm.service_name === pkg.name;
                      return (
                        <button key={pkg.name} onClick={() => setBookingForm(f => ({ ...f, service_name: pkg.name }))}
                          className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all ${sel ? "border-orange-400 bg-orange-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
                          <span className="text-xl"><Glyph e={pkg.icon} /></span>
                          <div className="flex-1 text-left">
                            <div className={`font-bold text-sm ${sel ? "text-orange-700" : "text-gray-800"}`}>{pkg.name}</div>
                            <div className="text-xs text-gray-400">{pkg.desc}</div>
                          </div>
                          <div className="text-right">
                            <div className={`font-extrabold text-sm ${sel ? "text-orange-600" : "text-gray-700"}`}>{currencySymbol}{price}</div>
                            <div className="text-[10px] text-emerald-600 font-semibold">Save {currencySymbol}{activePlatformDiscount}</div>
                          </div>
                          {sel && <span className="text-orange-500 font-bold text-sm">✓</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Add-ons */}
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Add-on Services</p>
                  <div className="space-y-2 mb-4">
                    {activeGroomingAddons.map(addon => {
                      const checked = (bookingForm.addons || []).includes(addon.id);
                      return (
                        <label key={addon.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${checked ? "border-blue-300 bg-blue-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
                          <input type="checkbox" checked={checked} onChange={() => {
                            setBookingForm(f => ({
                              ...f,
                              addons: checked
                                ? (f.addons || []).filter(x => x !== addon.id)
                                : [...(f.addons || []), addon.id]
                            }));
                          }} className="accent-orange-500 w-4 h-4 shrink-0"/>
                          <div className="flex-1">
                            <div className={`font-semibold text-xs ${checked ? "text-blue-700" : "text-gray-700"}`}>{addon.label}</div>
                            <div className="text-[10px] text-gray-400">{addon.desc}</div>
                          </div>
                          <span className={`text-xs font-bold ${checked ? "text-blue-600" : "text-gray-500"}`}>+{currencySymbol}{addonPrice(addon)}</span>
                        </label>
                      );
                    })}
                  </div>
                </>)}
              </>)}

              {/* ── TRAINING: package cards ── */}
              {bookingForm.service_type === "Trainer" && (<>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Choose Package *</p>
                <div className="space-y-2 mb-4">
                  {activeTrainingPackages.map(pkg => {
                    const sel = bookingForm.service_name === pkg.name;
                    return (
                      <button key={pkg.name} onClick={() => setBookingForm(f => ({ ...f, service_name: pkg.name }))}
                        className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all ${sel ? "border-orange-400 bg-orange-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
                        <span className="text-xl"><Glyph e={pkg.icon} /></span>
                        <div className="flex-1 text-left">
                          <div className={`font-bold text-sm ${sel ? "text-orange-700" : "text-gray-800"}`}>{pkg.name}</div>
                          <div className="text-xs text-gray-400">{pkg.desc}</div>
                        </div>
                        <div className="text-right">
                          <div className={`font-extrabold text-sm ${sel ? "text-orange-600" : "text-gray-700"}`}>{currencySymbol}{pkgPrice(pkg).toLocaleString(numLocale)}</div>
                          <div className="text-[10px] text-emerald-600 font-semibold">Save {currencySymbol}{activePlatformDiscount}</div>
                        </div>
                        {sel && <span className="text-orange-500 font-bold text-sm">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </>)}

              {/* ── WALKING: package cards ── */}
              {bookingForm.service_type === "Walker" && (<>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Choose Walk Package *</p>
                <div className="space-y-2 mb-4">
                  {activeWalkingPackages.map(pkg => {
                    const sel = bookingForm.service_name === pkg.name;
                    return (
                      <button key={pkg.name} onClick={() => setBookingForm(f => ({ ...f, service_name: pkg.name }))}
                        className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all ${sel ? "border-orange-400 bg-orange-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
                        <span className="text-xl"><Glyph e={pkg.icon} /></span>
                        <div className="flex-1 text-left">
                          <div className={`font-bold text-sm ${sel ? "text-orange-700" : "text-gray-800"}`}>{pkg.name}</div>
                          <div className="text-xs text-gray-400">{pkg.desc}</div>
                        </div>
                        <div className="text-right">
                          <div className={`font-extrabold text-sm ${sel ? "text-orange-600" : "text-gray-700"}`}>{currencySymbol}{pkgPrice(pkg).toLocaleString(numLocale)}</div>
                          <div className="text-[10px] text-emerald-600 font-semibold">Save {currencySymbol}{activePlatformDiscount}</div>
                        </div>
                        {sel && <span className="text-orange-500 font-bold text-sm">✓</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="bg-green-50 border border-green-100 rounded-xl px-3 py-2 mb-3 flex items-start gap-2">
                  <span className="text-green-500 mt-0.5"><Glyph e="📍" /></span>
                  <p className="text-xs text-green-700 font-medium">Every walk is GPS-tracked live. You'll see your dog's route in real time on the map.</p>
                </div>
              </>)}

              {/* ── BOARDING: package cards ── */}
              {bookingForm.service_type === "Boarding" && (<>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Choose Stay Package *</p>
                <div className="space-y-2 mb-4">
                  {activeBoardingPackages.map(pkg => {
                    const sel = bookingForm.service_name === pkg.name;
                    return (
                      <button key={pkg.name} onClick={() => setBookingForm(f => ({ ...f, service_name: pkg.name }))}
                        className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all ${sel ? "border-orange-400 bg-orange-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
                        <span className="text-xl"><Glyph e={pkg.icon} /></span>
                        <div className="flex-1 text-left">
                          <div className={`font-bold text-sm ${sel ? "text-orange-700" : "text-gray-800"}`}>{pkg.name}</div>
                          <div className="text-xs text-gray-400">{pkg.desc}</div>
                        </div>
                        <div className="text-right">
                          <div className={`font-extrabold text-sm ${sel ? "text-orange-600" : "text-gray-700"}`}>{currencySymbol}{pkgPrice(pkg).toLocaleString(numLocale)}</div>
                          <div className="text-[10px] text-emerald-600 font-semibold">Save {currencySymbol}{activePlatformDiscount}</div>
                        </div>
                        {sel && <span className="text-orange-500 font-bold text-sm">✓</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 mb-3 flex items-start gap-2">
                  <span className="text-amber-500 mt-0.5"><Glyph e="🏠" /></span>
                  <p className="text-xs text-amber-700 font-medium">Cage-free home boarding with a verified host. Daily photo updates sent directly to you.</p>
                </div>
              </>)}

              {/* ── VET: dropdown with contextual pricing hint ── */}
              {bookingForm.service_type === "Vet" && (
                <Fld label="Service Type *">
                  <select className="w-full border border-gray-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-orange-400 bg-white"
                    value={bookingForm.service_name} onChange={bsf("service_name")}>
                    <option value="">Select service…</option>
                    {HEALTH_RECORD_TYPES.vet.map(o => <option key={o}>{o}</option>)}
                  </select>
                  {bookingForm.service_name && VET_QUOTED_ON_SITE.has(bookingForm.service_name)
                    ? <p className="text-xs text-gray-400 mt-1 pl-1"><Glyph e="💡" /> Pricing confirmed after on-site assessment — no surprise charges</p>
                    : bookingForm.service_name
                      ? (() => { const pkg = activeVetPackages.find(p => p.name === bookingForm.service_name); return pkg ? <p className="text-xs text-emerald-600 font-semibold mt-1 pl-1">Starting from {currencySymbol}{pkgPrice(pkg)} · {currencySymbol}{activePlatformDiscount} PETclub discount applied at checkout</p> : null; })()
                      : <p className="text-xs text-gray-400 mt-1 pl-1"><Glyph e="💡" /> Select a service to see pricing</p>
                  }
                </Fld>
              )}

              {/* Pet */}
              {pets.length > 0 && (
                <Fld label="Pet">
                  <select className="w-full border border-gray-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-orange-400 bg-white"
                    value={bookingForm.pet_id} onChange={bsf("pet_id")}>
                    <option value="">Select pet…</option>
                    {pets.map(p => <option key={p.id} value={p.id}>{p.name} ({p.species})</option>)}
                  </select>
                </Fld>
              )}
              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-3">
                <Fld label="Date *">
                  <Inp type="date" min={today()} value={bookingForm.date} onChange={bsf("date")}/>
                </Fld>
                <Fld label="Time">
                  <select className="w-full border border-gray-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-orange-400 bg-white"
                    value={bookingForm.time} onChange={bsf("time")}>
                    {["07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00"].map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </Fld>
              </div>
              {/* Address */}
              <Fld label="Service Address *">
                <AddressPicker
                  value={bookingForm.address}
                  onChange={({ address, lat, lng, postalCode, city, state }) => {
                    setBookingForm(f => ({ ...f, address, ...(city ? { city } : {}) }));
                    setBookingAddrMeta({ lat: lat || null, lng: lng || null, postalCode: postalCode || "", city: city || "", state: state || "" });
                    setBookingAddrErr("");
                  }}
                  placeholder="Type and select from suggestions…"
                  token={session.token}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 bg-white transition placeholder-gray-400"
                />
                {bookingAddrErr && (
                  <div className="mt-1.5 flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    <span className="text-red-500 shrink-0"><Glyph e="⚠️" /></span>
                    <p className="text-xs text-red-700 font-medium">{bookingAddrErr}</p>
                  </div>
                )}
                {!bookingAddrErr && !bookingAddrMeta.lat && (
                  <p className="text-xs text-gray-400 mt-1 pl-1"><Glyph e="💡" /> Type your address and <strong>select from the list</strong> to verify it</p>
                )}
              </Fld>
              <Fld label="City *">
                <Inp placeholder={isUSD ? "e.g. Dallas" : "e.g. Hyderabad"} value={bookingForm.city || userInfo.city || ""} onChange={bsf("city")}/>
              </Fld>
              {/* Notes */}
              <Fld label="Special Notes">
                <Txta placeholder="Any special instructions for the professional…" value={bookingForm.notes} onChange={bsf("notes")} rows={2}/>
              </Fld>
              <div className="flex gap-3 mt-2">
                <button onClick={() => setBookingStep(1)} className="flex-1 border border-gray-200 text-gray-600 font-bold py-3 rounded-2xl text-sm hover:bg-gray-50">← Back</button>
                <button
                  disabled={!bookingForm.service_name || !bookingForm.date || !(bookingForm.city || userInfo.city)
                    || (bookingForm.service_type === "Groomer" && !bookingForm.pet_size)
                    || (bookingForm.service_type === "Walker"  && !bookingForm.service_name)
                    || (bookingForm.service_type === "Boarding" && !bookingForm.service_name)}
                  onClick={() => {
                    // Require verified address (geocoded from dropdown) if any address was typed
                    if (bookingForm.address?.trim() && !bookingAddrMeta.lat) {
                      setBookingAddrErr("Please select your address from the dropdown list to verify it — this ensures we send the right professional to you.");
                      return;
                    }
                    setBookingAddrErr("");
                    setBookingStep(3);
                  }}
                  className="flex-1 bg-orange-500 text-white font-bold py-3 rounded-2xl text-sm disabled:opacity-40 hover:bg-orange-600 transition">Next →</button>
              </div>
            </div>
          )}

          {/* STEP 3: Confirm */}
          {bookingStep === 3 && (() => {
            const pricing = calcAmount(bookingForm);
            const pet     = pets.find(p => p.id === bookingForm.pet_id);
            return (
            <div>
              {/* Booking summary card */}
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-4 space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="text-xl">
                    <Glyph e={({ Groomer:"✂️", Trainer:"🐕‍🦺", Vet:"🏥" })[bookingForm.service_type] || "📋"} />
                  </span>
                  <div>
                    <div className="font-bold text-gray-800">{bookingForm.service_name}</div>
                    <div className="text-xs text-orange-600">
                      {bookingForm.service_type}
                      {bookingForm.pet_size ? ` · ${bookingForm.pet_size}` : ""}
                    </div>
                  </div>
                </div>
                {/* Add-ons summary */}
                {bookingForm.addons?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-9">
                    {bookingForm.addons.map(id => {
                      const a = GROOMING_ADDONS.find(x => x.id === id);
                      return a ? (
                        <span key={id} className="text-[10px] bg-blue-100 text-blue-700 font-semibold rounded-full px-2 py-0.5">+ {a.label}</span>
                      ) : null;
                    })}
                  </div>
                )}
                {pet && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <span><Glyph e="🐾" /></span><span>{pet.name} ({pet.species})</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span><Glyph e="📅" /></span><span>{bookingForm.date} at {bookingForm.time}</span>
                </div>
                {(bookingForm.city || userInfo.city) && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <span><Glyph e="📍" /></span><span>{[bookingForm.address, bookingForm.city || userInfo.city].filter(Boolean).join(", ")}</span>
                  </div>
                )}
                {bookingForm.notes && (
                  <div className="flex items-start gap-2 text-sm text-gray-500 italic">
                    <span><Glyph e="📝" /></span><span>&ldquo;{bookingForm.notes}&rdquo;</span>
                  </div>
                )}
              </div>

              {/* Price breakdown — grooming & training only */}
              {pricing && (
                <div className="bg-white border border-gray-100 rounded-2xl p-4 mb-4 space-y-2">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Price Breakdown</p>
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>{bookingForm.service_name}</span>
                    <span className="font-semibold">{currencySymbol}{pricing.base.toLocaleString(numLocale)}</span>
                  </div>
                  {pricing.addonSum > 0 && (
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Add-on services</span>
                      <span className="font-semibold">+{currencySymbol}{pricing.addonSum.toLocaleString(numLocale)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm text-emerald-600">
                    <span><Glyph e="🎁" /> PETclub Offer</span>
                    <span className="font-semibold">−{currencySymbol}{pricing.discount.toLocaleString(numLocale)}</span>
                  </div>
                  <div className="border-t border-gray-100 pt-2 flex justify-between items-center">
                    <span className="font-bold text-gray-800">Total</span>
                    <span className="font-extrabold text-orange-600 text-lg">{currencySymbol}{pricing.total.toLocaleString(numLocale)}</span>
                  </div>
                  <p className="text-[10px] text-gray-400">Payment collected at service. No advance required.</p>
                </div>
              )}

              {/* Vet — quoted on-site notice (Surgery / Emergency only) */}
              {bookingForm.service_type === "Vet" && VET_QUOTED_ON_SITE.has(bookingForm.service_name) && (
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-3 mb-4 text-xs text-rose-700">
                  <Glyph e="🏥" /> Pricing for {bookingForm.service_name} is confirmed after the on-site assessment. No surprise charges.
                </div>
              )}

              {/* Loyalty coupon apply — show only if customer has an active coupon */}
              {loyaltyData?.coupons?.some(c => !c.is_used && new Date(c.expires_at) > new Date()) && (
                <div className="mb-4">
                  {bookingForm.coupon_code ? (
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-300 rounded-xl px-3.5 py-3">
                      <div>
                        <p className="text-xs font-bold text-emerald-700"><Glyph e="🎟️" /> Coupon applied!</p>
                        <p className="text-[10px] text-emerald-600 font-mono mt-0.5">{bookingForm.coupon_code} — Free Essential Bath</p>
                      </div>
                      <button onClick={() => setBookingForm(f => ({ ...f, coupon_code: "" }))}
                        className="text-[10px] text-red-400 font-semibold hover:text-red-600">Remove</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        const activeCoupon = loyaltyData.coupons.find(c => !c.is_used && new Date(c.expires_at) > new Date());
                        if (activeCoupon) setBookingForm(f => ({ ...f, coupon_code: activeCoupon.code }));
                      }}
                      className="w-full flex items-center justify-between bg-orange-50 border border-orange-200 rounded-xl px-3.5 py-3 hover:bg-orange-100 transition-colors">
                      <span className="text-xs font-semibold text-orange-700"><Glyph e="🎟️" /> Apply loyalty coupon — Free Essential Bath</span>
                      <span className="text-orange-500 font-bold text-sm">→</span>
                    </button>
                  )}
                </div>
              )}

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 mb-3 text-xs text-blue-700">
                <Glyph e="🔍" /> After confirming, we&apos;ll find the best available {bookingForm.service_type} in your area. You&apos;ll be notified once matched!
              </div>

              {/* ── Cancellation policy — must be visible before checkout ── */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-800 space-y-1">
                <div className="font-bold text-amber-900 flex items-center gap-1.5"><Glyph e="📋" /> Cancellation Policy</div>
                <div className="flex items-start gap-2"><span className="text-emerald-600 font-bold shrink-0">✓</span><span>Cancel <strong>1+ hour</strong> before booking — <strong>full refund</strong>, no charge</span></div>
                <div className="flex items-start gap-2"><span className="text-red-500 font-bold shrink-0">✗</span><span>Cancel <strong>under 1 hour</strong> before — {currencySymbol}{isUSD ? "5" : "300"} cancellation fee, rest refunded</span></div>
                <div className="flex items-start gap-2"><span className="text-red-500 font-bold shrink-0">✗</span><span>Customer <strong>no-show</strong> at location — {currencySymbol}{isUSD ? "5" : "300"} fee, rest refunded</span></div>
                <div className="flex items-start gap-2"><span className="text-blue-500 font-bold shrink-0"><Glyph e="📅" /></span><span><strong>Reschedule</strong> available until <strong>2 hours</strong> before the appointment</span></div>
              </div>

              {/* ── Clickwrap consent checkbox ───────────────────────────────────── */}
              <label className={`flex items-start gap-3 mb-5 p-3 rounded-xl border transition-colors cursor-pointer select-none ${termsAccepted ? "bg-emerald-50 border-emerald-200" : "bg-gray-50 border-gray-200 hover:border-orange-300"}`}>
                <div className="mt-0.5 flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={e => setTermsAccepted(e.target.checked)}
                    className="sr-only"
                  />
                  {/* Custom checkbox — accessible + styled */}
                  <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all ${termsAccepted ? "bg-emerald-500 border-emerald-500" : "bg-white border-gray-300"}`}>
                    {termsAccepted && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 12 12" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2 6l3 3 5-5"/>
                      </svg>
                    )}
                  </div>
                </div>
                <span className="text-xs text-gray-600 leading-relaxed">
                  I agree to the{" "}
                  <a href="https://mypetclub.app/terms.html" target="_blank" rel="noopener noreferrer"
                    className="text-orange-600 font-semibold underline underline-offset-2" onClick={e => e.stopPropagation()}>
                    Terms of Service
                  </a>
                  {" "}and{" "}
                  <a href="https://mypetclub.app/privacy.html" target="_blank" rel="noopener noreferrer"
                    className="text-orange-600 font-semibold underline underline-offset-2" onClick={e => e.stopPropagation()}>
                    Privacy Policy
                  </a>
                  . I understand PETclub will process my booking and contact details to provide this service.
                </span>
              </label>

              {bookingForm.address?.trim() && !bookingAddrMeta.lat && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 -mt-1">
                  Select your address from the dropdown to verify your location before confirming.
                </p>
              )}
              <div className="flex gap-3">
                <button onClick={() => setBookingStep(2)} className="flex-1 border border-gray-200 text-gray-600 font-bold py-3 rounded-2xl text-sm hover:bg-gray-50">← Back</button>
                <button
                  disabled={bookingLoading || !termsAccepted || (bookingForm.address?.trim() && !bookingAddrMeta.lat)}
                  onClick={createBooking}
                  title={!termsAccepted ? "Please accept the Terms of Service to continue" : (bookingForm.address?.trim() && !bookingAddrMeta.lat) ? "Please select your address from the dropdown to verify location" : undefined}
                  className={`flex-1 font-bold py-3 rounded-2xl text-sm transition-all ${(!termsAccepted || (bookingForm.address?.trim() && !bookingAddrMeta.lat)) ? "bg-gray-200 text-gray-400 cursor-not-allowed" : "bg-orange-500 text-white hover:bg-orange-600 active:scale-[0.98]"} disabled:opacity-70`}>
                  {bookingLoading ? "Placing…" : "Confirm Booking"}
                </button>
              </div>
            </div>
            );
          })()}
        </Modal>
      )}

      {/* CONFIRM NEW EMAIL */}
      {modal === "verifyEmail" && form.verifyEmail && (
        <Modal title="Confirm your email" onClose={() => { setModal(null); setForm({}); }}>
          <EmailVerify
            email={form.verifyEmail}
            skipLabel="Keep my current email"
            onSkip={() => { setModal(null); setForm({}); }}
            onVerified={verified => {
              queryClient.setQueryData(qk.me, old => old?.user ? { ...old, user: { ...old.user, email: verified } } : old);
              setModal(null); setForm({});
              showToast("Email confirmed!");
            }}
          />
        </Modal>
      )}

      {/* EDIT PROFILE */}
      {modal === "editProfile" && (
        <Modal title="Edit Profile" onClose={() => { setModal(null); setForm({}); setEditAddrMeta({ lat:null, lng:null, postalCode:"", city:"", state:"" }); setEditEmailErr(""); }}>
          <Fld label="Full Name *"><Inp autoFocus placeholder="Your full name" value={form.name||""} onChange={sf("name")} /></Fld>
          <Fld label="Email">
            <Inp
              type="email"
              placeholder="your@email.com"
              value={form.email||""}
              onChange={e => { sf("email")(e); setEditEmailErr(""); }}
            />
            {editEmailErr && (
              <div className="mt-1.5 flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                <span className="text-red-500 text-sm shrink-0"><Glyph e="⚠️" /></span>
                <p className="text-xs text-red-700 font-medium">{editEmailErr}</p>
              </div>
            )}
          </Fld>
          <div className="bg-orange-50 border border-orange-100 rounded-xl p-3 mb-3 text-xs text-orange-700">
            <Glyph e="📱" /> Phone number cannot be changed. It&apos;s your unique identifier.
          </div>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2 mt-1">Address</p>
          <Fld label="Full Address">
            <AddressPicker
              value={form.address||""}
              onChange={({ address, lat, lng, postalCode, city, state }) => {
                setForm(f => ({ ...f, address }));
                setEditAddrMeta({ lat: lat||null, lng: lng||null, postalCode: postalCode||"", city: city||"", state: state||"" });
              }}
              placeholder="Start typing your address…"
              token={session.token}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 bg-white transition placeholder-gray-400"
            />
            {/* Warn if address is typed but not verified from dropdown */}
            {form.address?.trim() && !editAddrMeta.lat && (
              <div className="mt-1.5 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <span className="text-amber-500 shrink-0 text-sm"><Glyph e="⚠️" /></span>
                <p className="text-xs text-amber-700 font-medium">Address not verified — type and <strong>select from the dropdown</strong> to confirm postal code &amp; city</p>
              </div>
            )}
          </Fld>
          <Fld label="Area / Locality">
            <Inp placeholder="e.g. Uptown, North Dallas" value={form.area||""} onChange={sf("area")} />
          </Fld>
          <button onClick={updateProfile} disabled={!form.name?.trim()} className="btn-primary mt-1">Save Profile</button>
        </Modal>
      )}

      {/* RATE SESSION */}
      {ratingModal && (
        <Modal title="Rate Your Session" onClose={() => setRatingModal(null)}>
          <p className="text-sm text-gray-500 text-center mb-1">How was your <strong>{ratingModal.serviceName}</strong>?</p>
          <div className="flex gap-2 justify-center my-4">
            {[1,2,3,4,5].map(n => (
              <button key={n} onClick={() => setRatingVal(n)}
                className={`text-4xl transition-transform hover:scale-110 ${n <= ratingVal ? "text-yellow-400" : "text-gray-200"}`}>★</button>
            ))}
          </div>
          {ratingVal > 0 && (
            <p className="text-center text-sm font-bold text-gray-600 mb-3">
              {["","😞 Poor","😐 Fair","🙂 Good","😊 Great","🤩 Excellent!"][ratingVal]}
            </p>
          )}
          <Fld label="Leave a review (optional)">
            <textarea value={ratingReview} onChange={e => setRatingReview(e.target.value)}
              placeholder="Tell others about your experience…"
              rows={3} className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"/>
          </Fld>
          <button onClick={submitRating} disabled={!ratingVal || ratingLoading}
            className="btn-primary mt-1 disabled:opacity-50">
            {ratingLoading ? "Submitting…" : "Submit Review"}
          </button>
        </Modal>
      )}

      {/* LOGOUT */}
      {modal === "logout" && (
        <Modal title="Sign out?" onClose={() => setModal(null)}>
          <p className="text-sm text-gray-500 mb-5">You&apos;ll need to sign in again to access your pets.</p>
          <div className="flex gap-3">
            <button onClick={() => setModal(null)} className="flex-1 border border-gray-200 text-gray-600 font-bold py-3 rounded-2xl text-sm hover:bg-gray-50">Cancel</button>
            <button onClick={onLogout} className="flex-1 bg-red-500 text-white font-bold py-3 rounded-2xl text-sm hover:bg-red-600">Sign Out</button>
          </div>
        </Modal>
      )}

      {/* Cancel booking modal */}
      {cancelModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99999] flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6">
            <div className="text-center mb-4">
              <div className="text-4xl mb-2"><Glyph e="❌" /></div>
              <h2 className="text-lg font-extrabold text-gray-900">Cancel Booking?</h2>
              <p className="text-sm text-gray-500 mt-1">{cancelModal.booking.service_name || cancelModal.booking.service_type} · {fmtDate(cancelModal.booking.scheduled_at)}</p>
            </div>

            {/* Refund preview */}
            {!cancelModal.preview ? (
              <div className="bg-gray-50 rounded-2xl p-4 text-center text-sm text-gray-400 mb-4">Calculating refund…</div>
            ) : cancelModal.preview.error ? (
              <div className="bg-red-50 rounded-2xl p-4 text-center text-sm text-red-500 mb-4">Could not load refund details. You can still cancel.</div>
            ) : (
              <div className={`rounded-2xl p-4 mb-4 ${cancelModal.preview.fee_free ? "bg-emerald-50 border border-emerald-200" : "bg-amber-50 border border-amber-200"}`}>
                {cancelModal.preview.fee_free ? (
                  <>
                    <p className="text-sm font-extrabold text-emerald-700"><Glyph e="✅" /> Full Refund — {currencySymbol}{cancelModal.preview.total_amount?.toFixed(2)}</p>
                    <p className="text-xs text-emerald-600 mt-1">You're cancelling more than 1 hour in advance. No cancellation fee.</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-extrabold text-amber-800"><Glyph e="⚠️" /> Cancellation Fee Applies</p>
                    <div className="mt-2 space-y-1 text-xs text-amber-700">
                      <div className="flex justify-between"><span>Total paid</span><span>{currencySymbol}{cancelModal.preview.total_amount?.toFixed(2)}</span></div>
                      <div className="flex justify-between text-red-600"><span>Cancellation fee (under 1hr)</span><span>−{currencySymbol}{cancelModal.preview.cancellation_fee?.toFixed(2)}</span></div>
                      <div className="flex justify-between font-extrabold text-amber-900 border-t border-amber-300 pt-1 mt-1"><span>Refund</span><span>{currencySymbol}{cancelModal.preview.refund_amount?.toFixed(2)}</span></div>
                    </div>
                    <p className="text-[10px] text-amber-600 mt-2">Refund processed within 2–5 business days after cancellation.</p>
                  </>
                )}
              </div>
            )}

            <p className="text-[10px] text-gray-400 text-center mb-4">Note: this booking will be permanently cancelled — this can't be undone.</p>

            <div className="flex gap-3">
              <button onClick={() => setCancelModal(null)}
                className="flex-1 border border-gray-200 text-gray-600 font-semibold py-3 rounded-2xl text-sm hover:bg-gray-50 transition">
                Keep Booking
              </button>
              <button
                disabled={cancelLoading}
                onClick={async () => {
                  setCancelLoading(true);
                  try {
                    await api.cancelBooking(cancelModal.booking.id, cancelReason);
                    setMyBookings(prev => prev.map(b => b.id === cancelModal.booking.id
                      ? { ...b, status: "cancelled", assignment_status: "cancelled",
                          cancellation_fee: cancelModal.preview?.cancellation_fee ?? 0,
                          refund_amount: cancelModal.preview?.refund_amount ?? 0,
                          refund_status: "pending", cancelled_by: "customer" }
                      : b));
                    showToast("Booking cancelled. Refund will be processed within 2–5 days.", "success");
                    setCancelModal(null);
                  } catch (e) { showToast(e.message || "Cancellation failed", "error"); }
                  setCancelLoading(false);
                }}
                className="flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-bold py-3 rounded-2xl text-sm transition">
                {cancelLoading ? "Cancelling…" : "Yes, Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-app chat with provider */}
      {chatBooking && (
        <ChatModal
          booking={chatBooking}
          currentUserId={session.id}
          onClose={() => setChatBooking(null)}
        />
      )}

      {/* WhatsApp support chat */}
      <WhatsAppFAB role="customer" />
    </div>
  );
}
