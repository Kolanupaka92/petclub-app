// Author: Sai Kolanupaka
/**
 * Signed-in screen check with sample data.
 *
 * Opens every customer, professional and admin screen in Chrome with a fake
 * session. Every API request is answered locally with fixture data, and
 * third-party hosts are blocked, so nothing reaches production.
 * Clock and animations are frozen so screenshots are repeatable.
 *
 *   VITE_API_URL=https://api.mypetclub.app/api npx vite --port 5174   # in one terminal
 *   node scripts/screens.mjs shots/before        # capture
 *   node scripts/screens.mjs shots/after shots/before   # capture and compare
 *   SCREENS_DELAY=4000 node scripts/screens.mjs shots/loading  # loading states (slow API)
 *
 * Exits non-zero on a runtime error, an error screen, or (when comparing) any
 * screen whose pixels changed.
 */
import { chromium, devices } from "@playwright/test";
import fs from "fs";
import path from "path";

const BASE = process.env.SCREENS_URL || "http://localhost:5174";
const OUT = process.argv[2] || "shots/latest";
const COMPARE = process.argv[3];
const DELAY = Number(process.env.SCREENS_DELAY || 0); // slow every API reply to capture loading states
const NOW = new Date("2026-11-29T09:30:00Z").getTime();
const iso = d => new Date(NOW + d * 864e5).toISOString();

const B = (id, type, st, ast, d) => ({
  id, service_type: type, status: st, assignment_status: ast, scheduled_at: iso(d),
  booking_date: iso(d).slice(0, 10), booking_time: "10:00", service_name: "Essential Bath+",
  total_amount: 900, amount: 900, currency: "INR", pet_name: "Bruno", pet_id: "p1",
  professional_name: "Asha K", customer_name: "Ravi K", address: "12 MG Road, Bengaluru",
  created_at: iso(-3), payout_status: "pending", region: "IN",
});
const bookings = [B("b1", "Groomer", "confirmed", "on_the_way", 0), B("b2", "Trainer", "pending", "searching", 2),
  B("b3", "Vet", "completed", "completed", -5), B("b4", "Walker", "cancelled", "cancelled", -9)];
const user = { id: "u1", name: "Ravi Kumar", phone: "+919876543210", email: "ravi@example.com", city: "Bengaluru", loyalty_points: 420, credits: 420 };
const fixture = role => ({
  success: true, user: { ...user, role },
  profile: { id: "pp1", name: "Asha K", sub_role: "Groomer", verification_status: "approved", is_verified: true, bio: "Certified groomer, 6 years",
    rating: 4.8, city: "Bengaluru", services: ["Essential Bath+"], is_available: true, phone: "+919800000000", email: "asha@example.com" },
  bookings,
  pets: [{ id: "p1", name: "Bruno", species: "dog", breed: "Labrador", age: 3, size: "Large", vaccinations: [] },
         { id: "p2", name: "Misty", species: "cat", breed: "Persian", age: 2, size: "Cat" }],
  notifications: [{ id: "n1", title: "Groomer on the way", body: "Asha is 10 min away", created_at: iso(0), read: false }], unread: 1,
  plans: [{ id: "pl1", name: "PETclub Care", price: 499, price_usd: 9, interval: "month", features: ["1 bath / month", "Priority matching"] }],
  subscription: null, ratings: [], records: [],
  users: [{ ...user, id: "u2", role: "customer" }, { ...user, id: "u3", name: "Asha K", role: "Groomer", verification_status: "verified" }],
  pending: [{ id: "u4", user_id: "u4", name: "Kiran P", sub_role: "Trainer", city: "Pune", created_at: iso(-1), users: { name: "Kiran P", phone: "+919811111111" } }],
  stats: { users: 42, verified_pros: 9, bookings: 120, revenue: 54000 },
  earnings: { total: 12000, paid: 8000, pending: 4000, bookings },
  payouts: [{ prof_id: "pp1", name: "Asha K", pending: 4000, paid: 8000, bookings: 12 }],
  leaderboard: [], transactions: [], balance: 420, points: 420, services: [], catalog: [], professionals: [], status: "ok", db: "ok",
});

