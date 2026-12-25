import LanguageSwitcher from "../components/LanguageSwitcher";
import { useLanguage, type LanguageCode } from "../i18n";
import { dashboardTranslations } from "../i18n/dashboard";
import { createFileRoute } from "@tanstack/react-router";
import {
  BarChart3, Bell, Check, ChevronLeft, CircleHelp, ExternalLink, Eye, EyeOff, Image as ImageIcon, Mail, Sparkles, Download,
  LayoutDashboard, Link2, MessageCircle, Package, Pencil, Plus, Save, Settings2, ShoppingBag,
  Smartphone, Store, Trash2, Upload, Users, X, Zap, Truck, ShieldCheck, CheckCircle2, AlertCircle, Unplug, type LucideIcon
} from "lucide-react";
import { WILAYAS } from "@/lib/algeriaShipping";
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction, type RefObject, type FormEvent } from "react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  ensureStoreForUser,
  getSessionUser,
  loadChannels,
  loadSocialLinks,
  loadStoreVisitDaily,
  loadOrders,
  loadProducts,
  replaceProducts,
  saveClothingStockSettings,
  saveChannels,
  saveSocialLinks,
  saveDeliverySettings,
  saveMerchantBanner,
  saveStoreSettings,
  saveStoreMetaPixelId,
  saveStoreAppearance,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  resetPassword,
  storeToSettings,
  uploadMerchantLogo,
  uploadProductImage,
  type StoreRow,
  type OrderRow,
} from "@/lib/storeData";
import { isStorePro, PRICING } from "@/lib/pricing";
import { SHIPPING_PROVIDERS, connectShippingProvider, disconnectShippingProvider, loadShippingConnections, type ShippingConnection, type ShippingProviderId } from "@/lib/shippingIntegrations";
import { initMetaPixel, trackMetaEvent } from "@/lib/metaPixel";
import { UpgradeModal } from "@/components/UpgradeModal";
import { SocialIcon } from "@/components/SocialIcon";
import ProductRadar from "@/components/ProductRadar";
import DzairCopilot from "@/components/DzairCopilot";
import WholesaleDirectory from "@/components/WholesaleDirectory";
import { OrdersPanel } from "@/components/OrdersPanel";
import { setStoreOpen, saveWorkingHours } from "@/lib/storeData";

import heroHeadphones from "@/assets/hero-headphones.jpg";
import productCharger from "@/assets/product-charger.jpg";
import productEarbuds from "@/assets/product-earbuds.jpg";
import productWatch from "@/assets/product-watch.jpg";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [
    { name: "robots", content: "noindex, nofollow" },
    { title: "لوحة التاجر | دزاير ستور" },
    { name: "description", content: "أدر متجرك ومنتجاتك وطلباتك في لوحة التاجر من دزاير ستور." },
    { property: "og:title", content: "لوحة التاجر | دزاير ستور" },
    { property: "og:description", content: "إدارة المتجر والمنتجات والطلبات من مكان واحد." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Dashboard,
});

type Product = { id: string; name: string; category: string; fulfillmentType?: "physical" | "digital"; digitalDeliveryNote?: string; price: number; oldPrice?: number | null; badge: string; image: string; description: string; stock?: number | null; trackStock?: boolean; variants?: { id?: string; color?: string | null; pointure?: string | null; taille?: string | null; price: number; stock: number; is_active?: boolean }[] };
type StoreSettings = { name: string; whatsapp: string; announcement: string; heroTitle: string; heroEmphasis: string; heroDescription: string; contactTitle: string; contactEmphasis: string };
type ChannelState = Record<string, boolean>;
type DashboardCopy = (typeof dashboardTranslations)[LanguageCode];

const defaults: StoreSettings = {
  name: "دزاير ستور", whatsapp: "213555000000", announcement: "توصيل مجاني للطلبات فوق 15,000 دج",
  heroTitle: "الصوت،", heroEmphasis: "كما يجب أن يُسمع.", heroDescription: "هندسة صوتية دقيقة. هدوء بلا حدود. تصميم صُنع ليبقى.",
  contactTitle: "نحن أقرب", contactEmphasis: "مما تتخيّل.",
};
const defaultChannels: ChannelState = { WhatsApp: true, Facebook: false, Instagram: false, Messenger: false, Telegram: false, TikTok: false };

const defaultProducts: Product[] = [
  { id: "1", name: "سماعات Noir Pro", category: "صوتيات", description: "عزل نشط للضوضاء وصوت مكاني بتفاصيل استثنائية.", price: 24900, oldPrice: 28900, badge: "اختيارنا", image: heroHeadphones },
  { id: "2", name: "سماعات Aero Buds", category: "صوتيات", description: "صوت نقي، راحة طوال اليوم، وعلبة شحن صغيرة.", price: 8900, oldPrice: 10500, badge: "الأكثر طلباً", image: productEarbuds },
  { id: "3", name: "ساعة Mono S1", category: "أجهزة ذكية", description: "شاشة فائقة الوضوح ومتابعة متقدمة لنشاطك اليومي.", price: 14500, oldPrice: null, badge: "جديد", image: productWatch },
  { id: "4", name: "شاحن Flux 65W", category: "إكسسوارات", description: "طاقة سريعة بحجم صغير مع كابل مضفّر متين.", price: 3900, oldPrice: 4700, badge: "عرض", image: productCharger },
];

