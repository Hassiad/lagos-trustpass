import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import toast, { Toaster } from 'react-hot-toast';
import {
  Database,
  FileSpreadsheet,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { TOKEN_STORAGE_KEY, trustPassApi } from './api/client';
import type { ApiTelemetry, AuthSession, StaffUser } from './types';
import { LandingPage } from './components/LandingPage';
import { VerifyAndApplyTab } from './components/VerifyAndApplyTab';
import { TrackRequestTab } from './components/TrackRequestTab';
import { BulkAuditTab } from './components/BulkAuditTab';
import { AdminConsoleTab } from './components/AdminConsoleTab';
import { ServiceRequestsPage } from './components/ServiceRequestsPage';
import { SandboxDirectoryDrawer } from './components/SandboxDirectoryDrawer';
import { StaffLoginModal } from './components/StaffLoginModal';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

type TabKey = 'home' | 'verify' | 'track' | 'batch' | 'admin' | 'cases';

function TrustPassApp() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [selectedLagId, setSelectedLagId] = useState('');
  const [selectedProgrammeCode, setSelectedProgrammeCode] = useState('');
  const [trackRef, setTrackRef] = useState('');
  const [_lastTelemetry, setLastTelemetry] = useState<ApiTelemetry | null>(null);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) return;
    trustPassApi
      .me()
      .then((user) => setStaffUser(user))
      .catch(() => {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setStaffUser(null);
      });
  }, []);

  const handleLoginSuccess = (session: AuthSession) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, session.accessToken);
    setStaffUser(session.user);
    setActiveTab('admin');
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setStaffUser(null);
    if (
      activeTab === 'admin' ||
      activeTab === 'batch' ||
      activeTab === 'cases'
    ) {
      setActiveTab('home');
    }
    toast.success('Signed out of Staff Console');
  };

  const publicTabs: Array<{
    key: TabKey;
    label: string;
    icon: typeof ShieldCheck;
  }> = [
    { key: 'home', label: 'Overview', icon: Home },
    { key: 'verify', label: 'Verify & Apply', icon: ShieldCheck },
    { key: 'track', label: 'Track Request', icon: Search },
  ];

  const staffTabs: Array<{
    key: TabKey;
    label: string;
    icon: typeof ShieldCheck;
  }> = staffUser
    ? [
        ...(staffUser.role === 'ADMIN'
          ? [
              {
                key: 'batch' as TabKey,
                label: 'Bulk Audit',
                icon: FileSpreadsheet,
              },
            ]
          : []),
        {
          key: 'admin',
          label: staffUser.role === 'ADMIN' ? 'Admin & Audit' : 'Review Queue',
          icon: LayoutDashboard,
        },
      ]
    : [];

  const visibleTabs = [...publicTabs, ...staffTabs];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#0A2540] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight sm:text-lg">
                  Lagos TrustPass
                </h1>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                  LagID Powered
                </span>
              </div>
              <p className="text-[11px] text-slate-300 sm:text-xs">
                Verified Resident Service Access & Bulk Beneficiary Reconciliation
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {staffUser && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <Database className="h-3.5 w-3.5 text-emerald-300" />
                <span className="hidden sm:inline">Resident Directory</span>
              </button>
            )}

            {staffUser ? (
              <div className="flex items-center gap-2">
                <div className="hidden rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs ring-1 ring-emerald-400/30 sm:block">
                  <span className="font-semibold text-white">
                    {staffUser.fullName.split('(')[0].trim()}
                  </span>
                  <span className="ml-1.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {staffUser.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500/80"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-400"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Staff Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Responsive Tab Strip */}
        <div className="border-t border-white/10 bg-[#081D33]">
          <nav className="mx-auto flex max-w-7xl items-center justify-between overflow-x-auto px-4 sm:px-6">
            <div className="flex">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition sm:text-sm ${
                      active
                        ? 'border-emerald-400 text-emerald-300'
                        : 'border-transparent text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {!staffUser && (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="hidden items-center gap-1.5 text-[11px] text-slate-300 transition hover:text-emerald-300 md:inline-flex"
              >
                <Lock className="h-3 w-3" /> Authorized Agency Staff Portal · Sign in required
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {activeTab === 'home' && (
          <LandingPage
            staffUser={staffUser}
            onStartVerify={(progCode) => {
              if (progCode) setSelectedProgrammeCode(progCode);
              setActiveTab('verify');
            }}
            onStartTrack={() => setActiveTab('track')}
            onOpenStaffPortal={() => {
              if (staffUser) {
                setActiveTab('admin');
              } else {
                setLoginOpen(true);
              }
            }}
          />
        )}
        {activeTab === 'verify' && (
          <VerifyAndApplyTab
            isStaffAuthenticated={Boolean(staffUser)}
            onOpenDirectory={() => setDrawerOpen(true)}
            selectedLagIdFromDrawer={selectedLagId}
            selectedProgrammeCode={selectedProgrammeCode}
            onTelemetry={setLastTelemetry}
            onTrackReference={(ref) => {
              setTrackRef(ref);
              setActiveTab('track');
            }}
          />
        )}
        {activeTab === 'track' && (
          <TrackRequestTab initialQuery={trackRef} />
        )}
        {activeTab === 'batch' && staffUser?.role === 'ADMIN' && (
          <BulkAuditTab onTelemetry={setLastTelemetry} />
        )}
        {activeTab === 'admin' && staffUser && (
          <AdminConsoleTab
            staffUser={staffUser}
            onViewAllRequests={() => setActiveTab('cases')}
          />
        )}
        {activeTab === 'cases' && staffUser && (
          <ServiceRequestsPage
            staffUser={staffUser}
            onBack={() => setActiveTab('admin')}
          />
        )}
      </main>

      <SandboxDirectoryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectLagId={(id) => {
          setSelectedLagId(id);
          setActiveTab('verify');
        }}
        onTelemetry={setLastTelemetry}
      />

      <StaffLoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster position="top-right" />
      <TrustPassApp />
    </QueryClientProvider>
  );
}
