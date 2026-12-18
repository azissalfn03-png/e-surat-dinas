import {
  FileBarChart2,
  FilePenLine,
  Inbox,
  LayoutDashboard,
  LogOut,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ActiveTab, AgencySettings, RolePermissions, UserAccount } from '../types/surat';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  currentUser: UserAccount;
  permissions: RolePermissions;
  agency: AgencySettings;
  pendingSignCount: number;
  pendingDispositionCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  currentUser,
  permissions,
  agency,
  pendingSignCount,
  pendingDispositionCount,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const navItems: {
    id: ActiveTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
    {
      id: 'surat_masuk',
      label: 'Surat Masuk',
      icon: Inbox,
      count: pendingDispositionCount > 0 ? pendingDispositionCount : undefined,
    },
    { id: 'surat_keluar', label: 'Surat Keluar', icon: Send },
    {
      id: 'tanda_tangan',
      label: 'Tanda Tangan Digital',
      icon: FilePenLine,
      count: pendingSignCount > 0 ? pendingSignCount : undefined,
    },
    { id: 'laporan', label: 'Laporan Bulanan', icon: FileBarChart2 },
    { id: 'hak_akses', label: 'Hak Akses & Keamanan', icon: ShieldCheck },
  ];

  const sidebarBody = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand Block */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            E-Surat Dinas
          </div>
          <div className="mt-0.5 truncate text-xs text-slate-400">
            {agency.kodeInstansi} · Tata Naskah
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Tutup menu navigasi"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu Utama">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-blue-900/60 text-white'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-300' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span
                  className={`ml-2 font-mono text-xs tabular-nums ${
                    isActive ? 'text-blue-200' : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active User & Role Clearance Footer */}
      <div className="shrink-0 border-t border-slate-800 px-5 py-4">
        <div className="text-xs font-medium text-slate-400">Jabatan Aktif</div>
        <div className="mt-1 truncate text-sm font-semibold text-white">
          {currentUser.jabatanLabel}
        </div>
        <div className="mt-0.5 truncate text-xs text-slate-400">{currentUser.name}</div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
          <span>{permissions.canViewSecret ? 'Akses Rahasia' : 'Arsip Terbatas'}</span>
          <span aria-hidden="true">·</span>
          <span>{permissions.canSignDigital ? 'Wewenang TTD' : 'Baca/Catat'}</span>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar Sesi
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden h-screen w-64 shrink-0 border-r border-slate-800 lg:block">
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw]">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
