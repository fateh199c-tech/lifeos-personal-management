import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  Download,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Settings,
  StickyNote,
  Sun,
  Target,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import type { NavSection, ThemeMode } from '../types/lifeos';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AppNavigationProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenQuickAdd: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isOnline: boolean;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'planner', label: 'Daily Planner', shortLabel: 'Planner', icon: CheckSquare },
  { id: 'prayer', label: 'Prayer & Namaz', shortLabel: 'Prayer', icon: Clock },
  { id: 'islamic', label: 'Islamic Tracker', shortLabel: 'Islamic', icon: Moon },
  { id: 'study', label: 'Study Centre', shortLabel: 'Study', icon: BookOpen },
  { id: 'habits', label: 'Goals & Habits', shortLabel: 'Habits', icon: Target },
  { id: 'calendar', label: 'Calendar', shortLabel: 'Calendar', icon: CalendarDays },
  { id: 'finance', label: 'Personal Finance', shortLabel: 'Finance', icon: Wallet },
  { id: 'notes', label: 'Notes & Capture', shortLabel: 'Notes', icon: StickyNote },
  { id: 'projects', label: 'Projects', shortLabel: 'Projects', icon: FolderKanban },
  { id: 'settings', label: 'Settings & Data', shortLabel: 'Settings', icon: Settings },
];

export const AppNavigation: React.FC<AppNavigationProps> = ({
  activeSection,
  onSelectSection,
  onOpenQuickAdd,
  theme,
  onToggleTheme,
  isOnline,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const handleSelect = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  const mobilePrimaryTabs: NavSection[] = ['dashboard', 'planner', 'prayer', 'finance'];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
          >
            <img
              src="/icon.svg"
              alt="LifeOS"
              className="h-7 w-7 rounded-md shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
              LifeOS
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="px-3 pt-3 pb-1 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Quick Add</span>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-0.5 px-3 py-2 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-950 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span>Offline mode active</span>
            </div>
          )}

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Install LifeOS App</span>
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Install on iOS</span>
            </button>
          )}

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Stored locally on this device via IndexedDB.
          </p>
        </div>
      </aside>

      {/* Mobile Top Bar (compact 52px) */}
      <header className="lg:hidden sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.svg"
            alt="LifeOS"
            className="h-6 w-6 rounded-md shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            LifeOS
          </span>
          {!isOnline && (
            <span className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
              <span aria-hidden="true">·</span>
              <WifiOff className="h-3 w-3" />
              <span>Offline</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label="Quick Add"
            className="flex min-h-[38px] items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              aria-label="Install LifeOS App"
              className="flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Collapsible Menu Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 top-[52px] z-40 bg-slate-950/40 backdrop-blur-xs overflow-y-auto"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            aria-label="All sections"
            className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-950 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (compact 56px, total sticky height = 108px < 15% of 844px) */}
      <nav
        aria-label="Quick mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md"
      >
        {mobilePrimaryTabs.map((tabId) => {
          const item = NAV_ITEMS.find((n) => n.id === tabId)!;
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More sections"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            !mobilePrimaryTabs.includes(activeSection)
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>

      {/* iOS Install Guide Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Install LifeOS on iPhone or iPad
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
              <br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-lg bg-slate-900 dark:bg-slate-100 py-2.5 text-sm font-medium text-white dark:text-slate-900"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
