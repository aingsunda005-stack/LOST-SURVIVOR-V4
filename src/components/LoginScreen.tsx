import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bug,
  Check,
  CheckCircle2,
  Eye,
  Headset,
  HelpCircle,
  KeyRound,
  Languages,
  Loader2,
  Mail,
  Server,
  ShieldCheck,
  UserRound,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { LoginArenaScene3D } from '../engine/LoginArenaScene3D';
import { AuthProviderType, LanguageCode } from '../game/types';
import { AuthProviderStatusInfo, fetchAuthProvidersStatus } from '../services/firebaseClient';
import { ORIGINAL_LOGO_SRC } from './LoadingScreens';

interface LoginScreenProps {
  onLoginGuest: () => Promise<void>;
  onLoginGoogle: () => Promise<void>;
  onLoginFacebook: () => Promise<void>;
  onLoginVk: () => Promise<void>;
  onLoginX: () => Promise<void>;
  authError: string;
  offlineNotice?: string;
  initialLanguage?: LanguageCode;
  onLanguageChange?: (lang: LanguageCode) => void;
}

const COPY = {
  id: {
    selectAccount: 'PILIH AKUN',
    fb: 'Masuk dengan Facebook',
    google: 'Masuk dengan Google',
    vk: 'Masuk dengan VK',
    x: 'Masuk dengan X',
    guest: 'Akun Tamu',
    connecting: 'Menghubungkan...',
    creatingGuest: 'Menyiapkan Akun Tamu...',
    agreePrefix: 'Saya menyetujui',
    terms: 'Ketentuan Layanan',
    and: 'dan',
    privacy: 'Kebijakan Privasi',
    mustAgreeError: 'Harap setujui Ketentuan Layanan dan Kebijakan Privasi sebelum masuk.',
    customerService: 'CUSTOMER SERVICE',
    serverOnline: 'Server Online',
    serverOffline: 'Server Offline',
    wifiOnline: 'Wi-Fi Terhubung',
    wifiOffline: 'Offline',
    reopenPanel: 'Buka Panel Login',
    cinemaModeHint: 'Mode Pratinjau Arena 3D',
    termsTitle: 'Ketentuan Layanan — LAST SURVIVOR',
    privacyTitle: 'Kebijakan Privasi — LAST SURVIVOR',
    close: 'Tutup',
    csTitle: 'Customer Service & Pusat Bantuan',
    csSubtitle: 'Dukungan resmi akun, pemulihan progres, dan laporan bug LAST SURVIVOR.',
    csTabs: {
      account: 'Bantuan Akun',
      login: 'Masalah Login',
      recovery: 'Pemulihan Akun',
      bug: 'Laporan Bug',
      contact: 'Kontak Dukungan',
    },
  },
  en: {
    selectAccount: 'SELECT ACCOUNT',
    fb: 'Sign in with Facebook',
    google: 'Sign in with Google',
    vk: 'Sign in with VK',
    x: 'Sign in with X',
    guest: 'Guest Account',
    connecting: 'Connecting...',
    creatingGuest: 'Preparing Guest...',
    agreePrefix: 'I agree to the',
    terms: 'Terms of Service',
    and: 'and',
    privacy: 'Privacy Policy',
    mustAgreeError: 'Please agree to the Terms of Service and Privacy Policy before signing in.',
    customerService: 'CUSTOMER SERVICE',
    serverOnline: 'Server Online',
    serverOffline: 'Server Offline',
    wifiOnline: 'Connected',
    wifiOffline: 'Offline',
    reopenPanel: 'Open Login Panel',
    cinemaModeHint: '3D Arena Preview Mode',
    termsTitle: 'Terms of Service — LAST SURVIVOR',
    privacyTitle: 'Privacy Policy — LAST SURVIVOR',
    close: 'Close',
    csTitle: 'Customer Service & Support Center',
    csSubtitle: 'Official account assistance, recovery requests, and bug reporting for LAST SURVIVOR.',
    csTabs: {
      account: 'Account Help',
      login: 'Login Issues',
      recovery: 'Account Recovery',
      bug: 'Bug Report',
      contact: 'Support Contact',
    },
  },
} as const;

const FacebookLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#FFFFFF" />
    <path
      fill="#3B5998"
      d="M13.5 20.5v-6.8h2.25l.34-2.62H13.5V9.41c0-.76.21-1.27 1.3-1.27h1.38V5.81c-.24-.03-1.06-.1-2.02-.1-2 0-3.36 1.22-3.36 3.45v1.92H8.55v2.62h2.25v6.8h2.7Z"
    />
  </svg>
);

const GoogleLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.73-2.46 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.02A11.97 11.97 0 0 0 0 11.7c0 1.93.46 3.76 1.02 5.45l4.01-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.25l4.01 3.14C6.01 6.44 8.76 4.75 12 4.75Z"
    />
  </svg>
);

const VkLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#FFFFFF"
      d="M12.92 17.5c-5.47 0-8.59-3.75-8.72-10h2.74c.09 4.59 2.11 6.53 3.72 6.93V7.5h2.58v3.95c1.58-.17 3.24-1.97 3.8-3.95h2.58c-.43 2.44-2.23 4.24-3.51 4.98 1.28.6 3.33 2.17 4.11 5.02h-2.84c-.61-1.9-2.13-3.37-4.14-3.57v3.57h-.32Z"
    />
  </svg>
);

const XLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#FFFFFF"
      d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
    />
  </svg>
);

