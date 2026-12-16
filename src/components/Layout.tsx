import { ReactNode } from 'react';
import { FileText, PlusCircle, Settings as SettingsIcon, Package, Scale, LogIn, LogOut, Cloud, CloudUpload } from 'lucide-react';
import { useStore } from '../store';
import { getThemeClasses } from '../utils/theme';

interface LayoutProps {
  children: ReactNode;
  currentView: 'dashboard' | 'create' | 'products' | 'view' | 'settings';
  onNavigate: (view: 'dashboard' | 'create' | 'products' | 'settings') => void;
}

export default function Layout({ children, currentView, onNavigate }: LayoutProps) {
  const { settings, user, authReady, cloudSyncing, authLoading, authError, loginWithGoogle, logout, syncLocalToCloud } = useStore();
  const t = getThemeClasses(settings.themeColor);

  const coreNavItems = [
    { id: 'dashboard', label: 'វិក្កយបត្រ (Invoices)', icon: FileText, viewKeys: ['dashboard', 'view'] },
    { id: 'create', label: 'បង្កើតវិក្កយបត្រថ្មី (New)', icon: PlusCircle, viewKeys: ['create'] },
    { id: 'products', label: 'គ្រប់គ្រងទំនិញ (Products)', icon: Package, viewKeys: ['products'] },
  ];

  const operationsNavItems = [
    { id: 'settings', label: 'ការកំណត់ (Settings)', icon: SettingsIcon, viewKeys: ['settings'] },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row font-khmer text-slate-900">
      {/* Desktop Dark SaaS Admin Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-[#0b0f19] text-slate-300 border-r border-slate-800/80 shrink-0 sticky top-0 h-screen z-40">
        {/* Brand / Logo */}
        <div 
          className="p-5 border-b border-slate-800/80 flex items-center gap-3 cursor-pointer hover:bg-slate-900/50 transition-colors"
          onClick={() => onNavigate('dashboard')}
        >
          <div className={`w-10 h-10 rounded-xl ${t.bg} text-white flex items-center justify-center shrink-0 shadow-md`}>
            <Scale className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold font-kontomruy leading-snug text-white truncate" title={settings.companyNameKhmer}>
              {settings.companyNameKhmer || 'ដេប៉ូទិញដំឡូងមី'}
            </h1>
            <p className="text-slate-400 text-[10px] uppercase font-semibold tracking-wider font-mono truncate">
              {settings.companyNameEnglish || 'CASSAVA WEIGHBRIDGE'}
            </p>
          </div>
        </div>

        {/* Vertical Navigation Links */}
        <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
          {/* Core Management */}
          <div className="space-y-1.5">
            <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
              CORE MANAGEMENT
            </div>
            {coreNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.viewKeys.includes(currentView);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id as any)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                    isActive
                      ? `${t.bg} text-white shadow-md font-bold`
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Operations & Bot */}
          <div className="space-y-1.5">
            <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
              OPERATIONS & BOT
            </div>
            {operationsNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.viewKeys.includes(currentView);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id as any)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                    isActive
                      ? `${t.bg} text-white shadow-md font-bold`
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Footer: Individual Account, Google Auth & Exchange Rate */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 bg-[#070a12]">
          {authReady && (
            user ? (
              <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-xl space-y-2.5">
                <div className="flex items-center gap-2.5">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-8 h-8 rounded-full border border-slate-700 shrink-0 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className={`w-8 h-8 rounded-full ${t.bg} text-white flex items-center justify-center font-bold text-xs shrink-0`}>
                      {(user.displayName || user.email || 'U').substring(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">
                      {user.displayName || 'User'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate font-mono">
                      {user.email}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 font-semibold">
                    <Cloud className="w-3 h-3" />
                    {cloudSyncing ? 'Syncing...' : 'Cloud Synced'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={syncLocalToCloud}
                      disabled={cloudSyncing}
                      title="Upload local browser data to your cloud account"
                      className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={logout}
                      title="Sign out"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-rose-400 hover:text-rose-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>ចេញ</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={loginWithGoogle}
                  disabled={authLoading}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-white hover:bg-slate-100 text-slate-900 font-bold rounded-xl shadow-xs transition-all text-xs cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5 text-blue-600" />
                  <span>ចូលគណនី Google (Login)</span>
                </button>
                {authError && (
                  <p className="text-[10px] text-rose-400 leading-tight px-1">
                    {authError}
                  </p>
                )}
              </div>
            )
          )}

          <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-xl shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-mono font-medium">Exchange Rate</span>
              <span className="font-mono text-xs font-bold text-white">
                1$ = {settings.exchangeRate.toLocaleString()}៛
              </span>
            </div>
            <div className={`w-8 h-8 rounded-lg ${t.lightBg} border border-current opacity-90 ${t.text} flex items-center justify-center font-bold text-xs`}>
              {settings.sellerName ? settings.sellerName.substring(0, 2).toUpperCase() : 'CM'}
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono px-1">
            <span>Systems Live</span>
            <span className="text-emerald-400 font-bold">● {user ? 'Cloud DB' : 'Local'}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => onNavigate('dashboard')}>
          <div className={`w-8 h-8 rounded-lg ${t.bg} text-white flex items-center justify-center shrink-0 shadow-sm`}>
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-xs font-bold font-kontomruy leading-snug text-slate-900 truncate max-w-[150px]">
              {settings.companyNameKhmer || 'ដេប៉ូទិញដំឡូងមី'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-slate-100 border border-slate-200 px-2 py-1 rounded-lg text-right">
            <span className="font-mono text-[11px] font-bold text-slate-900">
              {settings.exchangeRate.toLocaleString()}៛
            </span>
          </div>
          {authReady && (
            user ? (
              <button
                type="button"
                onClick={logout}
                title={`Signed in as ${user.email} (Tap to sign out)`}
                className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-5 h-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <LogOut className="w-3 h-3 text-rose-600" />
              </button>
            ) : (
              <button
                type="button"
                onClick={loginWithGoogle}
                disabled={authLoading}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3 h-3" />
                <span>Login</span>
              </button>
            )
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 lg:p-10 pb-28 md:pb-10 print:p-0 print:overflow-visible">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around items-center h-16 print:hidden z-40 shadow-lg px-1 pb-[env(safe-area-inset-bottom,0px)]">
        {[...coreNavItems, ...operationsNavItems].map((item) => {
          const Icon = item.icon;
          const isActive = item.viewKeys.includes(currentView);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id as any)}
              className={`flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-semibold transition-colors cursor-pointer min-h-[44px] ${
                isActive
                  ? `${t.text} font-bold border-t-2 ${t.border} ${t.lightBg}`
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.id === 'dashboard' ? 'វិក្កយបត្រ' : item.id === 'create' ? 'បង្កើតថ្មី' : item.id === 'products' ? 'ទំនិញ' : 'ការកំណត់'}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
