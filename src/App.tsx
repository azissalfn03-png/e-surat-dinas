import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { DashboardView } from './components/DashboardView';
import { DigitalSignatureModal } from './components/DigitalSignatureModal';
import { HakAksesView } from './components/HakAksesView';
import { HeaderBar } from './components/HeaderBar';
import { LaporanBulananView } from './components/LaporanBulananView';
import { LoginView } from './components/LoginView';
import { QuickSearchModal } from './components/QuickSearchModal';
import { Sidebar } from './components/Sidebar';
import { SuratDetailDrawer } from './components/SuratDetailDrawer';
import { SuratFormModal } from './components/SuratFormModal';
import { SuratListView } from './components/SuratListView';
import { TandaTanganView } from './components/TandaTanganView';
import {
  ActiveTab,
  AgencySettings,
  AuditEntry,
  DigitalSignature,
  DisposisiInfo,
  JabatanId,
  JenisSurat,
  OriginalScanInfo,
  RoleDefinition,
  RolePermissions,
  SuratRecord,
  UserAccount,
} from './types/surat';
import {
  exportMonthlyExcel,
  exportMonthlyPdf,
  exportSingleLetterPdf,
} from './utils/exportReports';

const STORAGE_KEYS = {
  USER_ID: 'esurat_dinas_active_user_v1',
  AUTH: 'esurat_dinas_auth_v1',
};

const loadJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [records, setRecords] = useState<SuratRecord[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [agency, setAgency] = useState<AgencySettings | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>(() =>
    loadJson(STORAGE_KEYS.USER_ID, ''),
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    loadJson(STORAGE_KEYS.AUTH, false),
  );
  const [booting, setBooting] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultJenis, setCreateDefaultJenis] = useState<JenisSurat>('masuk');
  const [selectedSuratId, setSelectedSuratId] = useState<string | null>(null);
  const [signTargetSurat, setSignTargetSurat] = useState<SuratRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const currentUser: UserAccount | null = useMemo(
    () => users.find((u) => u.id === activeUserId) ?? null,
    [users, activeUserId],
  );

  const permissions: RolePermissions | null = useMemo(() => {
    if (!currentUser) return null;
    const role = roles.find((r) => r.id === currentUser.jabatanId) ?? roles[0];
    return role?.permissions ?? null;
  }, [roles, currentUser]);

  const selectedSurat = useMemo(
    () => records.find((r) => r.id === selectedSuratId) ?? null,
    [records, selectedSuratId],
  );

  const loadAll = useCallback(async () => {
    const [cfg, recs, audits] = await Promise.all([api.config(), api.surat(), api.audit()]);
    setRoles(cfg.roles);
    setAgency(cfg.agency);
    setUsers(cfg.users);
    setRecords(recs);
    setAuditLogs(audits);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await loadAll();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat data server.');
      } finally {
        setBooting(false);
      }
    })();
  }, [loadAll, showToast]);

  const appendAudit = useCallback(
    async (
      action: AuditEntry['action'],
      targetNomor: string,
      detail: string,
      actor = currentUser,
    ) => {
      if (!actor) return;
      const entry: AuditEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorName: actor.name,
        actorJabatan: actor.jabatanLabel,
        action,
        targetNomor,
        detail,
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 100));
      api.appendAudit(entry).catch(() => {});
    },
    [currentUser],
  );

  const handleOpenCreate = (defaultJenis: JenisSurat = 'masuk') => {
    if (!permissions?.canCreate) {
      showToast('Jabatan Anda tidak memiliki izin mencatat surat baru.');
      return;
    }
    setCreateDefaultJenis(defaultJenis);
    setCreateOpen(true);
  };

  const handleCreateSurat = async (newSurat: SuratRecord) => {
    try {
      const created = await api.createSurat(newSurat);
      setRecords((prev) => [created, ...prev]);
      appendAudit(
        'CREATE_SURAT',
        newSurat.nomorSurat,
        `Mencatat ${newSurat.jenis === 'masuk' ? 'surat masuk' : 'surat keluar'} (${newSurat.nomorAgenda}) — ${newSurat.perihal}.`,
      );
      showToast(`Berhasil mencatat ${newSurat.nomorSurat}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan surat.');
    }
  };

  const handleDeleteSurat = async (surat: SuratRecord) => {
    if (!permissions?.canDelete) {
      appendAudit(
        'ACCESS_DENIED',
        surat.nomorSurat,
        'Percobaan menghapus arsip ditolak karena keterbatasan hak akses jabatan.',
      );
      showToast('Hanya Kepala Dinas yang dapat menghapus arsip.');
      return;
    }
    try {
      await api.deleteSurat(surat.id);
      setRecords((prev) => prev.filter((r) => r.id !== surat.id));
      if (selectedSuratId === surat.id) setSelectedSuratId(null);
      appendAudit('DELETE_SURAT', surat.nomorSurat, `Menghapus arsip surat ${surat.nomorAgenda}.`);
      showToast(`Arsip ${surat.nomorSurat} dihapus.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus surat.');
    }
  };

  const patchSuratRecord = useCallback(
    (updated: SuratRecord) => {
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    },
    [],
  );

  const handleSaveDisposition = async (suratId: string, disposisi: DisposisiInfo) => {
    if (!permissions?.canDisposition) return;
    const target = records.find((r) => r.id === suratId);
    if (!target) return;
    try {
      const updated = await api.updateSurat(suratId, {
        status: 'Didisposisi',
        disposisi,
        updatedAt: new Date().toISOString(),
      });
      patchSuratRecord(updated);
      appendAudit(
        'DISPOSISI',
        target.nomorSurat,
        `Mendisposisikan surat ke ${disposisi.tujuanBidang} (${disposisi.statusTindakLanjut}).`,
      );
      showToast('Disposisi pimpinan berhasil disimpan.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan disposisi.');
    }
  };

  const handleSigned = async (suratId: string, signature: DigitalSignature) => {
    const target = records.find((r) => r.id === suratId);
    if (!target) return;
    try {
      const updated = await api.updateSurat(suratId, {
        status: 'Ditandatangani',
        digitalSignature: signature,
        updatedAt: new Date().toISOString(),
      });
      patchSuratRecord(updated);
      appendAudit(
        'SIGN_DIGITAL',
        target.nomorSurat,
        `Menandatangani surat keluar secara digital (SHA-256: ${signature.hashSha256.slice(0, 16)}...).`,
      );
      showToast('Dokumen berhasil ditandatangani secara digital.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menandatangani dokumen.');
    }
  };

  const handleAttachScan = async (suratId: string, scanInfo: OriginalScanInfo) => {
    const target = records.find((r) => r.id === suratId);
    if (!target) return;
    try {
      const updated = await api.updateSurat(suratId, {
        originalScan: scanInfo,
        updatedAt: new Date().toISOString(),
      });
      patchSuratRecord(updated);
      appendAudit(
        'UPDATE_SURAT',
        target.nomorSurat,
        `Melampirkan scan berkas asli terverifikasi (${scanInfo.fileName}, SHA-256: ${scanInfo.fileHashSha256.slice(0, 16)}...).`,
      );
      showToast('Scan berkas asli berhasil disegel dengan SHA-256 & QR.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal melampirkan scan arsip.');
    }
  };

  const handleExportMonthlyPdf = (month: number, year: number) => {
    if (!permissions?.canExport) {
      showToast('Hak akses ekspor tidak tersedia untuk jabatan Anda.');
      return;
    }
    if (!currentUser || !agency) return;
    const res = exportMonthlyPdf({
      records,
      month,
      year,
      agency,
      currentUser,
      canViewSecret: permissions.canViewSecret,
    });
    appendAudit(
      'EXPORT_PDF',
      `${year}-${String(month).padStart(2, '0')}`,
      `Mengekspor laporan bulanan PDF (${res.exportedCount} arsip, ${res.redactedCount} arsip rahasia disaring).`,
    );
    showToast(`Laporan PDF diunduh: ${res.fileName}`);
  };

  const handleExportMonthlyExcel = (month: number, year: number) => {
    if (!permissions?.canExport) {
      showToast('Hak akses ekspor tidak tersedia untuk jabatan Anda.');
      return;
    }
    if (!currentUser || !agency) return;
    const res = exportMonthlyExcel({
      records,
      month,
      year,
      agency,
      currentUser,
      canViewSecret: permissions.canViewSecret,
    });
    appendAudit(
      'EXPORT_EXCEL',
      `${year}-${String(month).padStart(2, '0')}`,
      `Mengekspor laporan bulanan Excel (${res.exportedCount} arsip, ${res.redactedCount} arsip rahasia disaring).`,
    );
    showToast(`Laporan Excel diunduh: ${res.fileName}`);
  };

  const handleExportSinglePdf = (surat: SuratRecord) => {
    if (!agency) return;
    if (surat.sifat === 'Rahasia' && !permissions?.canViewSecret) {
      showToast('Anda tidak memiliki izin mengekspor dokumen Rahasia.');
      return;
    }
    const fileName = exportSingleLetterPdf(surat, agency);
    appendAudit('EXPORT_PDF', surat.nomorSurat, `Mengunduh salinan PDF: ${fileName}`);
    showToast(`Dokumen diunduh: ${fileName}`);
  };

  const handleSwitchUser = (userId: string) => {
    const nextUser = users.find((u) => u.id === userId);
    if (!nextUser) return;
    setActiveUserId(userId);
    localStorage.setItem(STORAGE_KEYS.USER_ID, JSON.stringify(userId));
    appendAudit(
      'SWITCH_JABATAN',
      nextUser.jabatanLabel,
      `Beralih sesi ke ${nextUser.name} (${nextUser.jabatanLabel}).`,
      nextUser,
    );
    showToast(`Sesi aktif: ${nextUser.jabatanLabel}`);
  };

  const handleTogglePermission = async (roleId: JabatanId, key: keyof RolePermissions) => {
    if (!permissions?.canManageRoles) return;
    const role = roles.find((r) => r.id === roleId);
    if (!role) return;
    const nextPermissions = {
      ...role.permissions,
      [key]: !role.permissions[key],
    };
    try {
      const updated = await api.setRole(roleId, nextPermissions);
      setRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
      appendAudit('UPDATE_RBAC', roleId, `Memperbarui izin "${key}" pada jabatan ${roleId}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui hak akses.');
    }
  };

  const handleUpdateAgency = async (updated: AgencySettings) => {
    try {
      const saved = await api.setAgency(updated);
      setAgency(saved);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan instansi.');
    }
  };

  const handleResetDemoData = async () => {
    try {
      await api.reset();
      await loadAll();
      showToast('Data arsip dan hak akses dikembalikan ke pengaturan awal.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mereset data.');
    }
  };

  const handleLoginSuccess = async (user: UserAccount) => {
    setActiveUserId(user.id);
    localStorage.setItem(STORAGE_KEYS.USER_ID, JSON.stringify(user.id));
    setIsAuthenticated(true);
    localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(true));
    setActiveTab('ringkasan');
    appendAudit(
      'LOGIN',
      user.jabatanLabel,
      `Masuk ke sistem sebagai ${user.name} (${user.jabatanLabel}).`,
      user,
    );
    showToast(`Selamat datang, ${user.name}`);
  };

  const handleLogout = () => {
    appendAudit(
      'LOGOUT',
      currentUser?.jabatanLabel ?? '',
      `Keluar dari sesi sistem (${currentUser?.name ?? ''}).`,
    );
    setIsAuthenticated(false);
    localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(false));
    setSelectedSuratId(null);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setCreateOpen(false);
    setSignTargetSurat(null);
  };

  const pendingSignCount = records.filter(
    (r) => r.jenis === 'keluar' && !r.digitalSignature,
  ).length;
  const pendingDispositionCount = records.filter(
    (r) => r.jenis === 'masuk' && !r.disposisi,
  ).length;

  const ready = !booting && !!currentUser && !!agency && !!permissions;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      {!isAuthenticated ? (
        <>
          <LoginView
            users={users}
            agency={
              agency ?? {
                indukInstansi: '',
                namaInstansi: 'E-Surat Dinas',
                kodeInstansi: '',
                alamat: '',
                telepon: '',
                email: '',
                website: '',
                kota: '',
              }
            }
            onLoginSuccess={handleLoginSuccess}
          />
          {toastMessage && (
            <div
              role="status"
              className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
            >
              {toastMessage}
            </div>
          )}
        </>
      ) : !ready ? (
        <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
          Memuat data server…
        </div>
      ) : (
        <>
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            currentUser={currentUser!}
            permissions={permissions!}
            agency={agency!}
            pendingSignCount={pendingSignCount}
            pendingDispositionCount={pendingDispositionCount}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onLogout={handleLogout}
          />

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <HeaderBar
              activeTab={activeTab}
              currentUser={currentUser!}
              users={users}
              permissions={permissions!}
              onSwitchUser={handleSwitchUser}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenCreate={() =>
                handleOpenCreate(activeTab === 'surat_keluar' ? 'keluar' : 'masuk')
              }
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onLogout={handleLogout}
            />

            <main className="flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
                {activeTab === 'ringkasan' && (
                  <DashboardView
                    records={records}
                    currentUser={currentUser!}
                    permissions={permissions!}
                    onNavigate={setActiveTab}
                    onSelectSurat={(s) => setSelectedSuratId(s.id)}
                    onOpenSign={(s) => setSignTargetSurat(s)}
                    onOpenCreate={handleOpenCreate}
                  />
                )}

                {activeTab === 'surat_masuk' && (
                  <SuratListView
                    jenis="masuk"
                    records={records}
                    permissions={permissions!}
                    onOpenCreate={() => handleOpenCreate('masuk')}
                    onSelectSurat={(s) => setSelectedSuratId(s.id)}
                    onOpenSign={(s) => setSignTargetSurat(s)}
                    onExportSinglePdf={handleExportSinglePdf}
                    onDeleteSurat={handleDeleteSurat}
                  />
                )}

                {activeTab === 'surat_keluar' && (
                  <SuratListView
                    jenis="keluar"
                    records={records}
                    permissions={permissions!}
                    onOpenCreate={() => handleOpenCreate('keluar')}
                    onSelectSurat={(s) => setSelectedSuratId(s.id)}
                    onOpenSign={(s) => setSignTargetSurat(s)}
                    onExportSinglePdf={handleExportSinglePdf}
                    onDeleteSurat={handleDeleteSurat}
                  />
                )}

                {activeTab === 'tanda_tangan' && (
                  <TandaTanganView
                    records={records}
                    currentUser={currentUser!}
                    permissions={permissions!}
                    onSelectSurat={(s) => setSelectedSuratId(s.id)}
                    onOpenSign={(s) => setSignTargetSurat(s)}
                    onExportSinglePdf={handleExportSinglePdf}
                  />
                )}

                {activeTab === 'laporan' && (
                  <LaporanBulananView
                    records={records}
                    permissions={permissions!}
                    onExportPdf={handleExportMonthlyPdf}
                    onExportExcel={handleExportMonthlyExcel}
                    onSelectSurat={(s) => setSelectedSuratId(s.id)}
                  />
                )}

                {activeTab === 'hak_akses' && (
                  <HakAksesView
                    roles={roles}
                    users={users}
                    currentUser={currentUser!}
                    permissions={permissions!}
                    auditLogs={auditLogs}
                    agency={agency!}
                    onTogglePermission={handleTogglePermission}
                    onSwitchUser={handleSwitchUser}
                    onUpdateAgency={handleUpdateAgency}
                    onResetDemoData={handleResetDemoData}
                  />
                )}
              </div>
            </main>
          </div>

          <QuickSearchModal
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            records={records}
            permissions={permissions!}
            onSelectSurat={(s) => setSelectedSuratId(s.id)}
          />

          <SuratFormModal
            open={createOpen}
            defaultJenis={createDefaultJenis}
            records={records}
            agency={agency!}
            currentUser={currentUser!}
            permissions={permissions!}
            onClose={() => setCreateOpen(false)}
            onSubmit={handleCreateSurat}
          />

          <SuratDetailDrawer
            surat={selectedSurat}
            currentUser={currentUser!}
            permissions={permissions!}
            onClose={() => setSelectedSuratId(null)}
            onOpenSign={(s) => setSignTargetSurat(s)}
            onSaveDisposition={handleSaveDisposition}
            onAttachScan={handleAttachScan}
            onExportSinglePdf={handleExportSinglePdf}
          />

          <DigitalSignatureModal
            surat={signTargetSurat}
            currentUser={currentUser!}
            onClose={() => setSignTargetSurat(null)}
            onSigned={handleSigned}
          />

          {toastMessage && (
            <div
              role="status"
              className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
            >
              {toastMessage}
            </div>
          )}
        </>
      )}
    </div>
  );
}