// Author: Sai Kolanupaka
/**
 * One icon system for the whole app (Lucide line icons).
 *
 *   <Icon name="grooming" />                       inline, inherits text colour
 *   <IconTile name="vet" tone="emerald" />         icon on a soft rounded tile
 *
 * Names describe meaning, not drawings, so the same thing looks the same on
 * every screen. Add new meanings to ICONS rather than importing Lucide directly.
 */
import {
  AlarmClock, Square, Timer,
  Award, BadgeCheck, Ban, Banknote, Bath, BedDouble, Beef, Bell,
  Bird, Bookmark, Brain, Briefcase, Brush, Bug, Cake, CalendarDays,
  Camera, Car, Cat, ChartColumn, Check, ChevronRight, CircleCheck, CircleDot,
  CircleX, ClipboardList, Clock, Coins, Compass, CreditCard, Crown, Database,
  Dog, Fish, Flag, Footprints, Gem, Gift, Globe, GraduationCap,
  Hand, Handshake, Hash, Hourglass, House, IdCard, Info, KeyRound,
  Landmark, Lightbulb, Link, Lock, LogOut, Mail, MailOpen, Mailbox,
  Map, MapPin, Pause, Medal, Megaphone, MessageCircle, Moon, Navigation, NotebookPen,
  Palette, PartyPopper, PawPrint, Pencil, Phone, Pill, Plus, Rabbit,
  Radio, RefreshCw, Repeat, Rocket, Satellite, Save, Scale, Scissors,
  Search, Settings, ShieldCheck, Siren, Smartphone, Smile, Sparkles, Star,
  Stethoscope, Syringe, Tag, Target, Ticket, Trash2, TrendingDown, TrendingUp,
  TriangleAlert, Trophy, Turtle, Upload, User, UserCog, Users, Wallet,
  Wrench, X, Zap,
} from "lucide-react";

export const ICONS = {
  // services
  paw: PawPrint, grooming: Scissors, training: GraduationCap, walking: Footprints,
  boarding: BedDouble, vet: Stethoscope, dog: Dog, cat: Cat, vaccine: Syringe,
  // roles
  owner: PawPrint, groomer: Scissors, trainer: GraduationCap, walker: Footprints,
  vetRole: Stethoscope, user: Users, users: Users, pro: Briefcase,
  // booking and places
  calendar: CalendarDays, clock: Clock, location: MapPin, map: Map, navigate: Navigation,
  car: Car, home: House, search: Search, records: ClipboardList,
  // trust and money
  verified: BadgeCheck, shield: ShieldCheck, lock: Lock, id: IdCard, star: Star,
  rewards: Gift, credits: Coins, wallet: Wallet, card: CreditCard, trophy: Trophy,
  earnings: TrendingUp,
  // communication
  mail: Mail, phone: Phone, mobile: Smartphone, chat: MessageCircle, bell: Bell,
  web: Globe, camera: Camera,
  // status
  success: CircleCheck, error: CircleX, warning: TriangleAlert, pending: Hourglass,
  check: Check, celebrate: PartyPopper, tip: Lightbulb,
  // actions
  signIn: KeyRound, signOut: LogOut, edit: Pencil, delete: Trash2, close: X,
  refresh: RefreshCw, next: ChevronRight,
};

export function Icon({ name, size = 20, strokeWidth = 2, className = "", label, ...rest }) {
  const Cmp = ICONS[name];
  if (!Cmp) {
    if (import.meta.env.DEV) console.warn(`[Icon] unknown name "${name}"`);
    return null;
  }
  // Decorative by default; pass `label` when the icon carries meaning on its own.
  return (
    <Cmp size={size} strokeWidth={strokeWidth} className={className}
      aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined} {...rest} />
  );
}

/* Tile colour pairs: soft background, strong icon. */
const TONES = {
  brand:   "bg-orange-50 text-orange-600 ring-orange-100",
  violet:  "bg-violet-50 text-violet-600 ring-violet-100",
  blue:    "bg-blue-50 text-blue-600 ring-blue-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  green:   "bg-green-50 text-green-600 ring-green-100",
  amber:   "bg-amber-50 text-amber-600 ring-amber-100",
  rose:    "bg-rose-50 text-rose-600 ring-rose-100",
  slate:   "bg-slate-100 text-slate-600 ring-slate-200",
  solid:   "bg-gradient-to-br from-orange-500 to-orange-600 text-white ring-orange-200",
  glass:   "bg-white/10 text-orange-300 ring-white/15",
};

const TILE = { sm: ["w-9 h-9 rounded-lg", 18], md: ["w-11 h-11 rounded-xl", 22], lg: ["w-14 h-14 rounded-2xl", 28] };

