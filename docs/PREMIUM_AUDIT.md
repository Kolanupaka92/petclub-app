# PETclub premium audit — 2026-11-29

Author: Sai Kolanupaka

Goal: the app should feel like a top-tier pet-care product. This lists where it
falls short today, ranked by what customers notice first, with a fix plan.

**Method:** live app (app.mypetclub.app) on a 375px phone and on desktop,
browser timing and accessibility checks, and a code review of the signed-in
screens (owner, professional, admin), which need a test login to view live.

## Already good

- Fast first load: 187 KB of JavaScript, page ready in under 0.1 s. The 1.8 MB
  map library only loads when a map is shown.
- Strong landing page on desktop: clear headline, live-map mock-up, trust section.
- Security headers, backups, secrets and error logging are in place (done this week).

## P0 — blocks a premium experience

| # | Finding | Evidence | Fix |
|---|---|---|---|
| 1 | **Customers cannot pay in the app.** Card and UPI payments are built but switched off. | Production has no Stripe or Razorpay keys; the app shows "In-app payments coming soon — pay at service". | Needs your Stripe (US) and Razorpay (India) merchant accounts. Then: keys in Secret Manager, test-mode run, go live. |
| 2 | **No receipts or invoices.** | No receipt or invoice screen, email or PDF anywhere in the app. | Emailed receipt after payment, plus a receipt view and download on each booking. |
| 3 | **No way to delete an account in the app.** | No delete-account screen. Apple and Google require it for store listing; privacy law expects it. | Settings → Delete account, with confirmation. Needs a new self-service API; today only admins can delete users (`DELETE /api/admin/users/:id`). |
| 4 | **Sign-in is not accessible.** | Phone and email fields have no labels (a screen reader reads "9876543210"). The country picker has no name. 26 clickable areas on the landing page are plain boxes, not buttons, so keyboards cannot reach them. | Proper labels, real buttons, visible focus states. |

## P1 — look and feel

| # | Finding | Evidence | Fix |
|---|---|---|---|
| 5 | **Emoji used as icons everywhere.** | 818 emoji in the app code (✂️ 🏥 🔑 💰 …). Rendering differs by phone, and it reads as a prototype. | One icon set (e.g. Lucide) in brand colours. |
| 6 | **Customers see 5 professional sign-up options before they can book.** | The welcome screen lists Pet Owner, Groomer, Trainer, Vet, Walker… under "Create account". | Customer screen: Sign in / Get started. Professionals get a separate "Join as a pro" entry. |
| 7 | **Browser pop-ups for important actions.** | 9 places use the browser's own alert/confirm/prompt boxes (pro dashboard, admin, shared UI). | Branded confirmation dialogs. |
| 8 | ~~Main content slow for Google~~ — **not an issue.** | The first 4.6 s reading came from a background browser pane. Clean Chrome: 0.3–0.5 s desktop, ~1 s on a throttled phone (good is under 2.5 s). | None. |
| 9 | **Copy that over-promises.** | "Filter by rating, availability, and specialty" — the app matches automatically and has no filters. The 70/30 card spoke to pros on the customer page. | Fixed: matching wording; 70/30 reframed as a customer benefit. |
| 10 | **Two styling systems mixed.** | 367 inline style blocks alongside Tailwind classes. Spacing, radius and colours drift between screens. | Shared design tokens and components (buttons, cards, inputs, sheets). |
| 11 | **Very large screen files.** | `PetclubApp.jsx` 2,713 lines, `AdminDashboard.jsx` 2,253, `ProDashboard.jsx` 1,371. | Split by screen. Not visible to users, but it makes every polish change slower and riskier. |

## P2 — premium extras

| # | Finding | Fix |
|---|---|---|
| 12 | Loading skeletons in only a few places; other screens show text or jump. | Skeletons on every list and dashboard. |
| 13 | English only, while serving India and the US. | Hindi (and later Spanish) for customer screens. |
| 14 | No automated tests for signed-in flows (35 of 55 browser tests need a login). | Test accounts on a separate test database, then run the full suite on every release. |

## Fix plan

| Batch | Contents | Needs from you |
|---|---|---|
| 1 | #4 accessibility, #6 welcome screen, #7 dialogs, #8 hero speed, #9 copy | Nothing |
| 2 | #5 icon set, #10 design tokens and shared components | Approve the look on a preview |
| 3 | #2 receipts, #3 delete account | Nothing |
| 4 | #1 payments | Stripe and Razorpay accounts and keys |
| 5 | #11 split large files, #12 skeletons, #14 signed-in tests | A test login setup |

Each batch is tested and shown to you before it ships.
