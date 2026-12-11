import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  LayoutGrid,
  Lightbulb,
  LogOut,
  Menu,
  Moon,
  Package,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { prefersReducedMotion } from './motion/ReactBits';
import ScrollToTopButton from './ScrollToTopButton';

const NAV_LINKS = [
  { to: '/', label: 'الرئيسية', Icon: LayoutGrid },
  { to: '/members', label: 'الأعضاء', Icon: Users },
  { to: '/inventory', label: 'الأغراض', Icon: Package },
  { to: '/ideas', label: 'الأفكار والمشاريع', Icon: Lightbulb },
];

export default function Layout({ children, isAuthenticated = false, adminName = '', onLogout }) {
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pageContentRef = useRef(null);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !pageContentRef.current) return;
      gsap.fromTo(
        pageContentRef.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    },
    { scope: pageContentRef, dependencies: [location.pathname] }
  );

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen relative overflow-x-clip flex flex-col justify-between text-[#0d172a] dark:text-slate-100">
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden hidden dark:block" aria-hidden="true">
        <div className="absolute -top-28 -left-28 w-[620px] h-[620px] rounded-full bg-gradient-to-br from-blue-600/25 via-indigo-600/12 to-transparent blur-[115px]" />
        <div className="absolute top-[35%] -right-20 w-[520px] h-[520px] rounded-full bg-gradient-to-bl from-blue-700/16 via-blue-950/10 to-transparent blur-[135px]" />
      </div>

      <div>
        <header className="sticky top-0 z-40 px-3 sm:px-6 py-2.5 sm:py-3 pointer-events-none">
          <nav className="rounded-full max-w-6xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3 border backdrop-blur-md bg-white/85 dark:bg-[#0c1427]/85 border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between pointer-events-auto">
            <Link to="/" className="flex items-center gap-2.5 min-w-0 group shrink">
              <img
                src="./logo.png"
                alt="شعار نادي الوفاء"
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0 group-hover:scale-105 transition-transform"
              />
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-extrabold tracking-tight text-[#0d172a] dark:text-white truncate block">
                  أرشيف نادي الوفاء
                </span>
                <span className="text-[10px] text-gold-600 dark:text-gold-400 font-semibold hidden sm:block">
                  {isAuthenticated && adminName ? `مرحباً، ${adminName}` : 'البوابة الإدارية الخاصة'}
                </span>
              </div>
            </Link>

            {isAuthenticated && (
              <div className="hidden md:flex items-center gap-1.5">
                {NAV_LINKS.map((item) => {
                  const isActive = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-gold-500/15 text-gold-600 dark:text-gold-400'
                          : 'text-slate-700 dark:text-slate-200 hover:text-gold-500 hover:bg-slate-100 dark:hover:bg-[#131e3a]'
                      }`}
                    >
                      <item.Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="تبديل المظهر"
                className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-xs font-bold transition hover:border-gold-500/50 active:scale-95 cursor-pointer"
              >
                {isDark ? (
                  <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400" />
                ) : (
                  <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gold-500" />
                )}
                <span className="hidden sm:inline">{isDark ? 'الليلي' : 'النهاري'}</span>
              </button>

              {isAuthenticated && onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="تسجيل الخروج"
                  className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full border border-rose-500/30 bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 text-xs font-bold transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              )}

              {isAuthenticated && (
                <button
                  type="button"
                  aria-label="القائمة"
                  onClick={() => setSidebarOpen(true)}
                  className="md:hidden p-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-gold-500/50 transition cursor-pointer"
                >
                  <Menu className="w-4 h-4" />
                </button>
              )}
            </div>
          </nav>
        </header>

        <main ref={pageContentRef} className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
          {children}
        </main>
      </div>

      <footer className="py-5 px-4 border-t border-[#eae7dc] dark:border-[#1e293b] text-[11px] text-slate-500 text-center">
        أرشيف نادي الوفاء الخاص • الجامعة اللبنانية الدولية في صور
      </footer>

      {isAuthenticated && (
        <>
          <div
            onClick={() => setSidebarOpen(false)}
            className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
              sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          />
          <aside
            aria-hidden={!sidebarOpen}
            className={`fixed top-0 right-0 z-50 h-full w-72 max-w-[85vw] bg-white dark:bg-[#0c1427] border-l border-slate-200 dark:border-slate-800 shadow-2xl transition-transform duration-300 flex flex-col justify-between ${
              sidebarOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div>
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900 dark:text-white">أقسام الأرشيف</span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="p-3 space-y-1.5">
                {NAV_LINKS.map((item) => {
                  const isActive = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-full text-xs font-bold transition ${
                        isActive
                          ? 'bg-gold-500/15 text-gold-600 dark:text-gold-400'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131e3a]'
                      }`}
                    >
                      <item.Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 text-center">
              سجل خاص بإدارة نادي الوفاء
            </div>
          </aside>
        </>
      )}

      <ScrollToTopButton />
    </div>
  );
}