export function IconTile({ name, tone = "brand", size = "md", className = "" }) {
  const [box, px] = TILE[size] || TILE.md;
  return (
    <div className={`${box} ${TONES[tone] || TONES.brand} ring-1 flex items-center justify-center shrink-0 ${className}`}>
      <Icon name={name} size={px} strokeWidth={1.9} />
    </div>
  );
}

/* ── Emoji → icon ─────────────────────────────────────────────────
 * Service, plan and pet data (some of it from the backend catalogue) still
 * carries emoji. <Glyph e={item.icon} /> draws the matching line icon, sized
 * to the surrounding text, and falls back to the original character for
 * anything unmapped (mood faces in ratings are kept on purpose).
 */
const EMOJI = {
  "✅": CircleCheck,
  "❌": CircleX,
  "⚠️": TriangleAlert,
  "🐾": PawPrint,
  "📅": CalendarDays,
  "🏠": House,
  "🏥": Stethoscope,
  "✂️": Scissors,
  "📍": MapPin,
  "🐕‍🦺": GraduationCap,
  "🦮": Footprints,
  "👤": User,
  "📋": ClipboardList,
  "💉": Syringe,
  "🔍": Search,
  "🚗": Car,
  "🗑️": Trash2,
  "🐕": Dog,
  "🗺️": Map,
  "⭐": Star,
  "🎁": Gift,
  "🔄": RefreshCw,
  "🎉": PartyPopper,
  "📧": Mail,
  "💳": CreditCard,
  "👥": Users,
  "🏆": Trophy,
  "💡": Lightbulb,
  "🪪": IdCard,
  "🔒": Lock,
  "🚪": LogOut,
  "✏️": Pencil,
  "📱": Smartphone,
  "💰": Wallet,
  "🟢": CircleDot,
  "💬": MessageCircle,
  "📷": Camera,
  "🔔": Bell,
  "🛡️": ShieldCheck,
  "⚕️": Stethoscope,
  "💼": Briefcase,
  "🔧": Wrench,
  "📈": TrendingUp,
  "🗄️": Database,
  "📞": Phone,
  "🎟️": Ticket,
  "🎯": Target,
  "🐈": Cat,
  "💸": Banknote,
  "📤": Upload,
  "🛁": Bath,
  "✨": Sparkles,
  "👑": Crown,
  "🐶": Dog,
  "🩺": Stethoscope,
  "💎": Gem,
  "⚙️": Settings,
  "🕐": Clock,
  "🔁": Repeat,
  "👋": Hand,
  "⚖️": Scale,
  "➕": Plus,
  "📸": Camera,
  "🔗": Link,
  "📝": NotebookPen,
  "🐦": Bird,
  "🐇": Rabbit,
  "📭": MailOpen,
  "🚫": Ban,
  "🥇": Medal,
  "🏦": Landmark,
  "📊": ChartColumn,
  "📡": Radio,
  "🧑‍💼": UserCog,
  "📉": TrendingDown,
  "🧹": Brush,
  "🍖": Beef,
  "💆": Sparkles,
  "💅": Sparkles,
  "🧠": Brain,
  "⚡": Zap,
  "🎓": GraduationCap,
  "🌙": Moon,
  "💊": Pill,
  "🦷": Smile,
  "☝️": Info,
  "🎂": Cake,
  "🎨": Palette,
  "🔖": Bookmark,
  "🚀": Rocket,
  "🐹": Rabbit,
  "🦎": Turtle,
  "🐟": Fish,
  "🦜": Bird,
  "🔢": Hash,
  "🗣️": Megaphone,
  "🎖️": Award,
  "🌍": Globe,
  "🏁": Flag,
  "🏷": Tag,
  "🧭": Compass,
  "🎫": Ticket,
  "🥈": Medal,
  "🥉": Medal,
  "🚨": Siren,
  "🔑": KeyRound,
  "📬": Mailbox,
  "💾": Save,
  "🪱": Bug,
  "🦟": Bug,
  "📮": Mailbox,
  "👨": User,
  "🔐": Lock,
  "🛰️": Satellite,
  "🌐": Globe,
  "🤝": Handshake,
  "✉️": Mail,
  "⏳": Hourglass,
  "⏸": Pause,
  "⏸️": Pause,
  "⏰": AlarmClock,
  "⏱": Timer,
  "⏱️": Timer,
  "⏹": Square,
  "⏹️": Square,
};

const strip = (e) => (typeof e === "string" ? e.replace(/\uFE0F/g, "") : e);
const EMOJI_N = Object.fromEntries(Object.entries(EMOJI).map(([k, v]) => [strip(k), v]));

export function Glyph({ e, size = "1.15em", strokeWidth = 2, className = "" }) {
  const Cmp = EMOJI_N[strip(e)];
  if (!Cmp) return e ? <span className={className}>{e}</span> : null;
  return <Cmp size={size} strokeWidth={strokeWidth} aria-hidden="true"
    className={`inline-block shrink-0 align-[-0.18em] ${className}`} />;
}