function Dashboard() {
  const language = useLanguage();
  const t = dashboardTranslations[language];
  useEffect(() => {
    document.title = language === "fr" ? "Tableau de bord | Dzair Store" : "لوحة التاجر | دزاير ستور";
  }, [language]);
  const [tab, setTab] = useState("overview");
  const [settings, setSettings] = useState(defaults);
  const [products, setProducts] = useState<Product[]>([]);
  const [channels, setChannels] = useState<ChannelState>(defaultChannels);
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({ Facebook: "", Instagram: "", Telegram: "", TikTok: "" });
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [notice, setNotice] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [store, setStore] = useState<StoreRow | null>(null);
  const [storeVisitDaily, setStoreVisitDaily] = useState<
    { visit_date: string; visit_count: number }[]
  >([]);
  // Full absolute URL so QR codes and share links open the real storefront
  // (relative "/?store=slug" only works inside the same browser tab).
  const storeUrl = store
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/?store=${encodeURIComponent(store.slug)}`
    : "/";
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [signupMailModal, setSignupMailModal] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [clothingMode, setClothingMode] = useState(false);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);

  const bootstrap = async () => {
    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        setNotice("أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY");
        setAuthReady(true);
        setLoading(false);
        return;
      }
      const user = await getSessionUser();
      if (!user) {
        setUserEmail(null);
        setStore(null);
        setAuthReady(true);
        setLoading(false);
        return;
      }
      setUserEmail(user.email ?? null);
      const st = await ensureStoreForUser(user.id, user.email);
      setStore(st);
      setClothingMode(Boolean((st as any).clothing_mode));
      setLowStockThreshold(Number((st as any).low_stock_threshold) || 5);
      setSettings({ ...defaults, ...storeToSettings(st) });
      const [prodsResult, channelsResult, socialResult, visitsResult] = await Promise.allSettled([
        loadProducts(st.id),
        loadChannels(st.id),
        loadSocialLinks(st.id),
        loadStoreVisitDaily(st.id),
      ]);

      if (prodsResult.status === "fulfilled") setProducts(prodsResult.value);
      else setNotice("تعذّر تحميل المنتجات: " + (prodsResult.reason?.message || prodsResult.reason || "خطأ غير معروف"));

      if (visitsResult.status === "fulfilled") setStoreVisitDaily(visitsResult.value);
      else console.warn("تعذّر تحميل نشاط المتجر:", visitsResult.reason);

      if (channelsResult.status === "fulfilled") setChannels({ ...defaultChannels, ...channelsResult.value });
      if (socialResult.status === "fulfilled") {
        setSocialLinks({ Facebook: "", Instagram: "", Telegram: "", TikTok: "", ...socialResult.value });
      } else {
        setSocialLinks({ Facebook: "", Instagram: "", Telegram: "", TikTok: "" });
        setNotice((prev) => prev || "قنوات التواصل تحتاج تشغيل SOCIAL_LINKS_MIGRATION_V2_7.sql مرة واحدة في Supabase.");
      }
      setAuthReady(true);
    } catch (e: any) {
      setAuthError(e?.message || String(e));
      setAuthReady(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    initMetaPixel();
    bootstrap();
    const { data: sub } = supabase.auth.onAuthStateChange(() => { bootstrap(); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const saveAll = async () => {
    if (!store) { setNotice("يجب تسجيل الدخول أولاً"); return; }
    try {
      setNotice("جاري الحفظ…");
      const results = await Promise.allSettled([
        saveStoreSettings(store.id, settings),
        (async () => {
          await saveChannels(store.id, channels);
          await saveSocialLinks(store.id, socialLinks);
        })(),
        saveClothingStockSettings(store.id, { clothing_mode: clothingMode, low_stock_threshold: lowStockThreshold }),
        replaceProducts(store.id, products),
      ]);
      const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (failed) {
        const message = failed.reason?.message || String(failed.reason || "خطأ غير معروف");
        setNotice("تم حفظ الأجزاء المتاحة، لكن هناك جزء يحتاج مراجعة: " + message);
        return;
      }
      setSaved(true);
      setNotice("تم حفظ ونشر التغييرات على المتجر");
      setTimeout(() => setSaved(false), 2200);
      setTimeout(() => setNotice(""), 2500);
    } catch (e: any) {
      setNotice((language === "fr" ? "Échec de l’enregistrement : " : "فشل الحفظ: ") + (e?.message || e));
    }
  };

  const visitCount = Number(store?.visit_count ?? 0);
  const subscriptionPlan = store?.plan === "pro_shipping" ? "Pro Delivery" : store?.plan === "pro" ? "Pro" : "Free";
  const subscriptionExpiresAt = store?.plan_expires_at ? new Date(store.plan_expires_at) : null;
  const subscriptionDaysLeft = subscriptionExpiresAt ? Math.max(0, Math.ceil((subscriptionExpiresAt.getTime() - Date.now()) / 86400000)) : 0;
  const subscriptionActive = isStorePro(store || {});
  const stats = useMemo(() => [
    [language === "fr" ? "Produits" : "المنتجات", products.length.toString(), language === "fr" ? "Dans le catalogue" : "في الكتالوج", Package],
    [language === "fr" ? "Visiteurs de la boutique" : "زوار المتجر", visitCount.toLocaleString(language === "fr" ? "fr-DZ" : "ar-DZ"), language === "fr" ? "Total des visites" : "إجمالي الزيارات", Users],
    [language === "fr" ? "Forfait" : "الخطة", (store?.plan === "pro_shipping" ? "Pro Delivery" : store?.plan === "pro" ? "Pro" : language === "fr" ? "Gratuit" : "مجاني"), language === "fr" ? "Votre abonnement" : "اشتراكك", ShoppingBag],
    [language === "fr" ? "WhatsApp" : "واتساب", store?.whatsapp ? (language === "fr" ? "Connecté" : "مربوط") : "—", language === "fr" ? "Numéro de la boutique" : "رقم المتجر", MessageCircle],
  ] as const, [products.length, visitCount, store?.plan, store?.whatsapp]);

  const updateProduct = (patch: Partial<Product>) => setEditing(v => v ? { ...v, ...patch } : v);
  const addProduct = (type: "physical" | "digital" = "physical") => {
    if (!isStorePro(store || {}) && products.length >= PRICING.free.productsLimit) {
      setNotice(`الخطة المجانية تسمح بـ ${PRICING.free.productsLimit} منتجات. رقِّ إلى Pro لإضافة المزيد.`);
      setShowUpgrade(true);
      setTimeout(() => setNotice(""), 3200);
      return;
    }
    setEditing({ id: crypto.randomUUID(), name: type === "digital" ? "منتج رقمي جديد" : "منتج جديد", category: type === "digital" ? "منتجات رقمية" : "عام", fulfillmentType: type, digitalDeliveryNote: "", description: "وصف المنتج", price: 0, oldPrice: null, badge: "جديد", image: productCharger });
  };
  const commitProduct = () => {
    if (!editing) return;
    setProducts(prev => prev.some(p => p.id === editing.id) ? prev.map(p => p.id === editing.id ? editing : p) : [...prev, editing]);
    setEditing(null); setNotice("تم تحديث المنتج (احفظ للنشر)"); setTimeout(() => setNotice(""), 1800);
  };
  const deleteProduct = (id: string) => setProducts(prev => prev.filter(p => p.id !== id));
  const [modalImageUploading, setModalImageUploading] = useState(false);
  const handleModalImageUpload = async (file: File) => {
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      setNotice("الصورة يجب أن تكون من نوع صورة وحجمها أقل من 5MB");
      return;
    }
    setModalImageUploading(true);
    try {
      const user = await getSessionUser();
      if (!user) throw new Error("سجّل الدخول");
      const url = await uploadProductImage(user.id, file);
      updateProduct({ image: url });
      setNotice("تم رفع الصورة");
      setTimeout(() => setNotice(""), 1500);
    } catch (e: any) {
      // Upload failed — fall back to a local preview so the editor still
      // shows something, but warn clearly that this preview will NOT be
      // saved (replaceProducts strips any un-uploaded data: image on save).
      const reader = new FileReader();
      reader.onload = () => updateProduct({ image: String(reader.result) });
      reader.readAsDataURL(file);
      setNotice("⚠️ فشل رفع الصورة، هذه معاينة محلية فقط ولن تُحفظ: " + (e?.message || ""));
    } finally {
      setModalImageUploading(false);
    }
  };
  const uploadImage = async (file: File, productId: string) => {
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      setNotice("الصورة يجب أن تكون من نوع صورة وحجمها أقل من 5MB");
      return;
    }
    try {
      const user = await getSessionUser();
      if (!user) throw new Error("سجّل الدخول");
      const url = await uploadProductImage(user.id, file);
      setProducts(prev => prev.map(p => p.id === productId ? { ...p, image: url } : p));
      setNotice("تم رفع الصورة — احفظ التغييرات");
    } catch (e: any) {
      const reader = new FileReader();
      reader.onload = () => setProducts(prev => prev.map(p => p.id === productId ? { ...p, image: String(reader.result) } : p));
      reader.readAsDataURL(file);
      setNotice("معاينة محلية: " + (e?.message || ""));
    }
  };

  const handleGoogle = async () => {
    setAuthBusy(true);
    setAuthError("");
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setAuthError(err?.message || String(err));
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async () => {
    setAuthBusy(true);
    setAuthError("");
    try {
      if (!email.trim()) {
        setAuthError("اكتب بريدك الإلكتروني أولاً");
        return;
      }
      await resetPassword(email.trim());
      setAuthError("تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.");
    } catch (err: any) {
      setAuthError(err?.message || String(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      if (authMode === "login") {
        await signIn(email.trim(), password);
        await bootstrap();
        return;
      }
      if (password !== password2) {
        setAuthError("كلمتا المرور غير متطابقتين");
        return;
      }
      if (password.length < 6) {
        setAuthError("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
        return;
      }
      const data = await signUp(email.trim(), password);
      trackMetaEvent("CompleteRegistration", { content_name: "Dzair Store merchant signup" });
      // إن تطلّب تأكيد البريد: لا جلسة فورية
      const needsConfirm = !data.session;
      if (needsConfirm) {
        setSignupMailModal(true);
        setAuthMode("login");
        setPassword("");
        setPassword2("");
        return;
      }
      await bootstrap();
    } catch (err: any) {
      setAuthError(err?.message || String(err));
    } finally {
      setAuthBusy(false);
    }
  };

  if (loading || !authReady) {
    return (<main dir="rtl" className="min-h-screen grid place-items-center bg-[#091410] text-white"><p>{t.loading}</p></main>);
  }

  if (!userEmail) {
    const fr = language === "fr";
    return (
      <main dir={fr ? "ltr" : "rtl"} className="merchant-auth">
        <header className="merchant-auth-topbar">
          <a className="merchant-auth-brand" href="/">
            <span className="merchant-auth-brand-mark" aria-hidden="true">
              <ShoppingBag size={18} />
            </span>
            <span>
              <strong>Dzair Store</strong>
              <small>{fr ? "Espace commerçant" : "مساحة التاجر"}</small>
            </span>
          </a>
          <LanguageSwitcher />
        </header>
        {signupMailModal && (
          <div className="auth-mail-overlay" role="dialog" aria-modal="true">
            <div className="auth-mail-card">
              <div className="auth-mail-icon"><Mail size={28} /></div>
              <h2>{t.accountCreated}</h2>
              <p>
                {fr ? "Nous avons envoyé un lien de confirmation à votre e-mail :" : "أرسلنا رابط تأكيد إلى بريدك:"}
                <br />
                <strong dir="ltr">{email}</strong>
              </p>
              <p className="auth-mail-hint">
                {fr ? (
                  <>Ouvrez votre boîte mail et cliquez sur le lien pour activer votre compte. Vous serez ensuite redirigé vers le <b>Tableau de bord</b> où votre boutique prend forme.</>
                ) : (
                  <>افتح البريد واضغط الرابط لتفعيل الحساب. بعدها ستُعاد مباشرة إلى <b>لوحة التحكم</b> حيث يُجهَّز متجرك.</>
                )}
              </p>
              <button type="button" className="auth-mail-btn" onClick={() => setSignupMailModal(false)}>
                {fr ? "Compris, je vérifie mes e-mails" : "حسناً، سأتحقق من بريدي"}
              </button>
            </div>
          </div>
        )}
        <form onSubmit={handleAuth} className="merchant-auth-form">
          <div>
            <p className="merchant-auth-kicker">DZAIR STORE / {t.merchantSpace}</p>
            <h1>{authMode === "login" ? (fr ? "Ravi de vous revoir." : "أهلاً بعودتك.") : (fr ? "Créez votre boutique." : "ابدأ حكاية متجرك.")}</h1>
            <p className="merchant-auth-subtitle">{authMode === "login" ? (fr ? "Connectez-vous pour gérer votre boutique et vos commandes." : "ادخل لإدارة متجرك وطلباتك.") : (fr ? "Créez votre compte et commencez à configurer votre boutique." : "أنشئ حسابك وابدأ بتجهيز متجرك.")}</p>
          </div>
          <label className="block text-sm">{fr ? "Adresse e-mail" : "البريد الإلكتروني"}
            <input
              dir="ltr"
              className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2"
              type="email"
              required
              autoComplete="email"
              placeholder={fr ? "merchant@example.com" : "merchant@example.com"}
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </label>
          <label className="block text-sm">{fr ? "Mot de passe" : "كلمة المرور"}
            <div className="auth-pass-wrap">
              <input
                dir="ltr"
                className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 pe-11"
                type={showPass ? "text" : "password"}
                required
                minLength={6}
                placeholder="••••••••"
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
              <button type="button" className="auth-eye" onClick={() => setShowPass(v => !v)} aria-label={showPass ? (fr ? "Masquer" : "إخفاء") : (fr ? "Afficher" : "إظهار")}>
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          {authMode === "signup" && (
            <label className="block text-sm">{fr ? "Confirmer le mot de passe" : "تأكيد كلمة المرور"}
              <div className="auth-pass-wrap">
                <input
                  dir="ltr"
                  className="mt-1 w-full rounded-xl bg-black/30 border border-white/10 px-3 py-2 pe-11"
                  type={showPass2 ? "text" : "password"}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  value={password2}
                  onChange={e => setPassword2(e.target.value)}
                />
                <button type="button" className="auth-eye" onClick={() => setShowPass2(v => !v)} aria-label={showPass2 ? (fr ? "Masquer" : "إخفاء") : (fr ? "Afficher" : "إظهار")}>
                  {showPass2 ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          )}
          {authError && <p className="text-sm text-red-500">{authError}</p>}

          {authMode === "login" && (
            <button
              type="button"
              disabled={authBusy}
              className="merchant-auth-forgot"
              onClick={handleResetPassword}
            >
              {fr ? "Mot de passe oublié ?" : "نسيت كلمة المرور؟"}
            </button>
          )}

          <button type="submit" disabled={authBusy} className="merchant-auth-submit">
            {authBusy ? (fr ? "Chargement…" : "جاري…") : authMode === "login" ? (fr ? "Connexion" : "دخول") : (fr ? "Créer un compte" : "تسجيل")}
          </button>

          <div className="merchant-auth-divider">
            <span>{fr ? "ou" : "أو"}</span>
          </div>

          <button
            type="button"
            disabled={authBusy}
            className="merchant-auth-google"
            onClick={handleGoogle}
          >
            <img src="/google.svg" alt="" aria-hidden="true" />
            <span>{authMode === "login" ? (fr ? "Continuer avec Google" : "المتابعة باستخدام Google") : (fr ? "S’inscrire avec Google" : "التسجيل باستخدام Google")}</span>
          </button>

          <button type="button" className="merchant-auth-switch" onClick={() => { setAuthMode(m => m === "login" ? "signup" : "login"); setAuthError(""); setPassword2(""); }}>
            {authMode === "login" ? (fr ? "Vous n’avez pas de compte ? Inscrivez-vous" : "ليس لديك حساب؟ سجّل") : (fr ? "Vous avez déjà un compte ? Connectez-vous" : "لديك حساب؟ ادخل")}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main dir={language === "fr" ? "ltr" : "rtl"} className="ab-dashboard">
      <aside className="ab-sidebar">
        <a className="ab-logo" href={storeUrl} title="فتح المتجر"><img src="/logo-ab.png" alt="Dzair Store" className="ab-logo-img" /><div><b>DZAIR STORE</b><small>{t.dashboard}</small></div></a>
        <div className="ab-store-pill"><span className="online-dot"/><div><b>{settings.name}</b><small>{t.storeConnected}</small></div><ChevronLeft size={15}/></div>
        <nav>
          <NavItem icon={LayoutDashboard} label={t.overview} active={tab === "overview"} onClick={() => setTab("overview")} />
          <NavItem icon={ShoppingBag} label={t.orders} active={tab === "orders"} onClick={() => setTab("orders")} />
          <NavItem icon={Store} label={t.storeInfo} active={tab === "store"} onClick={() => setTab("store")} />
          <NavItem icon={Zap} label={language === "fr" ? "Marketing & analyses" : "📊 التحليلات والتسويق"} active={tab === "marketing"} onClick={() => setTab("marketing")} />
          <NavItem icon={BarChart3} label={language === "fr" ? "DZ SPY · Intelligence marché" : "DZ SPY · ذكاء السوق"} active={tab === "product-radar"} onClick={() => setTab("product-radar")} />
          <NavItem icon={Sparkles} label={language === "fr" ? "Dzair Copilot" : "المساعد الذكي"} active={tab === "copilot"} onClick={() => setTab("copilot")} />
          <NavItem icon={Download} label={language === "fr" ? "Produits numériques" : "المنتجات الرقمية"} active={tab === "digital-products"} onClick={() => setTab("digital-products")} />
          <NavItem icon={Store} label={language === "fr" ? "Fournisseurs en gros" : "تجار الجملة"} active={tab === "wholesale"} onClick={() => setTab("wholesale")} />
          <NavItem icon={Package} label={t.products} active={tab === "products"} onClick={() => setTab("products")} />
          <NavItem icon={ImageIcon} label={t.media} active={tab === "media"} onClick={() => setTab("media")} />
          <NavItem icon={Pencil} label={language === "fr" ? "Textes de la boutique" : "نصوص الواجهة"} active={tab === "homepage"} onClick={() => setTab("homepage")} />
          <NavItem icon={Zap} label={t.social} active={tab === "channels"} onClick={() => setTab("channels")} />
        </nav>
        <div className="ab-sidebar-bottom"><NavItem icon={Settings2} label={t.settings} active={tab === "settings"} onClick={() => setTab("settings")} /><NavItem icon={CircleHelp} label={t.help} active={false} onClick={() => setNotice(language === "fr" ? "Le centre d’aide est en cours de connexion." : "مركز المساعدة قيد الربط")} /></div>
      </aside>

      <section className="ab-main">
        <header className="ab-topbar"><div><span className="ab-kicker">{t.controlCenter}</span><h1>{tabTitle(tab, language)}</h1></div><div className="ab-actions"><LanguageSwitcher /><button className="icon-btn"><Bell size={18}/><i/></button><button className="preview-btn" onClick={() => window.open(storeUrl, "_blank")}><Eye size={17}/> {t.storePreview} <ExternalLink size={14}/></button><a className="store-link-btn" href={storeUrl}><Store size={16}/> {t.visitStore}</a><button className="save-btn" onClick={saveAll}>{saved ? <Check size={17}/> : <Save size={17}/>} {saved ? t.saved : t.saveChanges}</button>
          <button className="preview-btn" type="button" onClick={async () => { await signOut(); setUserEmail(null); setStore(null); }}>{t.logout}</button>
        </div></header>
        <div style={{padding:"6px 18px",fontSize:12,opacity:.75}}>{language === "fr" ? "Compte" : "حساب"}: {userEmail}{store ? ` · ${store.name} (${store.slug})` : ""}</div>

        {notice && <div className="ab-toast"><Check size={16}/> {notice}</div>}

        {!isStorePro(store || {}) && (
          <div className="plan-banner free">
            <div className="plan-banner-text">
              <b>{language === "fr" ? "Votre forfait : Gratuit" : "خطتك: مجاني"}</b>
              <p>{language === "fr" ? "Logo Dzair Store visible · limite de 5 produits · passez à Pro pour retirer le logo ou à Pro Delivery pour la livraison et le suivi." : "شعار Dzair Store ظاهر · حد 5 منتجات · اختر بين Pro لإزالة الشعار ووضع شعارك أو Pro Delivery لإضافة الشحن والتتبع"}</p>
            </div>
            <button type="button" className="plan-upgrade-btn" onClick={() => setShowUpgrade(true)}>{language === "fr" ? "Choisissez votre forfait · Pro ou Pro Delivery" : "اختَر باقتك · Pro أو Pro Delivery"}</button>
          </div>
        )}
        {isStorePro(store || {}) && (
          <div className="plan-banner pro">
            <div className="plan-banner-text">
              <b>{language === "fr" ? "Pro activé ✨" : "Pro مفعّل ✨"}</b>
              <p>{language === "fr" ? "Le logo de la plateforme est masqué · ajoutez le logo de votre boutique dans les paramètres." : "شعار المنصة مخفي · ارفع شعار متجرك من الإعدادات"}</p>
              {store?.plan !== "pro_shipping" && (
                <button type="button" className="plan-upgrade-btn" onClick={() => setShowUpgrade(true)}>{language === "fr" ? "Passer à Pro Delivery · 3 900 DZD" : "ترقية إلى Pro Delivery · 3,900 دج"}</button>
              )}
            </div>
          </div>
        )}

        {tab === "overview" && (
  <Overview
    stats={stats}
    storeVisitDaily={storeVisitDaily}
    setTab={setTab}
    storeUrl={storeUrl}
    subscriptionPlan={subscriptionPlan}
    subscriptionActive={subscriptionActive}
    subscriptionDaysLeft={subscriptionDaysLeft}
    subscriptionExpiresAt={subscriptionExpiresAt}
    language={language}
    t={t}
    setShowUpgrade={setShowUpgrade}
  />
)}
        {tab === "orders" && store && (
          <OrdersPanel storeId={store.id} whatsapp={settings.whatsapp || store.whatsapp || ""} language={language} />
        )}
        {tab === "store" && (
          <>
            <StorePanel
  settings={settings}
  setSettings={setSettings}
  store={store}
  onStoreUpdate={(patch) => setStore(s => s ? { ...s, ...patch } : s)}
  clothingMode={clothingMode}
  setClothingMode={setClothingMode}
  lowStockThreshold={lowStockThreshold}
  setLowStockThreshold={setLowStockThreshold}
  t={t}
  language={language}
/>
            {store && (
              <div className="qr-box" style={{margin:"12px 16px"}}>
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(storeUrl)}`}
                  alt={language === "fr" ? "QR de la boutique" : "QR المتجر"}
                  width={180}
                  height={180}
                />
                <div>
                  <b>{language === "fr" ? "QR de votre boutique" : "QR متجرك"}</b>
                  <p>{language === "fr" ? "Imprimez-le sur la porte ou la table — vos clients scannent et accèdent directement à la boutique." : "اطبعه على الباب أو الطاولة — الزبون يمسح ويدخل مباشرة."}</p>
                  <p
                    className="qr-full-url"
                    style={{
                      marginTop: 10,
                      fontSize: 12,
                      wordBreak: "break-all",
                      direction: "ltr",
                      textAlign: "left",
                      opacity: 0.9,
                      background: "rgba(0,0,0,.25)",
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: "1px solid rgba(255,255,255,.1)",
                    }}
                    title={storeUrl}
                  >
                    {storeUrl}
                  </p>
                  <button
                    type="button"
                    className="ghost-btn"
                    style={{ marginTop: 8, height: 36, fontSize: 12 }}
                    onClick={() => {
                      navigator.clipboard?.writeText(storeUrl).then(() => {
                        setNotice(language === "fr" ? "Lien de la boutique copié" : "تم نسخ رابط المتجر");
                        setTimeout(() => setNotice(""), 2000);
                      });
                    }}
                  >
                    {language === "fr" ? "Copier le lien complet" : "نسخ الرابط الكامل"}
                  </button>
                  <label className="hours-field" style={{display:"block",marginTop:12}}>
                    <span style={{display:"block",fontSize:12,opacity:.75,marginBottom:6}}>{language === "fr" ? "Heures d’ouverture (visibles par les clients)" : "ساعات العمل (تظهر للزبون)"}</span>
                    <input
                      type="text"
                      defaultValue={store.working_hours || ""}
                      placeholder={language === "fr" ? "Ex. : Lun–Jeu 09:00–18:00 · Ven fermé" : "مثال: السبت–الخميس 09:00–18:00 · الجمعة مغلق"}
                      id="working-hours-input"
                      style={{width:"100%",maxWidth:360,padding:"10px 12px",borderRadius:12,border:"1px solid rgba(255,255,255,.15)",background:"rgba(0,0,0,.35)",color:"#fff"}}
                    />
                    <button
                      type="button"
                      style={{marginTop:8,padding:"8px 14px",borderRadius:10,border:0,background:"var(--brand-green)",color:"#fff",fontWeight:700,cursor:"pointer"}}
                      onClick={async () => {
                        const el = document.getElementById("working-hours-input") as HTMLInputElement | null;
                        const v = el?.value?.trim() || "";
                        try {
                          await saveWorkingHours(store.id, v);
                          setStore({ ...store, working_hours: v });
                          setNotice(language === "fr" ? "Horaires enregistrés" : "تم حفظ ساعات العمل");
                        } catch (e: any) {
                          setNotice(e?.message || String(e));
                        }
                      }}
                    >{language === "fr" ? "Enregistrer les horaires" : "حفظ الساعات"}</button>
                  </label>
                  <div className="open-toggle">
                    <button
                      type="button"
                      className={store.is_open !== false ? "on-open" : ""}
                      onClick={async () => {
                        try {
                          await setStoreOpen(store.id, true);
                          setStore({ ...store, is_open: true });
                          setNotice(language === "fr" ? "La boutique est ouverte aux commandes" : "المتجر مفتوح لاستقبال الطلبات");
                        } catch (e: any) {
                          setNotice(e?.message || String(e));
                        }
                      }}
                    >{language === "fr" ? "Ouvert" : "مفتوح"}</button>
                    <button
                      type="button"
                      className={store.is_open === false ? "on-closed" : ""}
                      onClick={async () => {
                        try {
                          await setStoreOpen(store.id, false);
                          setStore({ ...store, is_open: false });
                          setNotice(language === "fr" ? "La boutique est fermée — les commandes sont suspendues" : "المتجر مغلق — الطلبات متوقفة للزبائن");
                        } catch (e: any) {
                          setNotice(e?.message || String(e));
                        }
                      }}
                    >{language === "fr" ? "Fermé" : "مغلق"}</button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        {tab === "product-radar" && <ProductRadar language={language} />}
        {tab === "copilot" && store && <DzairCopilot language={language} storeId={store.id} />}
        {tab === "digital-products" && <DigitalProductsPanel products={products.filter(p => p.fulfillmentType === "digital")} onAdd={() => addProduct("digital")} onEdit={setEditing} language={language} />}
        {tab === "wholesale" && <WholesaleDirectory language={language} />}
        {tab === "marketing" && store && (
          <MarketingPanel
            store={store}
            products={products}
            language={language}
            onStoreUpdate={(patch) =>
              setStore((current) =>
                current ? { ...current, ...patch } : current
              )
            }
          />
        )}
        {tab === "products" && (
          <ProductsPanel
            products={products}
            onEdit={setEditing}
            onDelete={deleteProduct}
            onAdd={addProduct}
            lowStockThreshold={lowStockThreshold}
            storeSlug={store?.slug || ""}
            language={language}
            t={t}
          />
        )}
        {tab === "media" && (
          <MediaPanel
            products={products}
            onUpload={uploadImage}
            language={language}
          />
        )}
        {tab === "homepage" && <HomepagePanel settings={settings} setSettings={setSettings} language={language} />}
        {tab === "channels" && (
          <ChannelsPanel
            settings={settings}
            setSettings={setSettings}
            channels={channels}
            setChannels={setChannels}
            socialLinks={socialLinks}
            setSocialLinks={setSocialLinks}
            language={language}
            t={t}
          />
        )}
        {tab === "settings" && <SettingsPanel />}

        <footer className="ab-footer"><span>Dzair Store Control • {language === "fr" ? "Connecté à Supabase" : "متصل بـ Supabase"}</span><span className="flex flex-wrap items-center gap-3"><a href="/privacy" className="underline underline-offset-4">{language === "fr" ? "Confidentialité" : "الخصوصية"}</a><a href="/terms" className="underline underline-offset-4">{language === "fr" ? "Conditions" : "الشروط"}</a><span>{language === "fr" ? "Dernière sauvegarde" : "آخر حفظ"}: <b>{saved ? (language === "fr" ? "Maintenant" : "الآن") : (language === "fr" ? "Non spécifié" : "غير محدد")}</b></span></span></footer>
      </section>

      {editing && <ProductModal product={editing} onChange={updateProduct} onClose={() => setEditing(null)} onSave={commitProduct} uploadRef={uploadRef} onUpload={handleModalImageUpload} uploading={modalImageUploading} clothingMode={clothingMode} language={language} />}

      <UpgradeModal open={showUpgrade} onClose={() => setShowUpgrade(false)} storeId={store?.id || null} currentPlan={(store?.plan as any) || "free"} language={language} />

    </main>
  );
}

