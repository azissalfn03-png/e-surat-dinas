import { useState } from 'react';
import { Building2, Check, Lock, RotateCcw, Shield, ShieldCheck } from 'lucide-react';
import {
  AgencySettings,
  AuditEntry,
  JabatanId,
  RoleDefinition,
  RolePermissions,
  UserAccount,
} from '../types/surat';
import { formatTimestampIndonesia } from '../utils/numbering';

interface HakAksesViewProps {
  roles: RoleDefinition[];
  users: UserAccount[];
  currentUser: UserAccount;
  permissions: RolePermissions;
  auditLogs: AuditEntry[];
  agency: AgencySettings;
  onTogglePermission: (roleId: JabatanId, key: keyof RolePermissions) => void;
  onSwitchUser: (userId: string) => void;
  onUpdateAgency: (updated: AgencySettings) => void;
  onResetDemoData: () => void;
}

const PERMISSION_LABELS: { key: keyof RolePermissions; label: string }[] = [
  { key: 'canCreate', label: 'Catat Surat Baru' },
  { key: 'canEditAll', label: 'Sunting Arsip' },
  { key: 'canDisposition', label: 'Beri Disposisi' },
  { key: 'canSignDigital', label: 'TTD Digital Resmi' },
  { key: 'canViewSecret', label: 'Buka Arsip Rahasia' },
  { key: 'canExport', label: 'Ekspor PDF & Excel' },
  { key: 'canOverrideNumber', label: 'Ubah Nomor Manual' },
  { key: 'canDelete', label: 'Hapus Arsip' },
  { key: 'canManageRoles', label: 'Kelola Hak Akses' },
];

export function HakAksesView({
  roles,
  users,
  currentUser,
  permissions,
  auditLogs,
  agency,
  onTogglePermission,
  onSwitchUser,
  onUpdateAgency,
  onResetDemoData,
}: HakAksesViewProps) {
  const [agencyForm, setAgencyForm] = useState<AgencySettings>(agency);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveAgency = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAgency(agencyForm);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Matriks Hak Akses Jabatan & Keamanan Arsip
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pengaturan kewenangan berdasarkan jabatan struktural, jejak audit aktivitas, serta
            identitas kop & kode penomoran instansi.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Data Awal
        </button>
      </div>

      {/* Active Personnel Switcher Cards */}
      <section>
        <h3 className="mb-3 font-display text-sm font-bold text-slate-900">
          Simulasi Peran Pengguna Berdasarkan Jabatan
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {users.map((user) => {
            const isCurrent = user.id === currentUser.id;
            return (
              <button
                key={user.id}
                type="button"
                onClick={() => onSwitchUser(user.id)}
                className={`rounded-lg border p-4 text-left transition-colors ${
                  isCurrent
                    ? 'border-blue-900 bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-900">{user.jabatanLabel}</span>
                  {isCurrent && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Aktif
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-sm font-semibold text-slate-900">{user.name}</div>
                <div className="mt-0.5 font-mono text-xs text-slate-500">NIP. {user.nip}</div>
                <div className="mt-1 text-xs text-slate-500">{user.pangkat}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* RBAC Matrix Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-slate-700" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Matriks Izin Akses Jabatan (RBAC)
            </h3>
          </div>
          {!permissions.canManageRoles && (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-700">
              <Lock className="h-3.5 w-3.5" />
              Hanya Kepala Dinas yang dapat mengubah konfigurasi matriks
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-5 py-3 font-semibold">Kewenangan Sistem</th>
                {roles.map((r) => (
                  <th key={r.id} className="px-4 py-3 text-center font-semibold">
                    <div>{r.label}</div>
                    <div className="font-normal text-slate-500">{r.eselon}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {PERMISSION_LABELS.map((perm) => (
                <tr key={perm.key} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-800">{perm.label}</td>
                  {roles.map((role) => {
                    const enabled = role.permissions[perm.key];
                    const disabled =
                      !permissions.canManageRoles ||
                      (role.id === 'kepala_dinas' && perm.key === 'canManageRoles');
                    return (
                      <td key={role.id} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onTogglePermission(role.id, perm.key)}
                          aria-label={`${perm.label} untuk ${role.label}`}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                            enabled
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                          } ${disabled ? 'cursor-not-allowed opacity-70' : 'hover:border-slate-400'}`}
                        >
                          {enabled ? <Check className="h-4 w-4" /> : '—'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom 2-Column: Agency Kop & Numbering Settings + Audit Trail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="h-4 w-4 text-slate-700" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Identitas Kop Surat & Kode Penomoran
            </h3>
          </div>

          <form onSubmit={handleSaveAgency} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Pemerintah / Instansi Induk
              </label>
              <input
                type="text"
                value={agencyForm.indukInstansi}
                disabled={!permissions.canManageRoles}
                onChange={(e) =>
                  setAgencyForm((f) => ({ ...f, indukInstansi: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Nama Dinas / OPD</label>
              <input
                type="text"
                value={agencyForm.namaInstansi}
                disabled={!permissions.canManageRoles}
                onChange={(e) =>
                  setAgencyForm((f) => ({ ...f, namaInstansi: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Kode Penomoran Surat
                </label>
                <input
                  type="text"
                  value={agencyForm.kodeInstansi}
                  disabled={!permissions.canManageRoles}
                  onChange={(e) =>
                    setAgencyForm((f) => ({ ...f, kodeInstansi: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kota</label>
                <input
                  type="text"
                  value={agencyForm.kota}
                  disabled={!permissions.canManageRoles}
                  onChange={(e) => setAgencyForm((f) => ({ ...f, kota: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Alamat Kantor</label>
              <input
                type="text"
                value={agencyForm.alamat}
                disabled={!permissions.canManageRoles}
                onChange={(e) => setAgencyForm((f) => ({ ...f, alamat: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50"
              />
            </div>

            {permissions.canManageRoles && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-medium text-emerald-700">
                  {savedNotice ? 'Pengaturan instansi tersimpan.' : ''}
                </span>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Simpan Identitas Kop
                </button>
              </div>
            )}
          </form>
        </section>

        {/* Security Audit Log */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Riwayat Audit Keamanan & Aktivitas Arsip
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {auditLogs.length} catatan
            </span>
          </div>
          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {log.actorName}{' '}
                    <span className="font-normal text-slate-500">({log.actorJabatan})</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatTimestampIndonesia(log.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{log.detail}</p>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {log.action} · {log.targetNomor}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
