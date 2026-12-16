import { Scale, ShieldCheck, Loader2, X, AlertCircle } from 'lucide-react';
import { useStore } from '../store';
import { getThemeClasses } from '../utils/theme';

export default function LoginPage() {
  const {
    settings,
    authReady,
    user,
    profileReady,
    authLoading,
    authError,
    clearAuthError,
    loginWithGoogle,
  } = useStore();
  const t = getThemeClasses(settings.themeColor);

  const isPreparingWorkspace = authReady && user && !profileReady;

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6 font-khmer text-slate-900">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/60 overflow-hidden">
        {/* Top Accent Header */}
        <div className="bg-[#0b0f19] px-6 py-8 text-center relative overflow-hidden">
          <div className={`w-14 h-14 rounded-2xl ${t.bg} text-white flex items-center justify-center mx-auto mb-4 shadow-lg`}>
            <Scale className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold font-kontomruy text-white leading-snug">
            {settings.companyNameKhmer || 'ដេប៉ូទិញដំឡូងមី'}
          </h1>
          <p className="text-slate-400 text-xs font-mono uppercase tracking-widest mt-1">
            {settings.companyNameEnglish || 'CASSAVA WEIGHBRIDGE & INVOICE'}
          </p>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {!authReady || isPreparingWorkspace ? (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className={`w-8 h-8 animate-spin ${t.text}`} />
              <p className="text-sm font-semibold text-slate-700">
                {isPreparingWorkspace
                  ? 'កំពុងរៀបចំទិន្នន័យគណនីរបស់អ្នក... (Preparing workspace)'
                  : 'កំពុងពិនិត្យគណនី... (Checking session)'}
              </p>
            </div>
          ) : (
            <>
              <div className="text-center space-y-2">
                <h2 className="text-base font-bold text-slate-900">
                  ចូលប្រើប្រាស់ប្រព័ន្ធ (Sign In)
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  សូមចូលគណនី Google របស់អ្នក ដើម្បីគ្រប់គ្រងវិក្កយបត្រ ទំនិញ និងរក្សាទុកទិន្នន័យលើ Cloud ដោយសុវត្ថិភាព។
                </p>
              </div>

              {authError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <span className="flex-1">{authError}</span>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="p-0.5 text-rose-400 hover:text-rose-600 rounded cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={loginWithGoogle}
                disabled={authLoading}
                className="w-full flex items-center justify-center gap-3 px-4 py-3.5 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 font-bold text-sm rounded-2xl border-2 border-slate-200 hover:border-slate-300 shadow-xs transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {authLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                    <span>កំពុងភ្ជាប់ទៅ Google... (Signing in)</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>ចូលគណនីជាមួយ Google</span>
                  </>
                )}
              </button>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>ទិន្នន័យត្រូវបានការពារដោយឯកជនភាពតាមគណនីនីមួយៗ</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