type SupportTabId = 'account' | 'login' | 'recovery' | 'bug' | 'contact';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginGuest,
  onLoginGoogle,
  onLoginFacebook,
  onLoginVk,
  onLoginX,
  authError,
  offlineNotice,
  initialLanguage = 'id',
  onLanguageChange,
}) => {
  const [lang, setLang] = useState<LanguageCode>(initialLanguage);
  const [busyProvider, setBusyProvider] = useState<AuthProviderType | null>(null);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [localValidationError, setLocalValidationError] = useState('');
  const [panelHidden, setPanelHidden] = useState(false);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [providersStatus, setProvidersStatus] = useState<Record<
    AuthProviderType,
    AuthProviderStatusInfo
  > | null>(null);

  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [csModalOpen, setCsModalOpen] = useState(false);
  const [csTab, setCsTab] = useState<SupportTabId>('account');

  // Support ticket form states (Recovery + Bug Report)
  const [ticketPlayerCode, setTicketPlayerCode] = useState('');
  const [ticketEmail, setTicketEmail] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketResult, setTicketResult] = useState<{
    ok: boolean;
    ticketId?: string;
    message: string;
  } | null>(null);

  const t = COPY[lang];

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine !== false);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);

    let cancelled = false;
    const probeServerAndProviders = async () => {
      try {
        const [healthOk, provs] = await Promise.all([
          fetch('/api/health', { cache: 'no-store' })
            .then((r) => r.ok)
            .catch(() => false),
          fetchAuthProvidersStatus(),
        ]);
        if (!cancelled) {
          setServerOnline(healthOk);
          setProvidersStatus(provs);
        }
      } catch {
        if (!cancelled) setServerOnline(false);
      }
    };
    void probeServerAndProviders();

    return () => {
      cancelled = true;
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  const toggleLang = () => {
    const next: LanguageCode = lang === 'id' ? 'en' : 'id';
    setLang(next);
    onLanguageChange?.(next);
  };

  const runLogin = async (provider: AuthProviderType, fn: () => Promise<void>) => {
    if (busyProvider) return;
    setLocalValidationError('');
    if (!agreedTerms) {
      setLocalValidationError(t.mustAgreeError);
      return;
    }
    setBusyProvider(provider);
    try {
      await fn();
    } finally {
      setBusyProvider(null);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketSubmitting) return;
    setTicketResult(null);
    setTicketSubmitting(true);
    const category = csTab === 'recovery' ? 'account_recovery' : 'bug_report';
    try {
      const res = await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          playerCode: ticketPlayerCode,
          contactEmail: ticketEmail,
          subject: ticketSubject,
          description: ticketDesc,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ticketId?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setTicketResult({
          ok: false,
          message:
            data?.error ||
            (lang === 'id'
              ? 'Gagal mengirim laporan. Periksa data isian.'
              : 'Failed to submit report. Please check your entries.'),
        });
      } else {
        setTicketResult({
          ok: true,
          ticketId: data.ticketId,
          message:
            lang === 'id'
              ? `Tiket dukungan diterima! Nomor tiket: ${data.ticketId}`
              : `Support ticket received! Ticket ID: ${data.ticketId}`,
        });
        setTicketSubject('');
        setTicketDesc('');
      }
    } catch {
      setTicketResult({
        ok: false,
        message:
          lang === 'id'
            ? 'Tidak dapat terhubung ke server dukungan.'
            : 'Unable to reach support server.',
      });
    } finally {
      setTicketSubmitting(false);
    }
  };

  const displayedError = localValidationError || authError;

  return (
    <div
      data-testid="login-screen"
      className="fixed inset-0 z-50 overflow-hidden text-slate-100 select-none"
    >
      {/* A. Real-Time Animated 3D Battle Royale Arena Background */}
      <LoginArenaScene3D />

      {/* Main Landscape 16:9 UI Layer */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between px-3 py-2 sm:px-6 sm:py-3 pointer-events-none">
        {/* TOP HEADER ROW: Spacer Left | Proportional Original Logo Center | Status & Controls Right */}
        <div className="relative flex items-start justify-between w-full shrink-0 pt-0.5">
          {/* Left Status Pill (Server Status on sm+) */}
          <div className="hidden sm:flex items-center gap-2 pointer-events-auto">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#070b14]/85 border border-slate-700/80 text-[11px] font-medium text-slate-200">
              <Server
                className={`w-3.5 h-3.5 ${
                  serverOnline === false
                    ? 'text-red-400'
                    : serverOnline === true
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              />
              <span>
                {serverOnline === false ? t.serverOffline : t.serverOnline}
              </span>
            </div>
          </div>

          {/* B. Center Top: Original LAST SURVIVOR Logo (Unaltered) */}
          <div className="mx-auto flex flex-col items-center pointer-events-auto">
            <img
              src={ORIGINAL_LOGO_SRC}
              alt="LAST SURVIVOR"
              draggable={false}
              className="h-12 sm:h-16 md:h-[74px] w-auto object-contain drop-shadow-[0_0_24px_rgba(249,115,22,0.45)]"
            />
          </div>

          {/* K. Top Right Bar: Wi-Fi | Customer Service | Language | Server Status */}
          <div className="absolute right-0 top-0.5 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
            <div
              title={isOnline ? t.wifiOnline : t.wifiOffline}
              className="flex items-center gap-1 px-2 py-1.5 bg-[#070b14]/85 border border-slate-700/80 text-[11px] font-medium"
            >
              {isOnline ? (
                <Wifi className="w-4 h-4 text-emerald-400" />
              ) : (
                <WifiOff className="w-4 h-4 text-amber-400" />
              )}
              <span className="hidden md:inline text-slate-200">
                {isOnline ? t.wifiOnline : t.wifiOffline}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setCsTab('account');
                setCsModalOpen(true);
              }}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-[#070b14]/85 hover:bg-[#101829] border border-slate-700/90 hover:border-amber-400/70 text-[11px] font-semibold tracking-wide text-slate-100 transition-colors cursor-pointer"
            >
              <Headset className="w-4 h-4 text-amber-400" />
              <span className="hidden lg:inline">{t.customerService}</span>
            </button>

            <button
              type="button"
              data-testid="login-lang-toggle"
              onClick={toggleLang}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-[#070b14]/85 hover:bg-[#101829] border border-slate-700/90 hover:border-amber-400/70 text-[11px] font-bold tracking-wider text-slate-100 transition-colors cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang.toUpperCase()}</span>
            </button>
          </div>
        </div>

        {/* CENTER SECTION: C. PILIH AKUN Translucent Sci-Fi Login Panel */}
        <div className="flex-1 flex flex-col items-center justify-center min-h-0 py-1">
          {panelHidden ? (
            <div className="pointer-events-auto flex flex-col items-center gap-2 animate-ls-panel-in">
              <span className="px-3 py-1 bg-[#06090f]/85 border border-amber-500/60 text-[11px] text-amber-200 tracking-wider uppercase font-display">
                {t.cinemaModeHint}
              </span>
              <button
                type="button"
                onClick={() => setPanelHidden(false)}
                className="px-5 py-2.5 bg-[#090d16]/90 hover:bg-[#131b2b] border border-amber-400 text-amber-300 font-display font-bold text-xs tracking-wider uppercase flex items-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.3)] cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>{t.reopenPanel}</span>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-[330px] sm:max-w-[382px] flex flex-col items-center pointer-events-auto animate-ls-panel-in">
              {/* Futuristic Golden-Orange Bordered Panel */}
              <div className="relative w-full bg-[#05080f]/80 border border-amber-500/80 shadow-[0_0_32px_rgba(245,158,11,0.24),inset_0_0_24px_rgba(0,0,0,0.65)] px-3.5 pt-2.5 pb-3.5 sm:px-5 sm:pt-3 sm:pb-4 max-h-[calc(100dvh-118px)] overflow-y-auto ls-scroll">
                {/* Chamfered Corner Accents */}
                <span className="pointer-events-none absolute -top-[1px] -left-[1px] w-4 h-4 border-t-2 border-l-2 border-amber-300" />
                <span className="pointer-events-none absolute -top-[1px] -right-[1px] w-4 h-4 border-t-2 border-r-2 border-amber-300" />
                <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] w-4 h-4 border-b-2 border-l-2 border-amber-300" />
                <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] w-4 h-4 border-b-2 border-r-2 border-amber-300" />

                {/* Top Sci-Fi Header Bar + Close Button */}
                <div className="relative flex items-center justify-center pb-2 mb-2.5 border-b border-amber-500/35">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-block w-6 h-[2px] bg-gradient-to-r from-transparent to-amber-400" />
                    <h1 className="font-display text-base sm:text-lg font-bold tracking-[0.14em] text-white uppercase">
                      {t.selectAccount}
                    </h1>
                    <span className="hidden sm:inline-block w-6 h-[2px] bg-gradient-to-l from-transparent to-amber-400" />
                  </div>
                  <button
                    type="button"
                    aria-label="Tutup panel login"
                    onClick={() => setPanelHidden(true)}
                    className="absolute right-0 top-0 p-1 text-amber-300/90 hover:text-amber-200 hover:bg-amber-500/15 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>

                {/* Offline & Error Banners */}
                {offlineNotice && (
                  <div className="mb-2 bg-amber-950/80 border border-amber-500/60 px-2.5 py-1.5 text-[11px] text-amber-200 flex items-start gap-2">
                    <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{offlineNotice}</span>
                  </div>
                )}

                {displayedError && (
                  <div
                    data-testid="login-error"
                    className="mb-2 bg-red-950/90 border border-red-500/80 px-2.5 py-1.5 text-[11px] text-red-100 flex items-start gap-2"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    <span>{displayedError}</span>
                  </div>
                )}

                {/* D. Five Vertical Login Buttons */}
                <div className="space-y-2">
                  {/* 1. MASUK DENGAN FACEBOOK */}
                  <button
                    type="button"
                    data-testid="login-facebook-btn"
                    disabled={busyProvider !== null}
                    onClick={() => runLogin('facebook', onLoginFacebook)}
                    className="group relative w-full min-h-[40px] sm:min-h-[44px] px-3.5 py-2 bg-[#3b5998] hover:bg-[#4667ae] active:scale-[0.985] border border-blue-300/35 rounded-[3px] text-white font-semibold text-xs sm:text-sm tracking-wide flex items-center justify-center transition-all shadow-md hover:shadow-[0_0_16px_rgba(59,89,152,0.55)] disabled:opacity-60 cursor-pointer"
                  >
                    <span className="absolute left-3 flex items-center">
                      {busyProvider === 'facebook' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <FacebookLogo />
                      )}
                    </span>
                    <span className="pl-5">
                      {busyProvider === 'facebook' ? t.connecting : t.fb}
                    </span>
                  </button>

                  {/* 2. MASUK DENGAN GOOGLE */}
                  <button
                    type="button"
                    data-testid="login-google-btn"
                    disabled={busyProvider !== null}
                    onClick={() => runLogin('google', onLoginGoogle)}
                    className="group relative w-full min-h-[40px] sm:min-h-[44px] px-3.5 py-2 bg-[#f3f5f8] hover:bg-white active:scale-[0.985] border border-white/80 rounded-[3px] text-[#1f2937] font-semibold text-xs sm:text-sm tracking-wide flex items-center justify-center transition-all shadow-md hover:shadow-[0_0_16px_rgba(255,255,255,0.45)] disabled:opacity-60 cursor-pointer"
                  >
                    <span className="absolute left-3 flex items-center">
                      {busyProvider === 'google' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                      ) : (
                        <GoogleLogo />
                      )}
                    </span>
                    <span className="pl-5">
                      {busyProvider === 'google' ? t.connecting : t.google}
                    </span>
                  </button>

                  {/* 3. MASUK DENGAN VK */}
                  <button
                    type="button"
                    data-testid="login-vk-btn"
                    disabled={busyProvider !== null}
                    onClick={() => runLogin('vk', onLoginVk)}
                    className="group relative w-full min-h-[40px] sm:min-h-[44px] px-3.5 py-2 bg-[#4680c2] hover:bg-[#528fd6] active:scale-[0.985] border border-sky-300/35 rounded-[3px] text-white font-semibold text-xs sm:text-sm tracking-wide flex items-center justify-center transition-all shadow-md hover:shadow-[0_0_16px_rgba(70,128,194,0.55)] disabled:opacity-60 cursor-pointer"
                  >
                    <span className="absolute left-3 flex items-center">
                      {busyProvider === 'vk' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <VkLogo />
                      )}
                    </span>
                    <span className="pl-5">
                      {busyProvider === 'vk' ? t.connecting : t.vk}
                    </span>
                    {providersStatus && !providersStatus.vk.configured && (
                      <span className="hidden sm:inline-block absolute right-2.5 text-[9px] uppercase tracking-wider px-1.5 py-0.5 bg-black/30 text-sky-100/90">
                        OAuth
                      </span>
                    )}
                  </button>

                  {/* 4. MASUK DENGAN X */}
                  <button
                    type="button"
                    data-testid="login-x-btn"
                    disabled={busyProvider !== null}
                    onClick={() => runLogin('x', onLoginX)}
                    className="group relative w-full min-h-[40px] sm:min-h-[44px] px-3.5 py-2 bg-[#0c141d] hover:bg-[#14202e] active:scale-[0.985] border border-slate-600/80 hover:border-slate-400 rounded-[3px] text-white font-semibold text-xs sm:text-sm tracking-wide flex items-center justify-center transition-all shadow-md hover:shadow-[0_0_16px_rgba(148,163,184,0.3)] disabled:opacity-60 cursor-pointer"
                  >
                    <span className="absolute left-3 flex items-center">
                      {busyProvider === 'x' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <XLogo />
                      )}
                    </span>
                    <span className="pl-5">
                      {busyProvider === 'x' ? t.connecting : t.x}
                    </span>
                    {providersStatus && !providersStatus.x.configured && (
                      <span className="hidden sm:inline-block absolute right-2.5 text-[9px] uppercase tracking-wider px-1.5 py-0.5 bg-white/10 text-slate-300">
                        OAuth
                      </span>
                    )}
                  </button>

                  {/* 5. AKUN TAMU (Compact Centered Button matching Reference) */}
                  <div className="pt-1 flex justify-center">
                    <button
                      type="button"
                      data-testid="login-guest-btn"
                      disabled={busyProvider !== null}
                      onClick={() => runLogin('guest', onLoginGuest)}
                      className="relative w-[70%] sm:w-[64%] min-h-[38px] sm:min-h-[42px] px-3 py-1.5 bg-[#2a313b] hover:bg-[#353e4b] active:scale-[0.985] border border-slate-500/80 hover:border-amber-400/80 rounded-[3px] text-white font-semibold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-[0_0_14px_rgba(245,158,11,0.3)] disabled:opacity-60 cursor-pointer"
                    >
                      {busyProvider === 'guest' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                      ) : (
                        <UserRound className="w-4 h-4 text-slate-100 shrink-0" />
                      )}
                      <span>{busyProvider === 'guest' ? t.creatingGuest : t.guest}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* I. Terms & Privacy Checkbox Below Panel */}
              <div className="mt-2 flex items-center justify-center gap-2 text-[11px] sm:text-xs text-slate-200 px-2 text-center">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={agreedTerms}
                  data-testid="login-terms-checkbox"
                  onClick={() => {
                    const next = !agreedTerms;
                    setAgreedTerms(next);
                    if (next) setLocalValidationError('');
                  }}
                  className={`w-4 h-4 shrink-0 border flex items-center justify-center transition-colors cursor-pointer ${
                    agreedTerms
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-[#070b14]/90 border-red-400 text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </button>
                <span className="leading-snug">
                  {t.agreePrefix}{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className="text-amber-400 hover:text-amber-300 underline underline-offset-2 font-semibold cursor-pointer"
                  >
                    {t.terms}
                  </button>{' '}
                  {t.and}{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="text-amber-400 hover:text-amber-300 underline underline-offset-2 font-semibold cursor-pointer"
                  >
                    {t.privacy}
                  </button>
                  .
                </span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM FOOTER: J. Customer Service Bottom Left + Server Info Mobile */}
        <div className="flex items-end justify-between w-full shrink-0 pb-0.5">
          <button
            type="button"
            data-testid="login-cs-btn"
            onClick={() => {
              setCsTab('account');
              setCsModalOpen(true);
            }}
            className="pointer-events-auto group flex flex-col items-center gap-0.5 px-2 py-1 bg-[#070b14]/80 hover:bg-[#101829] border border-slate-700/80 hover:border-amber-400/80 transition-colors cursor-pointer"
          >
            <Headset className="w-5 h-5 text-slate-100 group-hover:text-amber-300 transition-colors" />
            <span className="text-[9px] sm:text-[10px] font-display font-bold tracking-wider text-slate-200 leading-tight text-center">
              {t.customerService}
            </span>
          </button>

          <div className="sm:hidden pointer-events-auto flex items-center gap-1.5 px-2 py-1 bg-[#070b14]/80 border border-slate-700/80 text-[10px] text-slate-300">
            <Server
              className={`w-3 h-3 ${
                serverOnline === false ? 'text-red-400' : 'text-emerald-400'
              }`}
            />
            <span>{serverOnline === false ? t.serverOffline : t.serverOnline}</span>
          </div>
        </div>
      </div>

      {/* LEGAL MODAL: KETENTUAN LAYANAN / KEBIJAKAN PRIVASI */}
      {legalModal && (
        <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#090e1a] border border-amber-500/75 p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h2 className="font-display text-sm sm:text-base font-bold text-amber-400">
                {legalModal === 'terms' ? t.termsTitle : t.privacyTitle}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto ls-scroll text-xs text-slate-300 space-y-2.5 leading-relaxed pr-1">
              {legalModal === 'terms' ? (
                <>
                  <p>
                    1. <strong>Akses Akun & Fair Play:</strong> Setiap akun LAST SURVIVOR wajib dimainkan secara adil tanpa modifikasi klien, eksploitasi bug, atau program otomatisasi pihak ketiga.
                  </p>
                  <p>
                    2. <strong>Akun Tamu (Guest):</strong> Akun Tamu menyimpan progres karakter, rank, senjata, dan item pada perangkat lokal maupun sesi terkait. Disarankan menautkan akun ke Google atau Facebook untuk sinkronisasi lintas perangkat.
                  </p>
                  <p>
                    3. <strong>Item Virtual & Season Pass:</strong> Seluruh Gold, Diamond, tiket Lucky Royale, dan hadiah Season 1: Sakura Blossom berlaku di dalam ekosistem LAST SURVIVOR dan tervalidasi oleh server.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. <strong>Data Autentikasi:</strong> Ketika masuk melalui Google, Facebook, VK, atau X, LAST SURVIVOR hanya menerima pengenal akun resmi (UID), nama tampilan, dan alamat email untuk pembuatan profil pemain.
                  </p>
                  <p>
                    2. <strong>Keamanan Token & Penyimpanan:</strong> Token sesi diverifikasi aman melalui server API LAST SURVIVOR dan data progres profil disimpan di database terproteksi aturan akses per pengguna.
                  </p>
                  <p>
                    3. <strong>Kendali Pengguna:</strong> Kamu dapat menyembunyikan riwayat pertandingan dari profil publik kapan saja melalui menu Pengaturan Akun.
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setAgreedTerms(true);
                  setLocalValidationError('');
                  setLegalModal(null);
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {lang === 'id' ? 'Setuju & Tutup' : 'Agree & Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER SERVICE MODAL (Bantuan Akun, Masalah Login, Pemulihan, Bug, Kontak) */}
      {csModalOpen && (
        <div
          data-testid="cs-modal"
          className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-3 sm:p-5"
        >
          <div className="w-full max-w-2xl bg-[#090e1a] border border-amber-500/80 shadow-2xl flex flex-col max-h-[88dvh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0d1424]">
              <div className="flex items-center gap-2.5">
                <Headset className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold text-white">
                    {t.csTitle}
                  </h2>
                  <p className="text-[11px] text-slate-400">{t.csSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 5 Support Categories Tabs */}
            <div className="flex flex-wrap gap-1 px-4 py-2 bg-[#070b14] border-b border-slate-800">
              {(
                [
                  { id: 'account', label: t.csTabs.account, Icon: ShieldCheck },
                  { id: 'login', label: t.csTabs.login, Icon: HelpCircle },
                  { id: 'recovery', label: t.csTabs.recovery, Icon: KeyRound },
                  { id: 'bug', label: t.csTabs.bug, Icon: Bug },
                  { id: 'contact', label: t.csTabs.contact, Icon: Mail },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCsTab(id);
                    setTicketResult(null);
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    csTab === id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="p-4 overflow-y-auto ls-scroll text-xs text-slate-200 space-y-3">
              {csTab === 'account' && (
                <div className="space-y-2.5">
                  <div className="bg-slate-950/90 border border-slate-800 p-3 space-y-1">
                    <p className="font-bold text-amber-300">Menautkan Akun Tamu (Guest Bind)</p>
                    <p className="text-slate-300 leading-relaxed">
                      Akun Tamu otomatis menyimpan karakter, Gold, Diamond, item Vault, dan statistik pertandingan. Setelah masuk ke Main Lobby, buka <strong>Settings → Account</strong> atau ikon tautan akun di pojok kiri atas untuk menautkan ke Google atau Facebook tanpa kehilangan progres.
                    </p>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800 p-3 space-y-1">
                    <p className="font-bold text-amber-300">Sinkronisasi Lintas Perangkat</p>
                    <p className="text-slate-300 leading-relaxed">
                      Gunakan akun Google atau Facebook yang sama agar profil, Rank, dan Season 1 Pass selalu tersinkronisasi di server LAST SURVIVOR.
                    </p>
                  </div>
                </div>
              )}

              {csTab === 'login' && (
                <div className="space-y-2.5">
                  <div className="bg-slate-950/90 border border-slate-800 p-3 space-y-1.5">
                    <p className="font-bold text-amber-300">Diagnostik Koneksi Saat Ini</p>
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <span>
                        Jaringan:{' '}
                        <strong className={isOnline ? 'text-emerald-400' : 'text-amber-400'}>
                          {isOnline ? 'Terhubung' : 'Offline'}
                        </strong>
                      </span>
                      <span>
                        Server Game:{' '}
                        <strong className={serverOnline ? 'text-emerald-400' : 'text-red-400'}>
                          {serverOnline ? 'Online (OK)' : 'Tidak Terjangkau'}
                        </strong>
                      </span>
                      <span>
                        VK OAuth:{' '}
                        <strong className={providersStatus?.vk.configured ? 'text-emerald-400' : 'text-amber-400'}>
                          {providersStatus?.vk.configured ? 'Aktif' : 'Belum Dikonfigurasi Server'}
                        </strong>
                      </span>
                      <span>
                        X OAuth:{' '}
                        <strong className={providersStatus?.x.configured ? 'text-emerald-400' : 'text-amber-400'}>
                          {providersStatus?.x.configured ? 'Aktif' : 'Belum Dikonfigurasi Server'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800 p-3 space-y-1">
                    <p className="font-bold text-amber-300">Popup Login Diblokir?</p>
                    <p className="text-slate-300 leading-relaxed">
                      Izinkan jendela popup pada browser kamu untuk Google/Facebook/VK/X, atau gunakan <strong>Akun Tamu</strong> untuk langsung bermain dan tautkan akun nanti.
                    </p>
                  </div>
                </div>
              )}

              {(csTab === 'recovery' || csTab === 'bug') && (
                <form onSubmit={handleTicketSubmit} className="space-y-2.5">
                  <p className="text-slate-300">
                    {csTab === 'recovery'
                      ? 'Ajukan pemulihan akun dengan memasukkan Kode Pemain (contoh LS-XXXX) atau email tertaut.'
                      : 'Laporkan kendala grafis, audio, gameplay, atau autentikasi langsung ke tim teknis LAST SURVIVOR.'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={ticketPlayerCode}
                      onChange={(e) => setTicketPlayerCode(e.target.value)}
                      placeholder="Player Code / Nickname (opsional)"
                      className="bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:border-amber-400 outline-none"
                    />
                    <input
                      type="email"
                      value={ticketEmail}
                      onChange={(e) => setTicketEmail(e.target.value)}
                      placeholder="Email kontak balasan (opsional)"
                      className="bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:border-amber-400 outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder={
                      csTab === 'recovery'
                        ? 'Subjek (mis. Kehilangan akses akun Google)'
                        : 'Subjek laporan bug (min 3 karakter)'
                    }
                    className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:border-amber-400 outline-none"
                  />
                  <textarea
                    required
                    minLength={10}
                    rows={3}
                    value={ticketDesc}
                    onChange={(e) => setTicketDesc(e.target.value)}
                    placeholder="Jelaskan detail masalah atau langkah kejadian (min 10 karakter)..."
                    className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:border-amber-400 outline-none"
                  />
                  {ticketResult && (
                    <div
                      data-testid="cs-ticket-result"
                      className={`p-2.5 border flex items-center gap-2 ${
                        ticketResult.ok
                          ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200'
                          : 'bg-red-950/70 border-red-500/70 text-red-200'
                      }`}
                    >
                      {ticketResult.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                      <span>{ticketResult.message}</span>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={ticketSubmitting}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {ticketSubmitting ? 'Mengirim Tiket...' : 'Kirim Tiket Dukungan'}
                  </button>
                </form>
              )}

              {csTab === 'contact' && (
                <div className="space-y-2.5">
                  <div className="bg-slate-950/90 border border-slate-800 p-3 space-y-1.5">
                    <p className="font-bold text-amber-300">Kontak Resmi LAST SURVIVOR</p>
                    <p className="text-slate-300">Email Dukungan: support@lastsurvivor.game</p>
                    <p className="text-slate-300">Jam Operasional: 24/7 Tiket Server &amp; Moderasi</p>
                    <p className="text-slate-400">Estimasi Respons: Maksimal 1x24 jam kerja.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