const SCREENS = [
  // [label, session role, extra session fields, tabs, desktop?]
  ["customer", "customer", {}, ["Home", "Bookings", "Plans", "My Pets", "Bruno", "Profile"], false],
  ["customer-desk", "customer", {}, ["Home", "Bookings", "My Pets", "Profile"], true],
  ["pro", "professional", { subRole: "Groomer" }, ["Home", "Requests", "Bookings", "Earnings", "Profile"], false],
  ["pro-desk", "professional", { subRole: "Groomer" }, ["Home", "Requests", "Bookings", "Earnings", "Profile"], true],
  ["pending", "professional", { subRole: "Trainer", verificationStatus: "pending" }, ["Waiting"], false],
  ["admin", "admin", {}, ["Overview", "Verify", "Users", "Bookings"], false],
  ["admin-desk", "admin", {}, ["Overview", "Live", "Verify", "Users", "Bookings", "Reports", "Loyalty", "Payouts", "DB"], true],
];

fs.mkdirSync(OUT, { recursive: true });
const problems = [];
const browser = await chromium.launch({ channel: "chrome" });
for (const [label, role, extra, tabs, desktop] of SCREENS.filter(s => !process.env.SCREENS_ONLY || process.env.SCREENS_ONLY.split(",").includes(s[0]))) {
  const ctx = await browser.newContext(desktop ? { viewport: { width: 1366, height: 860 } } : { ...devices["iPhone 13"], deviceScaleFactor: 2 });
  await ctx.route(u => u.hostname === "api.mypetclub.app" || u.port === "5000",
    async r => {
      if (DELAY) await new Promise(res => setTimeout(res, DELAY));
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fixture(role)) }).catch(() => {});
    });
  await ctx.route(u => !["localhost", "127.0.0.1"].includes(u.hostname) && u.hostname !== "api.mypetclub.app", r => r.abort());
  await ctx.addInitScript(s => localStorage.setItem("petclub_session", JSON.stringify(s)),
    { phone: "+919876543210", email: "ravi@example.com", name: role === "customer" ? "Ravi Kumar" : "Asha K", role, verificationStatus: "approved", ...extra });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  process.stdout.write(`${label} `);
  await page.clock.setFixedTime(NOW);
  page.on("pageerror", e => problems.push(`${label}: ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::|ERR_/.test(m.text())) problems.push(`${label} console: ${m.text().slice(0, 200)}`); });
  await page.goto(BASE + "/", { waitUntil: "load" });
  if (!DELAY) await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
  await page.waitForTimeout(1200);
  for (const t of (DELAY ? tabs.slice(0, 1) : tabs)) {
    const btn = page.locator(`button:has-text("${t}")`).last();
    if (await btn.count()) { await btn.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(700); }
    await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll("*").forEach(e => { if (e.scrollLeft) e.scrollLeft = 0; }); });
    if (await page.locator("text=Something went wrong").count()) problems.push(`${label}/${t}: error screen`);
    await page.screenshot({ timeout: 20000, path: path.join(OUT, `${label}-${t.replace(/\W+/g, "").toLowerCase()}.png`), fullPage: desktop || process.env.SCREENS_FULL === "1" });
  }
  await ctx.close();
}
await browser.close();

if (COMPARE) {
  // Pixel comparison: ignores anti-aliasing noise, flags real visual changes.
  const br = await chromium.launch({ channel: "chrome" });
  const pg = await br.newPage();
  const uri = f => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  for (const f of fs.readdirSync(COMPARE).filter(f => f.endsWith(".png"))) {
    const a = path.join(COMPARE, f), b = path.join(OUT, f);
    if (!fs.existsSync(b)) { problems.push(`missing screen: ${f}`); continue; }
    const r = await pg.evaluate(async ([x, y]) => {
      const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = src; });
      const [i1, i2] = await Promise.all([load(x), load(y)]);
      if (i1.width !== i2.width || i1.height !== i2.height) return { size: true, n: -1 };
      const c = document.createElement("canvas"); c.width = i1.width; c.height = i1.height;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(i1, 0, 0); const d1 = g.getImageData(0, 0, c.width, c.height).data;
      g.clearRect(0, 0, c.width, c.height); g.drawImage(i2, 0, 0); const d2 = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0, y0 = -1;
      for (let i = 0; i < d1.length; i += 4)
        if (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2]) > 30) { n++; if (y0 < 0) y0 = Math.floor(i / 4 / c.width); }
      return { n, y0 };
    }, [uri(a), uri(b)]);
    if (r.size) problems.push(`changed size: ${f}`);
    else if (r.n > 40) problems.push(`changed: ${f} (${r.n} px, from y=${r.y0})`);
  }
  await br.close();
}
console.log(problems.length ? problems.join("\n") : `ok — ${fs.readdirSync(OUT).length} screens${COMPARE ? ", all identical" : ""}`);
process.exit(problems.length ? 1 : 0);