function tabTitle(tab: string, language: LanguageCode) {
  const t = dashboardTranslations[language];
  if (tab === "orders") return t.orders;
  return ({ overview: t.overview, store: t.storeInfo, marketing: language === "fr" ? "Marketing & analyses" : "التحليلات والتسويق", "product-radar": language === "fr" ? "DZ SPY · Intelligence marché" : "DZ SPY · ذكاء السوق", copilot: language === "fr" ? "Dzair Copilot" : "المساعد الذكي", "digital-products": language === "fr" ? "Produits numériques" : "المنتجات الرقمية", wholesale: language === "fr" ? "Fournisseurs en gros" : "تجار الجملة", products: t.products, media: t.media, homepage: t.homepage, channels: t.social, settings: t.settings } as Record<string,string>)[tab] || t.dashboard;
}
function NavItem({ icon: Icon, label, active, onClick }: { icon: LucideIcon; label: string; active: boolean; onClick: () => void }) { return <button data-tab={label === "قنوات التواصل" ? "channels" : undefined} className={`ab-nav-item ${active ? "active" : ""}`} onClick={onClick}><Icon size={18}/><span>{label}</span>{active && <i/>}</button>; }

function Overview({ stats, storeVisitDaily, setTab, storeUrl, subscriptionPlan, subscriptionActive, subscriptionDaysLeft, subscriptionExpiresAt, language, t, setShowUpgrade }: { stats: readonly (readonly [string,string,string,LucideIcon])[]; storeVisitDaily: { visit_date: string; visit_count: number }[]; setTab: (v:string)=>void; storeUrl: string; subscriptionPlan: string; subscriptionActive: boolean; subscriptionDaysLeft: number; subscriptionExpiresAt: Date | null; language: LanguageCode; t: DashboardCopy; setShowUpgrade: (v:boolean)=>void }) {
  return <div className="ab-content"><div className="welcome-card"><div><span>{language === "fr" ? "Bienvenue 👋" : "مرحباً بك 👋"}</span><h2>{language === "fr" ? "Gérez votre boutique depuis un seul endroit." : "تحكم كامل في متجرك من مكان واحد."}</h2><p>{language === "fr" ? "Modifiez les coordonnées, produits, prix, images et textes de votre boutique, puis enregistrez pour les afficher dans votre boutique." : "عدّل بيانات التواصل، المنتجات، الأسعار، الصور ونصوص الواجهة ثم احفظها لتظهر في صفحة المتجر."}</p><div className="welcome-actions"><button className="primary-btn" onClick={() => window.open(storeUrl, "_blank")}><Eye size={16}/> {t.storePreview}</button><button className="secondary-btn" onClick={() => setTab("products")}><Package size={16}/> {t.manageProducts}</button></div></div><div className="welcome-orb"><Store size={42}/></div></div><div className="stats-grid">{stats.map(([label,value,trend,Icon])=><div className="stat-card" key={label}><div className="stat-icon"><Icon size={19}/></div><span>{label}</span><strong>{value}</strong><small>{trend}</small></div>)}</div><div className="subscription-card"><div className="subscription-main"><div className="subscription-icon"><ShieldCheck size={22}/></div><div><span className="ab-kicker">{t.subscription}</span><h3>{subscriptionPlan}</h3>{subscriptionPlan === "Free" ? <p>{language === "fr" ? "Formule gratuite · jusqu’à 5 produits et 30 commandes par mois" : "الخطة المجانية · حتى 5 منتجات و30 طلبًا شهريًا"}</p> : subscriptionActive ? <p>{language === "fr" ? <>Il reste <strong>{subscriptionDaysLeft}</strong> jours · expire le {subscriptionExpiresAt?.toLocaleDateString("fr-DZ",{day:"numeric",month:"long",year:"numeric"})}</> : <>متبقي <strong>{subscriptionDaysLeft}</strong> يومًا · تنتهي في {subscriptionExpiresAt?.toLocaleDateString("ar-DZ",{day:"numeric",month:"long",year:"numeric"})}</>}</p> : <p className="subscription-expired"><AlertCircle size={15}/> {language === "fr" ? "Abonnement expiré, la boutique fonctionne maintenant avec la formule gratuite." : "انتهى الاشتراك، والمتجر يعمل الآن ضمن الخطة المجانية."}</p>}</div></div><div className="subscription-actions"><div className="subscription-status">{subscriptionPlan === "Free" ? <span>{language === "fr" ? "Gratuit" : "مجانية"}</span> : subscriptionActive ? <span className={subscriptionDaysLeft <= 7 ? "warning" : "active"}>{subscriptionDaysLeft <= 7 ? (language === "fr" ? "Expire bientôt" : "قرب الانتهاء") : (language === "fr" ? "Actif" : "نشطة")}</span> : <span className="expired">{language === "fr" ? "Expiré" : "منتهية"}</span>}</div>{(subscriptionPlan === "Free" || !subscriptionActive) && <button type="button" className="plan-upgrade-btn" onClick={() => setShowUpgrade(true)}>{!subscriptionActive && subscriptionPlan !== "Free" ? (language === "fr" ? "Réactiver l’abonnement" : "إعادة تفعيل الاشتراك") : (language === "fr" ? "Mettre à niveau" : "ترقية الباقة")}</button>}</div></div><div className="two-col"><div className="panel"><div className="panel-head"><div><span className="ab-kicker">QUICK ACTIONS</span><h3>{t.quickActions}</h3></div></div><div className="quick-grid"><Quick icon={Store} title={t.storeInfo} desc={language === "fr" ? "Nom + WhatsApp" : "الاسم + واتساب"} onClick={()=>setTab("store")}/><Quick icon={Package} title={language === "fr" ? "Produits" : "المنتجات"} desc={language === "fr" ? "Ajouter, modifier et supprimer" : "إضافة وتعديل وحذف"} onClick={()=>setTab("products")}/><Quick icon={ImageIcon} title={language === "fr" ? "Images" : "الصور"} desc={language === "fr" ? "Modifier les images des produits" : "تغيير صور المنتجات"} onClick={()=>setTab("media")}/><Quick icon={Pencil} title={language === "fr" ? "Page d’accueil" : "الواجهة"} desc={language === "fr" ? "Titre et textes" : "العنوان والنصوص"} onClick={()=>setTab("homepage")}/><Quick icon={Zap} title={language === "fr" ? "Réseaux sociaux" : "قنوات التواصل"} desc="Facebook · Instagram · Telegram · TikTok" onClick={()=>setTab("channels")}/></div></div><div className="panel performance"><div className="panel-head"><div><span className="ab-kicker">{language === "fr" ? "ACTIVITÉ DE LA BOUTIQUE" : "STORE ACTIVITY"}</span><h3>{language === "fr" ? "Activité de la boutique" : "نشاط المتجر"}</h3></div><BarChart3 size={20}/></div><div className="fake-chart">{(() => {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const row = storeVisitDaily.find((item) => item.visit_date === key);
    return { date, count: row?.visit_count ?? 0 };
  });
  const max = Math.max(...days.map((day) => day.count), 1);
  return days.map((day) => (
    <span
      key={day.date.toISOString()}
      title={String(day.count)}
      style={{ height: `${Math.max(day.count === 0 ? 4 : 8, (day.count / max) * 100)}%` }}
    />
  ));
})()}</div><div className="chart-labels">{(() => {
  const formatter = new Intl.DateTimeFormat(language === "fr" ? "fr-DZ" : "ar-DZ", { weekday: "short" });
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return <span key={date.toISOString()}>{formatter.format(date)}</span>;
  });
})()}</div></div></div></div>;
}
function Quick({icon:Icon,title,desc,onClick}:{icon:LucideIcon,title:string,desc:string,onClick:()=>void}){return <button className="quick-card" onClick={onClick}><div><Icon size={19}/></div><b>{title}</b><small>{desc}</small><ChevronLeft size={15}/></button>}
function Field({label,value,onChange,placeholder}:{label:string,value:string,onChange:(v:string)=>void,placeholder?:string}){return <label className="ab-field"><span>{label}</span><input value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/></label>}

