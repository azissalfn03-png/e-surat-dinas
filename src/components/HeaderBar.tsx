import { ChevronDown, LogOut, Menu, Plus, Search, Shield } from 'lucide-react';
import { ActiveTab, RolePermissions, UserAccount } from '../types/surat';

interface HeaderBarProps {
  activeTab: ActiveTab;
  currentUser: UserAccount;
  users: UserAccount[];
  permissions: RolePermissions;
  onSwitchUser: (userId: string) => void;
  onOpenSearch: () => void;
  onOpenCreate: () => void;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

const TAB_TITLES: Record<ActiveTab, { section: string; title: string }> = {
  ringkasan: { section: 'Dashboard', title: 'Ringkasan Persuratan' },
  surat_masuk: { section: 'Agenda Surat', title: 'Register Surat Masuk' },
  surat_keluar: { section: 'Agenda Surat', title: 'Register Surat Keluar' },
  tanda_tangan: { section: 'Otorisasi', title: 'Tanda Tangan Digital' },
  laporan: { section: 'Pelaporan', title: 'Laporan Bulanan & Ekspor' },
  hak_akses: { section: 'Keamanan Arsip', title: 'Hak Akses Jabatan & Audit' },
};

export function HeaderBar({
  activeTab,
  currentUser,
  users,
  permissions,
  onSwitchUser,
  onOpenSearch,
  onOpenCreate,
  onOpenMobileMenu,
  onLogout,
}: HeaderBarProps) {
  const meta = TAB_TITLES[activeTab];

  return (
    <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      {/* Left: Mobile menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
            {meta.section}
          </span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="truncate font-display text-base font-semibold text-slate-900 sm:text-lg">
            {meta.title}
          </h1>
        </div>
      </div>

      {/* Right: Quick Search + Role Switcher + Primary Action */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          <Search className="h-4 w-4 text-slate-400" />
          <span className="hidden md:inline">Cari Cepat...</span>
          <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 lg:inline">
            Ctrl+K
          </kbd>
        </button>

        {/* Jabatan Switcher */}
        <div className="relative flex items-center">
          <Shield className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
          <select
            aria-label="Ganti Jabatan Pengguna"
            value={currentUser.id}
            onChange={(e) => onSwitchUser(e.target.value)}
            className="appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-7 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-blue-800 focus:outline-none sm:text-sm"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.jabatanLabel} — {u.name.split(',')[0]}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
        </div>

        {permissions.canCreate && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Catat Surat</span>
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          title="Keluar ke halaman login"
          aria-label="Keluar dari sesi"
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 shrink-0"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