function MarketingPanel({
  store,
  products,
  language,
  onStoreUpdate,
}: {
  store: StoreRow;
  products: Product[];
  language: LanguageCode;
  onStoreUpdate: (patch: Partial<StoreRow>) => void;
}) {
  const fr = language === "fr";
  const [period, setPeriod] = useState("30");
  const [source, setSource] = useState("");
  const [campaign, setCampaign] = useState("");
  const [productId, setProductId] = useState("");
  const [data, setData] = useState<any>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [ordersBusy, setOrdersBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [metaPixelId, setMetaPixelId] = useState(store?.meta_pixel_id || "");
  const [metaPixelSaving, setMetaPixelSaving] = useState(false);
  const [metaPixelNotice, setMetaPixelNotice] = useState("");

  useEffect(() => {
    setMetaPixelId(store?.meta_pixel_id || "");
  }, [store?.id, store?.meta_pixel_id]);


  const saveMetaPixel = async () => {
    if (!store) return;

    const value = metaPixelId.trim();

    if (value && !/^\d+$/.test(value)) {
      setMetaPixelNotice(
        language === "fr"
          ? "Le Meta Pixel ID doit contenir uniquement des chiffres."
          : "معرّف Meta Pixel يجب أن يحتوي على أرقام فقط."
      );
      return;
    }

    setMetaPixelSaving(true);
    setMetaPixelNotice("");

    try {
      await saveStoreMetaPixelId(store.id, value);
      onStoreUpdate({ meta_pixel_id: value || null });
      setMetaPixelNotice(
        language === "fr"
          ? "Meta Pixel enregistré."
          : "تم حفظ Meta Pixel بنجاح."
      );
    } catch (e: any) {
      setMetaPixelNotice(
        language === "fr"
          ? "Échec de l'enregistrement : " + (e?.message || e)
          : "فشل حفظ Meta Pixel: " + (e?.message || e)
      );
    } finally {
      setMetaPixelSaving(false);
    }
  };

  const getDates = () => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);

    const start = new Date(now);

    if (period === "today") {
      start.setHours(0, 0, 0, 0);
    } else if (period === "7") {
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
    } else if (period === "30") {
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
    } else if (period === "month") {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
    } else {
      start.setFullYear(2020, 0, 1);
      start.setHours(0, 0, 0, 0);
    }

    const toDate = (d: Date) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Algiers",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d);

    return {
      from: toDate(start),
      to: toDate(end),
    };
  };

  // Orders are the source of truth for operational KPIs. Marketing RPCs remain
  // supplemental attribution data and must never redefine confirmed/delivered sales.
  useEffect(() => {
    let active = true;
    if (!store?.id) return;
    setOrdersBusy(true);
    loadOrders(store.id)
      .then((rows) => { if (active) setOrders(rows); })
      .catch((e) => { if (active) setError(fr ? "Impossible de charger les commandes opérationnelles." : `تعذّر تحميل بيانات الطلبات: ${e?.message || e}`); })
      .finally(() => { if (active) setOrdersBusy(false); });
    return () => { active = false; };
  }, [store?.id, fr]);

  const loadAnalytics = async () => {
    if (!store?.id) return;

    setBusy(true);
    setError("");

    try {
      const dates = getDates();

      const isPro = isStorePro(store || {});

      const { data: result, error: rpcError } = isPro
        ? await supabase.rpc(
            "get_store_marketing_analytics",
            {
              p_store_id: store.id,
              p_date_from: dates.from,
              p_date_to: dates.to,
              p_source: source || null,
              p_campaign: campaign || null,
              p_product_id: productId || null,
            }
          )
        : await supabase.rpc(
            "get_store_basic_marketing_analytics",
            {
              p_store_id: store.id,
              p_date_from: dates.from,
              p_date_to: dates.to,
            }
          );

      if (rpcError) {
        throw rpcError;
      }

      setData(result);
    } catch (e: any) {
      console.error("[marketing analytics]", e);
      setError(fr ? "Une erreur est survenue lors du chargement des analyses." : (e?.message || "حدث خطأ أثناء تحميل التحليلات"));
      setData(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadAnalytics();
  }, [period, source, campaign, productId, store?.id]);

  const summary = data?.summary || {};
  const sources = Array.isArray(data?.sources) ? data.sources : [];
  const campaigns = Array.isArray(data?.campaigns) ? data.campaigns : [];
  const analyticsProducts = Array.isArray(data?.products) ? data.products : [];
  const wilayas = Array.isArray(data?.wilayas) ? data.wilayas : [];
  const recentOrders = Array.isArray(data?.recent_orders)
    ? data.recent_orders
    : [];
  const dateRange = getDates();
  const periodOrders = orders.filter((order) => {
    if (!order.created_at) return false;
    const parsed = new Date(order.created_at);
    if (Number.isNaN(parsed.getTime())) return false;
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Algiers", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(parsed);
    return date >= dateRange.from && date <= dateRange.to;
  });
  const cancelledOrders = periodOrders.filter((o) => o.status === "cancelled");
  const newOrders = periodOrders.filter((o) => o.status === "new");
  const confirmedOrders = periodOrders.filter((o) => ["confirmed", "shipped", "done"].includes(o.status) || String(o.shipping_status || "").toLowerCase() === "delivered");
  const deliveredOrders = periodOrders.filter((o) => o.status === "done" || String(o.shipping_status || "").toLowerCase() === "delivered");
  const confirmedRevenue = confirmedOrders.reduce((sum, order) => sum + Number(order.total_price || 0), 0);
  const deliveredRevenue = deliveredOrders.reduce((sum, order) => sum + Number(order.total_price || 0), 0);
  const deliveryInProgress = periodOrders.filter((o) => o.status === "shipped" && String(o.shipping_status || "").toLowerCase() !== "delivered");
  const trackedProducts = products.filter((p) => p.trackStock || p.stock !== undefined && p.stock !== null);
  const stockUnits = trackedProducts.reduce((sum, p) => sum + (p.variants?.length ? p.variants.filter(v => v.is_active !== false).reduce((n, v) => n + Math.max(0, Number(v.stock || 0)), 0) : Math.max(0, Number(p.stock || 0))), 0);
  const lowStockProducts = trackedProducts.filter((p) => p.variants?.length ? p.variants.filter(v => v.is_active !== false).some(v => Number(v.stock || 0) <= Number(store?.low_stock_threshold || 5)) : Number(p.stock || 0) <= Number(store?.low_stock_threshold || 5));
  const productPerformance = confirmedOrders.reduce((acc: Record<string, { name: string; orders: number; units: number; value: number }>, order) => {
    const items = order.items?.length ? order.items : [{ product_id: order.product_id, product_name: order.product_name, quantity: order.quantity, unit_price: order.unit_price }];
    for (const item of items) {
      const key = String(item.product_id || item.product_name || "unknown");
      const row = acc[key] || (acc[key] = { name: item.product_name || order.product_name || "—", orders: 0, units: 0, value: 0 });
      row.orders += 1;
      row.units += Number(item.quantity || 0);
      row.value += Number(item.quantity || 0) * Number(item.unit_price || 0);
    }
    return acc;
  }, {});
  const bestProducts = Object.values(productPerformance).sort((a, b) => b.units - a.units).slice(0, 5);
  const topDeliveryWilayas = Object.values(periodOrders.reduce((acc: Record<string, { name: string; orders: number; delivered: number }>, order) => {
    const name = String(order.wilaya_name || (fr ? "Non précisée" : "غير محددة"));
    const row = acc[name] || (acc[name] = { name, orders: 0, delivered: 0 });
    row.orders += 1;
    if (order.status === "done" || String(order.shipping_status || "").toLowerCase() === "delivered") row.delivered += 1;
    return acc;
  }, {})).sort((a, b) => b.orders - a.orders).slice(0, 4);

  const money = (value: number) =>
    `${Number(value || 0).toLocaleString("fr-DZ")} ${fr ? "DA" : "دج"}`;

  const displayWilaya = (value: unknown) => {
    const raw = String(value || "");
    if (!fr) return raw;
    const found = WILAYAS.find((w) => w.nameAr === raw);
    return found?.nameFr || raw;
  };

  return (
    <div className="ab-content">
      <div className="panel large marketing-panel">
        <div className="panel-head marketing-panel-head">
          <div>
            <span className="ab-kicker">{fr ? "MARKETING" : "MARKETING"}</span>
            <h3>{fr ? "Marketing & analyses" : "📣 التسويق وتحليلات الطلبات"}</h3>
            <p>
              {language === "fr"
                ? "Comprenez d’où viennent vos vraies commandes."
                : "اعرف من أين جاءت طلبات متجرك الحقيقية."}
            </p>
          </div>
        </div>

        <div className="marketing-filters">
          <label className="ab-field">
            <span>{fr ? "Période" : "الفترة"}</span>
            <select value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="today">{fr ? "Aujourd’hui" : "اليوم"}</option>
              <option value="7">{fr ? "7 derniers jours" : "آخر 7 أيام"}</option>
              <option value="30">{fr ? "30 derniers jours" : "آخر 30 يومًا"}</option>
              <option value="month">{fr ? "Ce mois-ci" : "هذا الشهر"}</option>
              <option value="all">{fr ? "Toute la période" : "كل الفترة"}</option>
            </select>
          </label>

          {isStorePro(store || {}) && (
            <label className="ab-field">
              <span>{fr ? "Source" : "المصدر"}</span>
              <select value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">{fr ? "Toutes les sources" : "كل المصادر"}</option>
                <option value="facebook">Facebook</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="google">Google</option>
                <option value="direct">{fr ? "Direct" : "مباشر"}</option>
              </select>
            </label>
          )}

          {isStorePro(store || {}) && (
            <label className="ab-field">
              <span>{fr ? "Produit" : "المنتج"}</span>
              <select value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">{fr ? "Tous les produits" : "كل المنتجات"}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {isStorePro(store || {}) && (
            <label className="ab-field">
              <span>{fr ? "Campagne" : "الحملة"}</span>
              <select value={campaign} onChange={(e) => setCampaign(e.target.value)}>
                <option value="">{fr ? "Toutes les campagnes" : "كل الحملات"}</option>
                {campaigns
                  .filter((c: any) => c.campaign)
                  .map((c: any) => (
                    <option key={c.campaign} value={c.campaign}>
                      {c.campaign}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>

        {error && (
          <div className="ab-toast" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <section className="analytics-ops" aria-label={fr ? "Indicateurs opérationnels" : "المؤشرات التشغيلية"}>
          <div className="analytics-section-heading"><div><span className="ab-kicker">{fr ? "VÉRITÉ COMMERCIALE" : "الأرقام الفعلية"}</span><h3>{fr ? "Commandes ≠ ventes ≠ livraisons" : "الطلبات ليست هي المبيعات ولا التسليمات"}</h3><p>{fr ? "Chaque indicateur suit le statut réel de la commande, pas seulement son enregistrement." : "كل مؤشر محسوب من حالة الطلب الفعلية، وليس من مجرد تسجيله."}</p></div><span className={`analytics-data-badge ${ordersBusy ? "is-loading" : ""}`}>{ordersBusy ? (fr ? "Actualisation…" : "جارٍ التحديث…") : (fr ? "Données des commandes" : "مصدرها سجل الطلبات")}</span></div>
          <div className="analytics-kpi-grid">
            <article className="analytics-kpi kpi-orders"><div className="analytics-kpi-top"><span>{fr ? "Commandes reçues" : "الطلبات المسجّلة"}</span><span>01</span></div><strong>{periodOrders.length}</strong><small>{fr ? `${newOrders.length} nouvelles · ${cancelledOrders.length} annulées` : `${newOrders.length} جديدة · ${cancelledOrders.length} ملغاة`}</small></article>
            <article className="analytics-kpi kpi-sales"><div className="analytics-kpi-top"><span>{fr ? "Ventes confirmées" : "المبيعات المؤكدة"}</span><span>02</span></div><strong>{money(confirmedRevenue)}</strong><small>{fr ? `${confirmedOrders.length} commandes confirmées, expédiées ou terminées` : `${confirmedOrders.length} طلبًا مؤكّدًا أو مشحونًا أو مكتملًا`}</small></article>
            <article className="analytics-kpi kpi-delivered"><div className="analytics-kpi-top"><span>{fr ? "Commandes livrées" : "الطلبات المسلّمة"}</span><span>03</span></div><strong>{deliveredOrders.length}</strong><small>{fr ? `${money(deliveredRevenue)} de valeur livrée` : `قيمة مسلّمة: ${money(deliveredRevenue)}`}</small></article>
            <article className="analytics-kpi kpi-delivery"><div className="analytics-kpi-top"><span>{fr ? "En livraison" : "قيد التوصيل"}</span><span>04</span></div><strong>{deliveryInProgress.length}</strong><small>{fr ? "Statut expédié, pas encore livré" : "تم الشحن ولم يُسجّل التسليم بعد"}</small></article>
          </div>
          <div className="analytics-ops-grid">
            <section className="analytics-insight-card"><div className="analytics-card-title"><div><span className="ab-kicker">{fr ? "INVENTAIRE" : "المخزون"}</span><h4>{fr ? "Santé du stock" : "حالة المخزون"}</h4></div><span className="analytics-mini-icon">▦</span></div><div className="analytics-stock-number"><strong>{stockUnits.toLocaleString(fr ? "fr-DZ" : "ar-DZ")}</strong><span>{fr ? "unités disponibles suivies" : "وحدة ضمن المخزون المتتبّع"}</span></div><div className="analytics-progress-track"><span style={{ width: `${trackedProducts.length ? Math.max(4, Math.min(100, ((trackedProducts.length - lowStockProducts.length) / trackedProducts.length) * 100)) : 0}%` }} /></div><div className="analytics-insight-footer"><span>{fr ? "Produits suivis" : "منتجات تتبّع المخزون"}<b>{trackedProducts.length}</b></span><span className={lowStockProducts.length ? "warning" : "good"}>{fr ? "Stock faible" : "مخزون منخفض"}<b>{lowStockProducts.length}</b></span></div>{lowStockProducts.slice(0, 3).map((p) => <div className="analytics-low-stock-row" key={p.id}><span>{p.name}</span><b>{p.variants?.length ? p.variants.reduce((n,v)=>n+Number(v.stock||0),0) : Number(p.stock||0)} {fr ? "unités" : "وحدة"}</b></div>)}{trackedProducts.length === 0 && <p className="analytics-empty-note">{fr ? "Activez le suivi de stock sur les produits pour afficher ces indicateurs." : "فعّل تتبّع المخزون للمنتجات لعرض هذه المؤشرات."}</p>}</section>
            <section className="analytics-insight-card"><div className="analytics-card-title"><div><span className="ab-kicker">{fr ? "PRODUITS" : "المنتجات"}</span><h4>{fr ? "Meilleures ventes par unités confirmées" : "المنتجات الأكثر مبيعًا ضمن الطلبات المؤكدة"}</h4></div><span className="analytics-mini-icon">↗</span></div>{bestProducts.length ? <div className="analytics-product-list">{bestProducts.map((p, i) => <div className="analytics-product-row" key={p.name}><span className="analytics-product-rank">{String(i+1).padStart(2,"0")}</span><div className="analytics-product-info"><b>{p.name}</b><div className="analytics-product-bar"><span style={{width:`${Math.max(5,(p.units / Math.max(1,bestProducts[0]?.units ?? 0))*100)}%`}} /></div></div><div className="analytics-product-values"><b>{p.units}</b><small>{money(p.value)}</small></div></div>)}</div> : <p className="analytics-empty-note">{fr ? "Les performances apparaîtront dès les premières commandes confirmées." : "ستظهر نتائج المنتجات بعد تأكيد الطلبات الأولى."}</p>}</section>
            <section className="analytics-insight-card analytics-delivery-card"><div className="analytics-card-title"><div><span className="ab-kicker">{fr ? "LIVRAISON" : "التوصيل"}</span><h4>{fr ? "Suivi opérationnel" : "متابعة التوصيل"}</h4></div><span className="analytics-mini-icon">⌁</span></div><div className="analytics-delivery-pipeline">{[{label:fr?"Nouvelles":"جديدة",count:newOrders.length,cls:"new"},{label:fr?"Confirmées":"مؤكدة",count:confirmedOrders.length,cls:"confirmed"},{label:fr?"En route":"قيد التوصيل",count:deliveryInProgress.length,cls:"transit"},{label:fr?"Livrées":"مسلّمة",count:deliveredOrders.length,cls:"delivered"},{label:fr?"Annulées":"ملغاة",count:cancelledOrders.length,cls:"cancelled"}].map((stage)=><div className="analytics-delivery-stage" key={stage.cls}><div className={`analytics-stage-dot ${stage.cls}`} /><span>{stage.label}</span><b>{stage.count}</b></div>)}</div><div className="analytics-card-subtitle">{fr ? "Zones les plus actives" : "الولايات الأكثر نشاطًا"}</div>{topDeliveryWilayas.length ? topDeliveryWilayas.map((w)=> <div className="analytics-wilaya-row" key={w.name}><span>{displayWilaya(w.name)}</span><div><b>{w.orders}</b><small>{fr ? ` · ${w.delivered} livrées` : ` · ${w.delivered} مسلّمة`}</small></div></div>) : <p className="analytics-empty-note">{fr ? "Les zones apparaîtront avec les commandes." : "ستظهر الولايات عند تسجيل الطلبات."}</p>}</section>
          </div>
          <div className="analytics-definition-note"><b>{fr ? "Comment lire ces chiffres ?" : "كيف نقرأ هذه الأرقام؟"}</b><span>{fr ? "Commande = toute commande créée. Vente confirmée = statuts confirmé, expédié ou terminé. Livrée = statut terminé ou suivi transporteur « livré ». Les commandes annulées ne comptent pas dans les ventes confirmées." : "الطلب = كل طلب تم تسجيله. المبيعات المؤكدة = حالات مؤكّد أو مشحون أو مكتمل. المسلّم = حالة مكتمل أو تتبّع شركة التوصيل يشير إلى تم التسليم. الطلبات الملغاة لا تدخل في المبيعات المؤكدة."}</span></div>
        </section>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">🛒</div>
            <span>{fr ? "Commandes" : "الطلبات"}</span>
            <strong>{summary.total_orders ?? 0}</strong>
            <small>{fr ? "Commandes réelles" : "طلبات حقيقية"}</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon">💰</div>
            <span>{fr ? "Valeur totale des commandes" : "القيمة الإجمالية للطلبات"}</span>
            <strong>{money(summary.total_value)}</strong>
            <small>{fr ? "Montant des commandes enregistrées, pas les ventes confirmées" : "قيمة الطلبات المسجلة، وليست المبيعات المؤكدة"}</small>
          </div>

          {isStorePro(store || {}) && (
            <>
              <div className="stat-card">
                <div className="stat-icon">📣</div>
                <span>{fr ? "Sources des commandes" : "مصادر الطلبات"}</span>
                <strong>{summary.source_count ?? 0}</strong>
                <small>{fr ? "Sources différentes" : "مصادر مختلفة"}</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon">🎯</div>
                <span>{fr ? "Campagne avec le plus de commandes" : "الحملة الأكثر طلبات"}</span>
                <strong style={{ fontSize: 18 }}>
                  {summary.top_campaign?.name || (fr ? "Aucune campagne pour le moment" : "لا توجد حملات بعد")}
                </strong>
                <small>
                  {summary.top_campaign?.orders
                    ? `${summary.top_campaign.orders} ${fr ? (summary.top_campaign.orders === 1 ? "commande" : "commandes") : "طلب"}`
                    : "—"}
                </small>
              </div>
            </>
          )}
        </div>
      </div>

      {isStorePro(store || {}) && (
        <>
      <div className="two-col">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="ab-kicker">{fr ? "SOURCES" : "SOURCES"}</span>
              <h3>{fr ? "Performance des sources de commandes" : "أداء مصادر الطلبات"}</h3>
            </div>
          </div>

          {busy ? (
            <p>{fr ? "Chargement des analyses…" : "جاري تحميل التحليلات…"}</p>
          ) : sources.length === 0 ? (
            <p>{fr ? "Aucune commande sur la période sélectionnée." : "لا توجد طلبات في الفترة المحددة."}</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="marketing-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th>{fr ? "Source" : "المصدر"}</th>
                    <th>{fr ? "Commandes" : "الطلبات"}</th>
                    <th>{fr ? "Valeur" : "القيمة"}</th>
                    <th>{fr ? "Part" : "الحصة"}</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map((row: any) => (
                    <tr key={row.source}>
                      <td>{fr && row.source === "direct" ? "Direct" : row.label}</td>
                      <td>{row.orders}</td>
                      <td>{money(row.value)}</td>
                      <td>{row.share}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="ab-kicker">{fr ? "CAMPAGNES" : "CAMPAIGNS"}</span>
              <h3>{fr ? "Performance des campagnes" : "أداء الحملات"}</h3>
            </div>
          </div>

          {campaigns.length === 0 ? (
            <p>{fr ? "Aucune campagne pour le moment." : "لا توجد حملات بعد."}</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="marketing-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th>{fr ? "Campagne" : "الحملة"}</th>
                    <th>{fr ? "Source" : "المصدر"}</th>
                    <th>{fr ? "Commandes" : "الطلبات"}</th>
                    <th>{fr ? "Valeur" : "القيمة"}</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((row: any, index: number) => (
                    <tr key={`${row.campaign || "none"}-${index}`}>
                      <td>{row.campaign || "—"}</td>
                      <td>{row.label || row.source}</td>
                      <td>{row.orders}</td>
                      <td>{money(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

        </>
      )}
      {isStorePro(store || {}) && (
        <>
      <div className="panel large">
        <div className="panel-head">
          <div>
            <span className="ab-kicker">{fr ? "PRODUITS" : "PRODUCTS"}</span>
            <h3>{fr ? "Performance des produits" : "أداء المنتجات"}</h3>
          </div>
        </div>

        {analyticsProducts.length === 0 ? (
          <p>{fr ? "Aucune donnée produit sur la période sélectionnée." : "لا توجد بيانات منتجات في الفترة المحددة."}</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="marketing-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>{fr ? "Produit" : "المنتج"}</th>
                  <th>{fr ? "Commandes" : "الطلبات"}</th>
                  <th>{fr ? "Valeur" : "القيمة"}</th>
                </tr>
              </thead>
              <tbody>
                {analyticsProducts.map((row: any) => (
                  <tr key={row.product_id || row.product_name}>
                    <td>{row.product_name || "—"}</td>
                    <td>{row.orders}</td>
                    <td>{money(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

        </>
      )}
      {isStorePro(store || {}) && (
        <>
      <div className="panel large">
        <div className="panel-head">
          <div>
            <span className="ab-kicker">{fr ? "WILAYAS" : "WILAYAS"}</span>
            <h3>{fr ? "Commandes par wilaya" : "الطلبات حسب الولاية"}</h3>
          </div>
        </div>

        {wilayas.length === 0 ? (
          <p>{fr ? "Aucune donnée." : "لا توجد بيانات."}</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="marketing-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>{fr ? "Wilaya" : "الولاية"}</th>
                  <th>{fr ? "Commandes" : "الطلبات"}</th>
                  <th>{fr ? "Valeur des commandes" : "قيمة الطلبات"}</th>
                </tr>
              </thead>
              <tbody>
                {wilayas.map((row: any) => (
                  <tr key={row.wilaya}>
                    <td>{displayWilaya(row.wilaya)}</td>
                    <td>{row.orders}</td>
                    <td>{money(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

        </>
      )}
      {isStorePro(store || {}) && (
        <>
      <div className="panel large">
        <div className="panel-head">
          <div>
            <span className="ab-kicker">{fr ? "COMMANDES RÉCENTES" : "RECENT ORDERS"}</span>
            <h3>{fr ? "Commandes récentes" : "آخر الطلبات"}</h3>
          </div>
        </div>

        {recentOrders.length === 0 ? (
          <p>{fr ? "Aucune commande sur la période sélectionnée." : "لا توجد طلبات في الفترة المحددة."}</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="marketing-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>{fr ? "Date" : "التاريخ"}</th>
                  <th>{fr ? "Produit" : "المنتج"}</th>
                  <th>{fr ? "Source" : "المصدر"}</th>
                  <th>{fr ? "Campagne" : "الحملة"}</th>
                  <th>{fr ? "Wilaya" : "الولاية"}</th>
                  <th>{fr ? "Valeur" : "القيمة"}</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((row: any) => (
                  <tr key={row.order_id}>
                    <td>{row.created_at ? new Date(row.created_at).toLocaleDateString(fr ? "fr-DZ" : "ar-DZ") : "—"}</td>
                    <td>{row.product_name || "—"}</td>
                    <td>{fr && row.source === "direct" ? "Direct" : (row.source_label || row.source || (fr ? "Direct" : "مباشر"))}</td>
                    <td>{row.campaign || "—"}</td>
                    <td>{row.wilaya_name ? displayWilaya(row.wilaya_name) : "—"}</td>
                    <td>{money(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

              </>
      )}
      <div className="panel large">
        <div className="panel-head">
          <div>
            <span className="ab-kicker">META PIXEL</span>
            <h3>🎯 Meta Pixel</h3>
            <p>
              {language === "fr"
                ? "Le Pixel Meta suit les visites et les commandes envoyées depuis votre boutique."
                : "اربط Meta Pixel لتتبع زيارات متجرك والطلبات التي يتم إنشاؤها من المتجر."}
            </p>
          </div>
        </div>

        <div className="form-grid">
          <Field
            label="Meta Pixel ID"
            value={metaPixelId}
            onChange={setMetaPixelId}
            placeholder="123456789012345"
          />
        </div>

        <div className="info-box">
          <BarChart3 size={18}/>
          <div>
            <b>{fr ? "Identifiant Meta Pixel" : "معرّف Meta Pixel"}</b>
            <p>
              {fr
                ? "Saisissez le Pixel ID numérique de cette boutique. Cet identifiant est public et n’est ni un mot de passe ni un Token secret."
                : <>أدخل Pixel ID الرقمي الخاص بهذا المتجر. هذا المعرّف عام وليس كلمة مرور أو Token سري.</>}
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}>
          <button
            type="button"
            className="primary-btn"
            onClick={saveMetaPixel}
            disabled={metaPixelSaving || !store}
          >
            {metaPixelSaving ? (fr ? "Enregistrement…" : "جاري الحفظ…") : (fr ? "Enregistrer Meta Pixel" : "حفظ Meta Pixel")}
          </button>

          {metaPixelNotice && (
            <span style={{ fontSize: 13, opacity: 0.82 }}>
              {metaPixelNotice}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function StoreAppearancePanel({store,language,onStoreUpdate}:{store:StoreRow|null;language:LanguageCode;onStoreUpdate:(patch:Partial<StoreRow>)=>void}) {
  const fr=language==="fr";
  const [theme,setTheme]=useState<"classic"|"fashion"|"beauty"|"modern">(store?.store_theme||"classic");
  const [mode,setMode]=useState<"light"|"dark"|"system">(store?.store_theme_mode||"system");
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  useEffect(()=>{setTheme(store?.store_theme||"classic");setMode(store?.store_theme_mode||"system");},[store?.id,store?.store_theme,store?.store_theme_mode]);
  const save=async()=>{if(!store)return;setBusy(true);setMessage("");try{await saveStoreAppearance(store.id,{store_theme:theme,store_theme_mode:mode});onStoreUpdate({store_theme:theme,store_theme_mode:mode});setMessage(fr?"Apparence enregistrée":"تم حفظ مظهر المتجر");}catch(e:any){setMessage((fr?"Enregistrement impossible. Exécutez STORE_APPEARANCE_AND_DIGITAL_PRODUCTS_MIGRATION.sql : ":"تعذر الحفظ. نفّذ STORE_APPEARANCE_AND_DIGITAL_PRODUCTS_MIGRATION.sql: ")+(e?.message||e));}finally{setBusy(false);}};
  return <div className="store-appearance-box"><div><span className="ab-kicker">STORE DESIGN</span><h4>{fr?"Thème de la boutique":"قالب المتجر"}</h4><p>{fr?"Le thème est enregistré séparément pour chaque boutique.":"يُحفظ القالب لكل متجر بشكل مستقل."}</p></div><div className="store-theme-options">{([{id:"classic",name:fr?"Classic":"كلاسيكي",desc:fr?"Sobre et universel":"بسيط وعام"},{id:"fashion",name:fr?"Fashion":"أزياء",desc:fr?"Visuel et éditorial":"صور ومساحات واسعة"},{id:"beauty",name:fr?"Beauty":"جمال",desc:fr?"Doux et raffiné":"ناعم وأنيق"},{id:"modern",name:fr?"Modern":"عصري",desc:fr?"Contraste et énergie":"تباين وحيوية"}] as const).map(t=><button key={t.id} type="button" className={`store-theme-option ${theme===t.id?"active":""} theme-preview-${t.id}`} onClick={()=>setTheme(t.id)}><span className="theme-preview-swatch"/><b>{t.name}</b><small>{t.desc}</small></button>)}</div><label className="ab-field store-mode-field"><span>{fr?"Mode d’affichage":"وضع الألوان"}</span><select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="system">{fr?"Automatique (appareil)":"تلقائي حسب الجهاز"}</option><option value="light">{fr?"Clair":"فاتح"}</option><option value="dark">{fr?"Sombre":"داكن"}</option></select></label><button type="button" className="primary-btn" disabled={busy} onClick={()=>void save()}>{busy?(fr?"Enregistrement…":"جارٍ الحفظ…"):(fr?"Enregistrer le thème":"حفظ القالب")}</button>{message&&<small className="store-theme-message">{message}</small>}</div>;
}

function StorePanel({settings,setSettings,store,onStoreUpdate,clothingMode,setClothingMode,lowStockThreshold,setLowStockThreshold,language,t}:{settings:StoreSettings,setSettings:Dispatch<SetStateAction<StoreSettings>>,store:StoreRow|null,onStoreUpdate:(patch:Partial<StoreRow>)=>void,clothingMode?:boolean,setClothingMode?:(v:boolean)=>void,lowStockThreshold?:number,setLowStockThreshold?:(v:number)=>void,language:LanguageCode,t:DashboardCopy}){
  const [bannerUploading, setBannerUploading] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const pro = isStorePro(store || {});
  const [bannerNotice, setBannerNotice] = useState("");
  const [shippingConnections, setShippingConnections] = useState<ShippingConnection[]>([]);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingModal, setShippingModal] = useState<ShippingProviderId | null>(null);
  const [shippingCredentials, setShippingCredentials] = useState<Record<string, string>>({});
  const [shippingBusy, setShippingBusy] = useState(false);
  const [shippingMsg, setShippingMsg] = useState("");
  useEffect(() => {
    if (!store?.id || !pro) return;
    setShippingLoading(true);
    loadShippingConnections(store.id)
      .then(setShippingConnections)
      .catch(() => setShippingConnections([]))
      .finally(() => setShippingLoading(false));
  }, [store?.id, pro]);

  const openShippingModal = (provider: ShippingProviderId) => {
    setShippingModal(provider);
    setShippingCredentials({});
    setShippingMsg("");
  };

  const saveShippingConnection = async () => {
    if (!store || !shippingModal) return;
    setShippingBusy(true);
    setShippingMsg("");
    try {
      const result = await connectShippingProvider(store.id, shippingModal, shippingCredentials);
      setShippingMsg(result.message || "تم اختبار الاتصال وحفظ الربط بنجاح");
      const fresh = await loadShippingConnections(store.id);
      setShippingConnections(fresh);
      setTimeout(() => setShippingModal(null), 900);
    } catch (e: any) {
      setShippingMsg(e?.message || "فشل الاتصال. راجع بيانات API.");
    } finally {
      setShippingBusy(false);
    }
  };

  const disconnectShipping = async (provider: ShippingProviderId) => {
    if (!store) return;
    setShippingBusy(true);
    try {
      await disconnectShippingProvider(store.id, provider);
      setShippingConnections((prev) => prev.filter((x) => x.provider !== provider));
      setShippingMsg("تم فصل شركة التوصيل");
    } catch (e: any) {
      setShippingMsg(e?.message || "تعذر فصل الربط");
    } finally {
      setShippingBusy(false);
      setTimeout(() => setShippingMsg(""), 3000);
    }
  };

  const shippingBox = (
    <div className="panel large shipping-integrations-panel" style={{ marginTop: 16 }}>
      <div className="panel-head shipping-panel-head">
        <div>
          <span className="ab-kicker">SHIPPING INTEGRATIONS</span>
          <h3>{t.shippingCompanies}</h3>
          <p>{language === "fr" ? "Connectez votre compte via API. Les clés restent côté serveur et ne sont jamais affichées dans le navigateur." : "اربط حسابك مباشرةً عبر API. المفاتيح تبقى على الخادم ولا تظهر في المتصفح."}</p>
        </div>
        <div className="shipping-secure-badge"><ShieldCheck size={15}/> {language === "fr" ? "Connexion sécurisée" : "ربط آمن"}</div>
      </div>

      {!pro ? (
        <div className="shipping-upgrade-card">
          <div className="shipping-upgrade-icon"><Truck size={22}/></div>
          <div><b>{language === "fr" ? "Livraison avancée disponible avec Pro" : "الشحن المتقدم متاح مع Pro"}</b><p>{language === "fr" ? "Connectez les transporteurs, créez des expéditions et suivez-les depuis le tableau de bord." : "فعّل ربط شركات التوصيل، إنشاء الشحنات والتتبع من داخل لوحة التحكم."}</p></div>
        </div>
      ) : (
        <>
          <div className="shipping-provider-grid">
            {SHIPPING_PROVIDERS.map((provider) => {
              const connection = shippingConnections.find((x) => x.provider === provider.id);
              const connected = connection?.status === "connected";
              const errored = connection?.status === "error";
              return (
                <article className={`shipping-provider-card ${connected ? "is-connected" : ""}`} key={provider.id}>
                  <div className="shipping-provider-top">
                    <div className="shipping-logo-mark" style={{ borderColor: provider.tone }} aria-hidden="true">
                      <div className="shipping-provider-logo">
  <img
    src={provider.logoUrl}
    alt=""
    loading="lazy"
    referrerPolicy="no-referrer"
    onError={(e) => {
      const img = e.currentTarget as HTMLImageElement;
      img.style.display = "none";
      const fallback = img.parentElement?.querySelector("[data-logo-fallback]") as HTMLElement | null;
      if (fallback) fallback.style.display = "flex";
    }}
  />
  <span data-logo-fallback style={{ display: "none" }}>
    {provider.id === "dhd" ? "DHD" : provider.name.slice(0, 2).toUpperCase()}
  </span>
</div>
                    </div>
                    <div className="shipping-provider-title"><b>{provider.name}</b><small>{provider.nameAr}</small></div>
                    {connected ? <CheckCircle2 className="shipping-status-icon" size={19}/> : errored ? <AlertCircle className="shipping-status-icon error" size={19}/> : null}
                  </div>
                  <p className="shipping-provider-tagline">{provider.tagline}</p>
                  <div className="shipping-provider-bottom">
                    <span className={`shipping-state ${connected ? "connected" : errored ? "error" : ""}`}>
                      {connected ? (language === "fr" ? "Connecté" : "مربوط") : errored ? (language === "fr" ? "Vérifier les identifiants" : "راجع بيانات الربط") : (language === "fr" ? "Non connecté" : "غير مربوط")}
                    </span>
                    <div className="shipping-card-actions">
                      <button type="button" className={connected ? "ghost-btn" : "primary-btn"} onClick={() => openShippingModal(provider.id)}>
                        {connected ? (language === "fr" ? "Modifier" : "تعديل الربط") : (language === "fr" ? "Connecter" : "ربط الآن")}
                      </button>
                      {connected && <button type="button" className="icon-btn-danger" title="فصل الربط" onClick={() => disconnectShipping(provider.id)} disabled={shippingBusy}><Unplug size={16}/></button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {shippingLoading && <p className="shipping-loading">...جاري فحص حالة الربط</p>}
          {shippingMsg && <div className="shipping-inline-msg"><CheckCircle2 size={16}/>{shippingMsg}</div>}
        </>
      )}

      {shippingModal && (() => {
        const provider = SHIPPING_PROVIDERS.find((x) => x.id === shippingModal)!;
        return (
          <div className="shipping-modal-backdrop" role="dialog" aria-modal="true">
            <div className="shipping-modal">
              <div className="shipping-modal-head">
                <div><span className="ab-kicker">API CONNECTION</span><h4>{language === "fr" ? `Connexion ${provider.name}` : `ربط ${provider.name}`}</h4><p>{language === "fr" ? "Les identifiants seront testés côté serveur avant leur enregistrement." : "سيتم اختبار بيانات الاعتماد مباشرةً من الخادم قبل حفظها."}</p></div>
                <button type="button" className="icon-btn" onClick={() => setShippingModal(null)}><X size={18}/></button>
              </div>
              <div className="shipping-modal-fields">
                {provider.credentials.map((field) => (
                  <label className="ab-field" key={field.key}>
                    <span>{field.label}</span>
                    <input type={"secret" in field && field.secret ? "password" : "text"} dir="ltr" autoComplete="off" placeholder={field.placeholder} value={shippingCredentials[field.key] || ""} onChange={(e) => setShippingCredentials((prev) => ({ ...prev, [field.key]: e.target.value }))}/>
                  </label>
                ))}
              </div>
              <div className="shipping-modal-note"><ShieldCheck size={15}/> {language === "fr" ? "Le Token ne sera plus affiché après l’enregistrement." : "لن نعرض الـ Token مرة أخرى بعد الحفظ."}</div>
              {shippingMsg && <div className="shipping-modal-msg"><AlertCircle size={16}/>{shippingMsg}</div>}
              <div className="shipping-modal-actions">
                <button type="button" className="ghost-btn" onClick={() => setShippingModal(null)} disabled={shippingBusy}>{language === "fr" ? "Annuler" : "إلغاء"}</button>
                <button type="button" className="primary-btn" onClick={saveShippingConnection} disabled={shippingBusy}>{shippingBusy ? (language === "fr" ? "Test…" : "...جاري الاختبار") : (language === "fr" ? "Tester et enregistrer" : "اختبار الاتصال وحفظ الربط")}</button>
              </div>
            </div>
          </div>
        );
      })()}

      <style>{`
        .shipping-panel-head{align-items:flex-start}.shipping-secure-badge{display:flex;align-items:center;gap:6px;padding:8px 11px;border:1px solid rgba(134,239,172,.2);background:rgba(134,239,172,.07);border-radius:999px;color:#86efac;font-size:12px;white-space:nowrap}
        .shipping-provider-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px}
        .shipping-provider-card{border:1px solid rgba(255,255,255,.1);background:linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.018));border-radius:18px;padding:16px;transition:.2s;border-top:2px solid rgba(255,255,255,.08)}
        .shipping-provider-card:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.18)}.shipping-provider-card.is-connected{border-color:rgba(134,239,172,.28);box-shadow:0 12px 30px rgba(0,0,0,.12)}
        .shipping-provider-top{display:flex;align-items:center;gap:11px}.shipping-logo-mark{width:76px;height:44px;border:1px solid;border-radius:12px;display:grid;place-items:center;background:#fff;padding:5px;overflow:hidden}.shipping-logo-mark img{width:100%;height:100%;object-fit:contain}.shipping-provider-title{min-width:0;flex:1}.shipping-provider-title b{display:block;font-size:15px}.shipping-provider-title small{display:block;opacity:.58;font-size:11px;margin-top:2px}.shipping-status-icon{color:#86efac}.shipping-status-icon.error{color:#fbbf24}.shipping-provider-tagline{font-size:12px;opacity:.65;margin:12px 0 16px;min-height:18px}.shipping-provider-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px}.shipping-state{font-size:11px;padding:6px 9px;border-radius:999px;background:rgba(255,255,255,.06);opacity:.7}.shipping-state.connected{color:#86efac;background:rgba(134,239,172,.08);opacity:1}.shipping-state.error{color:#fbbf24;background:rgba(251,191,36,.08);opacity:1}.shipping-card-actions{display:flex;gap:7px;align-items:center}.icon-btn-danger{width:36px;height:36px;border-radius:10px;border:1px solid rgba(248,113,113,.2);background:rgba(248,113,113,.06);color:#fca5a5;display:grid;place-items:center;cursor:pointer}.shipping-loading{font-size:12px;opacity:.55;margin:12px 2px}.shipping-inline-msg{display:flex;align-items:center;gap:7px;margin-top:12px;color:#86efac;font-size:13px}.shipping-upgrade-card{display:flex;gap:12px;align-items:center;border:1px dashed rgba(255,255,255,.14);padding:16px;border-radius:16px;margin-top:12px}.shipping-upgrade-icon{width:42px;height:42px;border-radius:12px;background:rgba(124,58,237,.12);display:grid;place-items:center;color:#1bda87}.shipping-upgrade-card p{margin:4px 0 0;font-size:12px;opacity:.65}.shipping-modal-backdrop{position:fixed;inset:0;background:rgba(3,7,18,.72);backdrop-filter:blur(9px);display:grid;place-items:center;padding:18px;z-index:1000}.shipping-modal{width:min(560px,100%);background:#0c1b16;border:1px solid rgba(255,255,255,.12);border-radius:22px;padding:20px;box-shadow:0 30px 90px rgba(0,0,0,.45)}.shipping-modal-head{display:flex;justify-content:space-between;gap:12px}.shipping-modal-head h4{margin:4px 0 5px;font-size:20px}.shipping-modal-head p{margin:0;font-size:12px;opacity:.6}.shipping-modal-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px}.shipping-modal-fields .ab-field:only-child{grid-column:1/-1}.shipping-modal-note{display:flex;align-items:center;gap:7px;font-size:11px;opacity:.62;margin-top:12px}.shipping-modal-msg{display:flex;gap:7px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(251,191,36,.08);color:#fde68a;font-size:12px}.shipping-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}.icon-btn{width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:inherit;display:grid;place-items:center;cursor:pointer}@media(max-width:680px){.shipping-provider-grid{grid-template-columns:1fr}.shipping-modal-fields{grid-template-columns:1fr}.shipping-modal-actions{flex-direction:column-reverse}.shipping-modal-actions button{width:100%}.shipping-secure-badge{display:none}}
      `}</style>
    </div>
  );

  const clothingBox = (
    <div className="panel" style={{marginTop:16}} id="clothing-mode-box">
      <div className="panel-head"><div><span className="ab-kicker">STOCK & VARIANTS</span><h3>{language === "fr" ? "Variantes couleur / taille / pointure" : "نظام اللون والمقاس / Pointure"}</h3>
      <p>{language === "fr" ? "Activez ce système si certains produits existent en plusieurs couleurs, tailles ou pointures. Les variantes restent optionnelles pour chaque produit." : "فعّل هذا النظام إذا كانت بعض المنتجات تأتي بألوان أو مقاسات أو Pointure مختلفة. المتغيرات اختيارية لكل منتج."}</p></div></div>
      <div className="form-grid">
        <div className="ab-field">
          <span>{language === "fr" ? "Système de variantes" : "نظام المتغيرات"}</span>
          <button type="button" className={`switch ${clothingMode ? "is-on" : ""}`} aria-pressed={clothingMode} onClick={() => setClothingMode?.(!clothingMode)} style={{width:58,height:32,marginTop:4}}><i/></button>
          <small style={{opacity:.62,marginTop:6}}>{clothingMode ? (language === "fr" ? "Activé · vous pouvez ajouter des variantes dans les produits." : "مفعّل · يمكنك الآن إضافة Variants داخل المنتجات.") : (language === "fr" ? "Désactivé · les produits utilisent leur prix et stock de base." : "متوقف · المنتجات تستخدم السعر والمخزون الأساسيين.")}</small>
        </div>
        <label className="ab-field">
          <span>{language === "fr" ? "Alerte de stock faible (à partir de)" : "تنبيه انخفاض المخزون (عند بلوغ)"}</span>
          <input type="number" min={0} value={lowStockThreshold ?? 5} onChange={(e) => setLowStockThreshold?.(Number(e.target.value) || 0)} />
        </label>
      </div>
      <p style={{fontSize:13,opacity:0.75,marginTop:8}}>
        {clothingMode
          ? (language === "fr" ? "Dans chaque produit, ajoutez la couleur, la taille ou la pointure, le prix et le stock de chaque variante." : "داخل كل منتج يمكنك إضافة اللون والمقاس أو Pointure والسعر والمخزون لكل Variant.")
          : (language === "fr" ? "Activez le système uniquement lorsque vous en avez besoin." : "فعّل النظام فقط عندما تحتاج Variants؛ المنتجات العادية تبقى كما هي.")}
      </p>
    </div>
  );


  const handleBannerFile = async (file: File) => {
    if (!store) return;
    setBannerUploading(true);
    try {
      const user = await getSessionUser();
      if (!user) throw new Error("سجّل الدخول");
      const url = await uploadMerchantLogo(user.id, file);
      await saveMerchantBanner(store.id, { merchantLogoUrl: url, hidePlatformBrand: true });
      onStoreUpdate({ merchant_logo_url: url, hide_platform_brand: true });
      setBannerNotice("تم تفعيل بانرك الخاص — يظهر الآن بدل شعار المنصة في متجرك");
    } catch (e: any) {
      setBannerNotice("فشل رفع البانر: " + (e?.message || e));
    } finally {
      setBannerUploading(false);
      setTimeout(() => setBannerNotice(""), 3500);
    }
  };

  const revertToPlatformBrand = async () => {
    if (!store) return;
    setBannerUploading(true);
    try {
      await saveMerchantBanner(store.id, { hidePlatformBrand: false });
      onStoreUpdate({ hide_platform_brand: false });
      setBannerNotice("رجعنا لعرض شعار Dzair Store");
    } catch (e: any) {
      setBannerNotice("فشل الحفظ: " + (e?.message || e));
    } finally {
      setBannerUploading(false);
      setTimeout(() => setBannerNotice(""), 3500);
    }
  };

  return <div className="ab-content">
    <div className="panel large">
      <div className="panel-head"><div><span className="ab-kicker">STORE IDENTITY</span><h3>{language === "fr" ? "Identité et contact de la boutique" : "هوية المتجر والتواصل"}</h3><p>{language === "fr" ? "Ces informations alimentent la boutique publique." : "هذه البيانات هي المصدر الذي تعتمد عليه واجهة المتجر."}</p></div><div className="live-badge"><i/> {language === "fr" ? "Connecté" : "متصل"}</div></div>
      <div className="form-grid"><Field label={language === "fr" ? "Nom de la boutique" : "اسم المتجر"} value={settings.name} onChange={v=>setSettings(s=>({...s,name:v}))}/><Field label={language === "fr" ? "Numéro WhatsApp" : "رقم واتساب"} value={settings.whatsapp} onChange={v=>setSettings(s=>({...s,whatsapp:v}))} placeholder="2135XXXXXXXX"/><Field label={language === "fr" ? "Bandeau d’annonce" : "شريط الإعلان"} value={settings.announcement} onChange={v=>setSettings(s=>({...s,announcement:v}))}/></div>
      <div className="info-box"><MessageCircle size={18}/><div><b>{language === "fr" ? "Numéro WhatsApp" : "رقم واتساب"}</b><p>{language === "fr" ? "Saisissez le numéro au format international sans + ni espaces. Il sera utilisé pour les commandes et le contact." : "اكتب الرقم بصيغة دولية بدون + أو مسافات. سيُستخدم في أزرار الطلب والتواصل."}</p></div></div>
      <StoreAppearancePanel store={store} language={language} onStoreUpdate={onStoreUpdate}/>
    </div>

    <div className="panel large" style={{ marginTop: 16 }}>
      <div className="panel-head"><div><span className="ab-kicker">BRANDING · PRO</span><h3>{language === "fr" ? "Bannière personnalisée" : "بانر متجرك الخاص"}</h3><p>{language === "fr" ? "Elle remplace le logo Dzair Store en haut de votre boutique." : "يظهر بدل شعار Dzair Store في أعلى متجرك أمام عملائك."}</p></div></div>

      {!pro && (
        <div className="info-box">
          <Store size={18}/>
          <div><b>{language === "fr" ? "Fonctionnalité exclusive Pro" : "ميزة حصرية لخطة Pro"}</b><p>{language === "fr" ? "Passez à Pro pour téléverser une bannière personnalisée au lieu du logo de la plateforme." : "رقِّ متجرك لتتمكّن من رفع بانر باسم متجرك الخاص، بدل شعار المنصة."}</p></div>
        </div>
      )}

      {pro && (
        <>
          <div className="banner-preview-row">
            <img
              src={store?.hide_platform_brand && store?.merchant_logo_url ? store.merchant_logo_url : "/logo-ab.png"}
              alt="معاينة البانر"
              className="banner-preview-img"
            />
            <div>
              <b>{store?.hide_platform_brand ? (language === "fr" ? "Votre bannière est activée" : "بانرك الخاص مفعّل الآن") : (language === "fr" ? "Logo de la plateforme affiché" : "شعار المنصة ظاهر حالياً")}</b>
              <p>{store?.hide_platform_brand ? (language === "fr" ? "Vos clients voient cette bannière à la place du logo Dzair Store." : "عملاؤك يرون هذا البانر بدل شعار Dzair Store.") : (language === "fr" ? "Téléversez une image pour activer votre bannière." : "ارفع صورة لتفعيل بانرك الخاص.")}</p>
            </div>
          </div>
          <div className="banner-actions">
            <button type="button" className="primary-btn" disabled={bannerUploading} onClick={() => bannerInputRef.current?.click()}>
              <Upload size={16}/> {bannerUploading ? (language === "fr" ? "Téléversement…" : "...جاري الرفع") : (language === "fr" ? "Téléverser / modifier" : "رفع/تغيير البانر")}
            </button>
            <input ref={bannerInputRef} type="file" accept="image/*" hidden onChange={e => e.target.files?.[0] && handleBannerFile(e.target.files[0])} />
            {store?.hide_platform_brand && (
              <button type="button" className="ghost-btn" disabled={bannerUploading} onClick={revertToPlatformBrand}>{language === "fr" ? "Revenir au logo de la plateforme" : "الرجوع لشعار المنصة"}</button>
            )}
          </div>
          {bannerNotice && <p className="banner-notice">{bannerNotice}</p>}
        </>
      )}
      <style>{`
        .banner-preview-row{display:flex;align-items:center;gap:14px;padding:12px 0}
        .banner-preview-img{height:44px;max-width:180px;object-fit:contain;border-radius:8px;background:rgba(255,255,255,.04);padding:4px}
        .banner-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}
        .banner-notice{margin-top:10px;font-size:13px;opacity:.85}
      `}</style>
    </div>

    {shippingBox}
    {clothingBox}
    <DeliveryPanel store={store} onStoreUpdate={onStoreUpdate} language={language} />
  </div>;
}

function DeliveryPanel({store,onStoreUpdate,language}:{store:StoreRow|null,onStoreUpdate:(patch:Partial<StoreRow>)=>void,language:LanguageCode}){
  const [mode, setMode] = useState<"national"|"local_flat">(store?.delivery_mode || "national");
  const [price, setPrice] = useState(String(store?.local_delivery_price ?? 0));
  const [freeOver, setFreeOver] = useState(store?.local_delivery_free_over != null ? String(store.local_delivery_free_over) : "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const save = async () => {
    if (!store) return;
    setSaving(true);
    try {
      const opts = {
        mode,
        price: Number(price) || 0,
        freeOver: freeOver.trim() ? Number(freeOver) : null,
      };
      await saveDeliverySettings(store.id, opts);
      onStoreUpdate({ delivery_mode: opts.mode, local_delivery_price: opts.price, local_delivery_free_over: opts.freeOver });
      setNotice(language === "fr" ? "Paramètres de livraison enregistrés." : "تم حفظ إعدادات التوصيل");
    } catch (e: any) {
      setNotice("فشل الحفظ: " + (e?.message || e));
    } finally {
      setSaving(false);
      setTimeout(() => setNotice(""), 3000);
    }
  };

  return <div className="panel large" style={{ marginTop: 16 }}>
    <div className="panel-head"><div><span className="ab-kicker">DELIVERY</span><h3>{language === "fr" ? "Type de livraison" : "نوع التوصيل"}</h3><p>{language === "fr" ? "Choisissez une livraison nationale entre wilayas ou une livraison locale à tarif fixe." : "اختر ما يناسب نشاطك: توصيل وطني بين الولايات، أو توصيل محلي بسعر ثابت (مناسب للمطاعم ومحلات الحلويات)."}</p></div></div>

    <div className="delivery-seg">
      <button type="button" className={mode === "national" ? "on" : ""} onClick={() => setMode("national")}>
        <b>{language === "fr" ? "Livraison nationale" : "توصيل وطني"}</b><small>{language === "fr" ? "Grille actuelle des 58 wilayas" : "جدول أسعار الـ58 ولاية الحالي"}</small>
      </button>
      <button type="button" className={mode === "local_flat" ? "on" : ""} onClick={() => setMode("local_flat")}>
        <b>{language === "fr" ? "Livraison locale à tarif fixe" : "توصيل محلي بسعر ثابت"}</b><small>{language === "fr" ? "Pour restaurant ou pâtisserie — commune / centre-ville" : "لمطعمك أو محل الحلويات — بلدية/وسط المدينة فقط"}</small>
      </button>
    </div>

    {mode === "local_flat" && (
      <div className="form-grid" style={{ marginTop: 14 }}>
        <Field label={language === "fr" ? "Tarif de livraison locale (DZD)" : "سعر التوصيل المحلي (دج)"} value={price} onChange={setPrice} placeholder="200" />
        <Field label={language === "fr" ? "Livraison gratuite à partir de (DZD) — facultatif" : "توصيل مجاني فوق (دج) — اختياري"} value={freeOver} onChange={setFreeOver} placeholder={language === "fr" ? "Ex. : 3000" : "مثلاً 3000"} />
      </div>
    )}

    <button type="button" className="primary-btn" style={{ marginTop: 14 }} disabled={saving} onClick={save}>
      <Save size={16}/> {saving ? (language === "fr" ? "Enregistrement…" : "...جاري الحفظ") : (language === "fr" ? "Enregistrer les paramètres" : "حفظ إعدادات التوصيل")}
    </button>
    {notice && <p className="banner-notice">{notice}</p>}

    <style>{`
      .delivery-seg{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .delivery-seg button{text-align:start;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03);border-radius:14px;padding:14px;cursor:pointer;color:inherit}
      .delivery-seg button b{display:block;font-size:.92rem}
      .delivery-seg button small{display:block;opacity:.65;font-size:.78rem;margin-top:4px}
      .delivery-seg button.on{border-color:#0c7f3f;background:rgba(37,211,102,.1)}
      @media(max-width:560px){.delivery-seg{grid-template-columns:1fr}}
    `}</style>
  </div>;
}
function DigitalProductsPanel({products,onAdd,onEdit,language}:{products:Product[];onAdd:()=>void;onEdit:(p:Product)=>void;language:LanguageCode}) {
  const fr=language==="fr";
  return <div className="ab-content"><div className="panel large"><div className="panel-head"><div><span className="ab-kicker">DIGITAL CATALOG</span><h3>{fr?"Produits numériques":"المنتجات الرقمية"}</h3><p>{fr?"E-books, fichiers, modèles et contenus numériques. Les demandes passent par WhatsApp pour une remise manuelle après vérification du paiement.":"كتب إلكترونية وملفات وقوالب ومحتوى رقمي. تتم الطلبات عبر واتساب والتسليم يدوي بعد التحقق من الدفع."}</p></div><button className="primary-btn" onClick={onAdd}><Plus size={16}/>{fr?"Ajouter un produit numérique":"إضافة منتج رقمي"}</button></div><div className="digital-safety-note"><ShieldCheck size={17}/><span>{fr?"La remise automatique sécurisée n’est pas activée. Ne partagez pas de lien privé avant d’avoir vérifié le paiement.":"التسليم التلقائي الآمن غير مفعّل. لا تشارك رابطًا خاصًا قبل التحقق من الدفع."}</span></div>{products.length===0?<div className="catalog-empty"><Download size={27}/><strong>{fr?"Aucun produit numérique":"لا توجد منتجات رقمية"}</strong><span>{fr?"Ajoutez votre premier fichier, modèle ou contenu numérique.":"أضف أول ملف أو قالب أو محتوى رقمي."}</span></div>:<div className="product-table">{products.map(p=><div className="product-row" key={p.id}><img src={p.image||productCharger} alt=""/><div className="product-name"><b>{p.name}</b><small>{p.category}</small><span className="stock-badge">{fr?"Numérique":"رقمي"}</span></div><div className="product-price"><b>{p.price.toLocaleString(fr?"fr-DZ":"ar-DZ")} {fr?"DZD":"دج"}</b></div><div className="row-actions"><button onClick={()=>onEdit(p)} aria-label={fr?"Modifier":"تعديل"}><Pencil size={16}/></button></div></div>)}</div>}</div></div>;
}

function ProductsPanel({products,onEdit,onDelete,onAdd,lowStockThreshold=5,storeSlug="",language,t}:{products:Product[],onEdit:(p:Product)=>void,onDelete:(id:string)=>void,onAdd:()=>void,lowStockThreshold?:number,storeSlug?:string,language:LanguageCode,t:DashboardCopy}){
  const copyLink = async (productId: string) => {
    if (!storeSlug) return;
    const url = `${window.location.origin}/?store=${encodeURIComponent(storeSlug)}&product=${encodeURIComponent(productId)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("انسخ رابط المنتج:", url);
    }
  };
  return <div className="ab-content"><div className="panel large"><div className="panel-head"><div><span className="ab-kicker">{language === "fr" ? "CATALOGUE" : "CATALOG"}</span><h3>{t.products}</h3><p>{language === "fr" ? "Ajoutez, modifiez ou supprimez vos produits et gérez le stock. Le bouton lien sert au partage public." : "إضافة، تعديل، حذف، مخزون. زر الرابط = للإعلان على فيسبوك."}</p></div><button className="primary-btn" onClick={onAdd}><Plus size={17}/> {t.addProduct}</button></div>{products.length === 0 ? <div className="catalog-empty"><Package size={28}/><strong>لا توجد منتجات ظاهرة حالياً</strong><span>إذا كانت لديك منتجات في قاعدة البيانات، اضغط تحديث الصفحة. وإذا لم تكن موجودة أضف أول منتج من الزر أعلاه.</span><button type="button" className="secondary-btn" onClick={()=>window.location.reload()}>تحديث الصفحة</button></div> : <div className="product-table">{products.map(p=>{const st=p.trackStock?Number(p.stock??0):null;const low=st!==null&&st>0&&st<=lowStockThreshold;const empty=st===0;return <div className="product-row" key={p.id}><img src={p.image || productCharger} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = productCharger; }}/><div className="product-name"><b>{p.name}</b><small>{p.category} · {(p.fulfillmentType||"physical")==="digital"?(language === "fr" ? "Numérique" : "رقمي"):(language === "fr" ? "Physique" : "مادي")}</small>{empty&&<span className="stock-badge out">نفد</span>}{low&&!empty&&<span className="stock-badge low">بقي {st}</span>}</div><div className="product-price"><b>{p.price.toLocaleString("ar-DZ")} دج</b>{p.oldPrice ? <del>{p.oldPrice.toLocaleString("ar-DZ")} دج</del> : <small>بدون سعر قديم</small>}{p.trackStock&&<small style={{display:"block",opacity:.8}}>مخزون: {st ?? "—"}</small>}{p.variants?.length ? <small style={{display:"block",opacity:.8}}>{language === "fr" ? `${p.variants.length} variantes` : `${p.variants.length} متغيرات`}</small> : null}</div><span className="badge">{p.badge}</span><div className="row-actions"><button type="button" onClick={()=>copyLink(p.id)} aria-label="نسخ رابط المنتج" title="نسخ رابط للإعلان"><Link2 size={16}/></button><button onClick={()=>onEdit(p)} aria-label="تعديل"><Pencil size={16}/></button><button onClick={()=>onDelete(p.id)} aria-label="حذف" className="danger"><Trash2 size={16}/></button></div></div>})}</div>} </div></div>}
function MediaPanel({products,onUpload,language}:{products:Product[],onUpload:(file:File,id:string)=>void,language:LanguageCode}){return <div className="ab-content"><div className="panel large"><div className="panel-head"><div><span className="ab-kicker">{language === "fr" ? "BIBLIOTHÈQUE D’IMAGES" : "MEDIA LIBRARY"}</span><h3>صور المنتجات</h3><p>{language === "fr" ? "Téléversez une nouvelle image pour un produit et elle apparaîtra immédiatement dans l’aperçu." : "ارفع صورة جديدة لأي منتج وستظهر مباشرة في المعاينة."}</p></div></div><div className="media-grid">{products.map(p=><div className="media-card" key={p.id}><div className="media-preview"><img src={p.image || productCharger} alt={p.name} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = productCharger; }}/><label><Upload size={16}/> تغيير الصورة<input type="file" accept="image/*" onChange={e=>e.target.files?.[0]&&onUpload(e.target.files[0],p.id)}/></label></div><b>{p.name}</b><small>{p.category}</small></div>)}</div></div></div>}
function HomepagePanel({settings,setSettings,language}:{settings:StoreSettings,setSettings:Dispatch<SetStateAction<StoreSettings>>,language:LanguageCode}){const fr=language==="fr";return <div className="ab-content"><div className="panel large"><div className="panel-head"><div><span className="ab-kicker">{fr ? "PAGE D’ACCUEIL" : "HOMEPAGE COPY"}</span><h3>{fr ? "Textes de la page d’accueil" : "نصوص الواجهة الرئيسية"}</h3><p>{fr ? "Modifiez le titre principal, la description et la barre d’annonce sans modifier les fichiers de la page." : "غيّر العنوان الرئيسي، الوصف وشريط الإعلان دون تعديل ملفات الصفحة."}</p></div></div><div className="form-grid"><Field label={fr ? "Grand titre" : "العنوان الكبير"} value={settings.heroTitle} onChange={v=>setSettings(s=>({...s,heroTitle:v}))}/><Field label={fr ? "Partie mise en avant" : "الجزء المميز"} value={settings.heroEmphasis} onChange={v=>setSettings(s=>({...s,heroEmphasis:v}))}/><label className="ab-field full"><span>{fr ? "Description du hero" : "وصف البطل Hero"}</span><textarea value={settings.heroDescription} onChange={e=>setSettings(s=>({...s,heroDescription:e.target.value}))}/></label><Field label={fr ? "Titre du contact" : "عنوان التواصل"} value={settings.contactTitle} onChange={v=>setSettings(s=>({...s,contactTitle:v}))}/><Field label={fr ? "Partie mise en avant du contact" : "الجزء المميز للتواصل"} value={settings.contactEmphasis} onChange={v=>setSettings(s=>({...s,contactEmphasis:v}))}/></div></div></div>}
function ChannelsPanel({settings,setSettings,channels,setChannels,socialLinks,setSocialLinks,language,t}:{settings:StoreSettings;setSettings:Dispatch<SetStateAction<StoreSettings>>;channels:ChannelState;setChannels:Dispatch<SetStateAction<ChannelState>>;socialLinks:Record<string,string>;setSocialLinks:Dispatch<SetStateAction<Record<string,string>>>;language:LanguageCode;t:DashboardCopy}){
  const items=[
    ["Facebook", language === "fr" ? "Page de la boutique et communauté" : "صفحة المتجر والتفاعل"],
    ["Instagram", language === "fr" ? "Photos, offres et contenu" : "الصور والعروض والمحتوى"],
    ["Telegram", language === "fr" ? "Canal de la boutique et commandes" : "قناة المتجر والطلبات"],
    ["TikTok", language === "fr" ? "Vidéos et offres courtes" : "الفيديوهات والعروض القصيرة"],
  ] as const;
  const linkLabel = (name: string) => language === "fr" ? `Lien ${name}` : `رابط ${name}`;
  return <div className="ab-content">
    <div className="panel large">
      <div className="panel-head"><div><span className="ab-kicker">{language === "fr" ? "RÉSEAUX SOCIAUX" : "SOCIAL PRESENCE"}</span><h3>{t.social}</h3><p>{language === "fr" ? "Ajoutez vos liens. Une icône apparaît dans le footer public uniquement si le réseau est activé et possède une URL valide." : "أضف روابط صفحاتك. تظهر الأيقونة في Footer المتجر فقط عند تفعيل الشبكة ووجود رابط صالح."}</p></div></div>
      <div className="social-settings-grid">
        {items.map(([name,desc])=>{const on=Boolean(channels[name]);return <div className={`social-setting-card ${on?'is-on':''}`} key={name}>
          <div className="social-setting-top"><div className={`social-setting-icon social-setting-${name.toLowerCase()}`}><SocialIcon platform={name} /></div><div><b>{name}</b><small>{desc}</small></div><button type="button" className={`switch ${on?'is-on':''}`} aria-pressed={on} aria-label={language === "fr" ? `${on ? "Désactiver" : "Activer"} ${name}` : `${on ? "تعطيل" : "تفعيل"} ${name}`} onClick={()=>setChannels(prev=>({...prev,[name]:!prev[name]}))}><i/></button></div>
          <Field label={linkLabel(name)} value={socialLinks[name] || ""} onChange={v=>setSocialLinks(prev=>({...prev,[name]:v}))} placeholder={name === "Facebook" ? "https://facebook.com/..." : name === "Instagram" ? "https://instagram.com/..." : name === "Telegram" ? "https://t.me/..." : "https://tiktok.com/@..."}/>
        </div>})}
      </div>
      <div className="info-box"><Zap size={18}/><div><b>{language === "fr" ? "Conseil professionnel" : "نصيحة احترافية"}</b><p>{language === "fr" ? "Utilisez le lien direct de votre page ou profil. Après l’enregistrement, les réseaux activés avec une URL valide apparaissent automatiquement dans le footer de la boutique." : "استخدم الرابط المباشر لصفحة المتجر أو الحساب. بعد الحفظ ستظهر الشبكات المفعلة ذات الروابط الصالحة تلقائياً في Footer المتجر."}</p></div></div>
      <div className="form-grid one"><Field label={language === "fr" ? "Numéro WhatsApp" : "رقم واتساب"} value={settings.whatsapp} onChange={v=>setSettings(s=>({...s,whatsapp:v}))}/></div>
    </div>
  </div>
}
function SettingsPanel(){return <div className="ab-content"><div className="panel large"><div className="panel-head"><div><span className="ab-kicker">SYSTEM</span><h3>إعدادات المتجر</h3><p>إعدادات عامة للوحة التحكم.</p></div></div><div className="settings-list"><div><b>حفظ محلي</b><span>التغييرات تحفظ في المتصفح حالياً.</span><Check size={17}/></div><div><b>واجهة RTL</b><span>دعم كامل للغة العربية واتجاه RTL.</span><Check size={17}/></div><div><b>Responsive</b><span>اللوحة تعمل على الهاتف والكمبيوتر.</span><Check size={17}/></div></div></div></div>}
function ProductModal({
  product,
  onChange,
  onClose,
  onSave,
  onUpload,
  uploadRef,
  uploading,
  clothingMode,
  language,
}: {
  product: Product;
  onChange: (p: Partial<Product>) => void;
  onClose: () => void;
  onSave: () => void;
  onUpload: (f: File) => void;
  uploadRef: RefObject<HTMLInputElement | null>;
  uploading?: boolean;
  clothingMode?: boolean;
  language?: LanguageCode;
}) {
  const variants = product.variants || [];
  const fr = language === "fr";
  const [customTailleOpen, setCustomTailleOpen] = useState<Record<number, boolean>>({});
  const [customPointureOpen, setCustomPointureOpen] = useState<Record<number, boolean>>({});
  const updateVariant = (index: number, patch: Partial<NonNullable<Product["variants"]>[number]>) => {
    const next = [...variants];
    next[index] = {
      ...next[index],
      ...patch,
      price: Number(patch.price ?? next[index]?.price ?? product.price) || 0,
      stock: Number(patch.stock ?? next[index]?.stock ?? 0) || 0,
    };
    onChange({ variants: next });
  };
  const addVariant = () =>
    onChange({
      variants: [...variants, { color: "", taille: "", pointure: "", price: product.price, stock: 0, is_active: true }],
    });
  const removeVariant = (index: number) => onChange({ variants: variants.filter((_, i) => i !== index) });

  return (
    <div className="modal-backdrop">
      <div className="product-modal">
        <div className="modal-head">
          <div>
            <span className="ab-kicker">PRODUCT EDITOR</span>
            <h3>{fr ? "Modifier le produit" : "تعديل المنتج"}</h3>
          </div>
          <button onClick={onClose}><X size={18}/></button>
        </div>
        <div className="modal-body">
          <div className="modal-image">
            <img src={product.image || productCharger} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = productCharger; }}/>
            <button disabled={uploading} onClick={() => uploadRef.current?.click()}>
              <Upload size={15}/> {uploading ? (fr ? "Téléversement…" : "...جاري الرفع") : (fr ? "Modifier l’image" : "تغيير الصورة")}
            </button>
            <input ref={uploadRef} type="file" accept="image/*" hidden onChange={e => e.target.files?.[0] && onUpload(e.target.files[0])}/>
          </div>
          <div className="modal-fields">
            <Field label={fr ? "Nom du produit" : "اسم المنتج"} value={product.name} onChange={v => onChange({ name: v })}/>
            <Field label={fr ? "Catégorie" : "التصنيف"} value={product.category} onChange={v => onChange({ category: v })}/>
            <label className="ab-field"><span>{fr ? "Type de produit" : "نوع المنتج"}</span><select value={product.fulfillmentType || "physical"} onChange={e=>onChange({fulfillmentType:e.target.value as "physical"|"digital"})}><option value="physical">{fr?"Physique · livraison":"مادي · يحتاج توصيلًا"}</option><option value="digital">{fr?"Numérique · remise manuelle":"رقمي · تسليم يدوي"}</option></select></label>
            {product.fulfillmentType === "digital" && <label className="ab-field full"><span>{fr ? "Instructions de remise (internes au commerçant)" : "تعليمات التسليم الرقمي (للتاجر)"}</span><textarea value={product.digitalDeliveryNote || ""} onChange={e=>onChange({digitalDeliveryNote:e.target.value})} placeholder={fr?"Ex. envoyer le fichier après vérification du paiement":"مثال: أرسل الملف بعد التحقق من الدفع"}/><small>{fr?"Ne collez aucun lien privé. La plateforme n’effectue pas encore de livraison automatique sécurisée.":"لا تضع رابطًا خاصًا هنا. التسليم التلقائي الآمن غير مفعّل بعد."}</small></label>}
            <Field label={fr ? "Prix de base (DZD)" : "السعر الأساسي (دج)"} value={String(product.price)} onChange={v => onChange({ price: Number(v) || 0 })}/>
            <Field label={fr ? "Ancien prix (facultatif)" : "السعر القديم (اختياري)"} value={product.oldPrice ? String(product.oldPrice) : ""} onChange={v => onChange({ oldPrice: v ? Number(v) : null })}/>
            <Field label={fr ? "Badge" : "الشارة"} value={product.badge} onChange={v => onChange({ badge: v })}/>
            <label className="ab-field">
              <span>{fr ? "Suivi du stock" : "تتبع المخزون"}</span>
              <select value={product.trackStock ? "1" : "0"} onChange={e => onChange({ trackStock: e.target.value === "1", stock: e.target.value === "1" ? (product.stock ?? 0) : null })} style={{width:"100%",padding:"10px",borderRadius:10}}>
                <option value="0">{fr ? "Non" : "لا"}</option><option value="1">{fr ? "Oui" : "نعم"}</option>
              </select>
            </label>
            {product.trackStock && <Field label={fr ? "Quantité" : "الكمية"} value={String(product.stock ?? 0)} onChange={v => onChange({ stock: Number(v) || 0 })}/>}
            <label className="ab-field full"><span>{fr ? "Description" : "الوصف"}</span><textarea value={product.description} onChange={e => onChange({ description: e.target.value })}/></label>
            {clothingMode && (
              <div className="ab-field full variant-editor-box">
                <div className="variant-editor-head">
                  <div><b>{fr ? "Variantes" : "المتغيرات"}</b><small>{fr ? "Couleur · taille / pointure · prix · stock" : "اللون · المقاس / Pointure · السعر · المخزون"}</small></div>
                  <button type="button" className="primary-btn" onClick={addVariant}><Plus size={15}/> {fr ? "Ajouter une variante" : "إضافة Variant"}</button>
                </div>
                {variants.length === 0 ? (
                  <p className="variant-empty">{fr ? "Aucune variante. Ajoutez-en une si le produit existe en plusieurs couleurs ou tailles." : "لا توجد Variants. أضف أول Variant إذا كان المنتج له ألوان أو مقاسات مختلفة."}</p>
                ) : (
                  <div className="variant-editor-list">
                    {variants.map((v, i) => (
                      <div className="variant-editor-row" key={v.id || i}>
                        <input placeholder={fr ? "Couleur" : "اللون"} value={v.color || ""} onChange={e => updateVariant(i, { color: e.target.value })}/>
                        {(() => {
                          const tailleOptions = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
                          const tailleIsCustom = Boolean(v.taille) && !tailleOptions.includes(v.taille || "");
                          return (
                            <div className="variant-choice-field">
                              <label>{fr ? "Taille" : "المقاس"}</label>
                              <select
                                value={tailleIsCustom ? "__custom__" : (v.taille || "")}
                                onChange={e => {
                                  const value = e.target.value;
                                  if (value === "__custom__") {
                                    setCustomTailleOpen(prev => ({ ...prev, [i]: true }));
                                    if (!tailleIsCustom) updateVariant(i, { taille: "" });
                                    return;
                                  }
                                  setCustomTailleOpen(prev => ({ ...prev, [i]: false }));
                                  updateVariant(i, { taille: value });
                                }}
                              >
                                <option value="">{fr ? "Taille" : "المقاس"}</option>
                                {tailleOptions.map(size => <option key={size} value={size}>{size}</option>)}
                                <option value="__custom__">Personnalisé / مخصص</option>
                              </select>
                              {(tailleIsCustom || customTailleOpen[i]) && (
                                <input
                                  value={v.taille || ""}
                                  placeholder={fr ? "Valeur personnalisée" : "قيمة مخصصة"}
                                  onChange={e => updateVariant(i, { taille: e.target.value })}
                                />
                              )}
                            </div>
                          );
                        })()}
                        {(() => {
                          const pointureOptions = Array.from({ length: 12 }, (_, n) => String(n + 35));
                          const pointureIsCustom = Boolean(v.pointure) && !pointureOptions.includes(v.pointure || "");
                          return (
                            <div className="variant-choice-field">
                              <label>{fr ? "Pointure" : "مقاس الحذاء"}</label>
                              <select
                                value={pointureIsCustom ? "__custom__" : (v.pointure || "")}
                                onChange={e => {
                                  const value = e.target.value;
                                  if (value === "__custom__") {
                                    setCustomPointureOpen(prev => ({ ...prev, [i]: true }));
                                    if (!pointureIsCustom) updateVariant(i, { pointure: "" });
                                    return;
                                  }
                                  setCustomPointureOpen(prev => ({ ...prev, [i]: false }));
                                  updateVariant(i, { pointure: value });
                                }}
                              >
                                <option value="">{fr ? "Pointure" : "مقاس الحذاء"}</option>
                                {pointureOptions.map(size => <option key={size} value={size}>{size}</option>)}
                                <option value="__custom__">Personnalisé / مخصص</option>
                              </select>
                              {(pointureIsCustom || customPointureOpen[i]) && (
                                <input
                                  value={v.pointure || ""}
                                  placeholder={fr ? "Valeur personnalisée" : "قيمة مخصصة"}
                                  onChange={e => updateVariant(i, { pointure: e.target.value })}
                                />
                              )}
                            </div>
                          );
                        })()}
                        <input type="number" min="0" placeholder={fr ? "Prix" : "السعر"} value={String(v.price ?? product.price)} onChange={e => updateVariant(i, { price: Number(e.target.value) || 0 })}/>
                        <input type="number" min="0" placeholder={fr ? "Stock" : "المخزون"} value={String(v.stock ?? 0)} onChange={e => updateVariant(i, { stock: Number(e.target.value) || 0 })}/>
                        <button type="button" className="icon-btn-danger" title={fr ? "Supprimer" : "حذف"} onClick={() => removeVariant(i)}><Trash2 size={15}/></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="modal-footer">
          <button className="ghost-btn" onClick={onClose}>{fr ? "Annuler" : "إلغاء"}</button>
          <button className="save-btn" onClick={onSave}><Save size={16}/> {fr ? "Enregistrer" : "حفظ المنتج"}</button>
        </div>
      </div>
    </div>
  );
}
