import {
  ArrowRight,
  CheckCircle2,
  FilePenLine,
  Inbox,
  Lock,
  Send,
} from 'lucide-react';
import { ActiveTab, RolePermissions, SuratRecord, UserAccount } from '../types/surat';
import { BULAN_INDONESIA, formatTanggalIndonesia } from '../utils/numbering';

interface DashboardViewProps {
  records: SuratRecord[];
  currentUser: UserAccount;
  permissions: RolePermissions;
  onNavigate: (tab: ActiveTab) => void;
  onSelectSurat: (surat: SuratRecord) => void;
  onOpenSign: (surat: SuratRecord) => void;
  onOpenCreate: (defaultJenis?: 'masuk' | 'keluar') => void;
}

export function DashboardView({
  records,
  currentUser,
  permissions,
  onNavigate,
  onSelectSurat,
  onOpenSign,
  onOpenCreate,
}: DashboardViewProps) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  // Monthly statistics
  const monthRecords = records.filter((r) => {
    const [y, m] = r.tanggalSurat.split('-').map((n) => parseInt(n, 10));
    return y === currentYear && m === currentMonth;
  });

  const masukCount = records.filter((r) => r.jenis === 'masuk').length;
  const keluarCount = records.filter((r) => r.jenis === 'keluar').length;
  const pendingSign = records.filter(
    (r) => r.jenis === 'keluar' && !r.digitalSignature && r.status !== 'Diarsipkan',
  );
  const signedCount = records.filter((r) => Boolean(r.digitalSignature)).length;
  const pendingDisposisi = records.filter(
    (r) => r.jenis === 'masuk' && !r.disposisi,
  );
  const secretCount = records.filter((r) => r.sifat === 'Rahasia').length;

  // Monthly volume breakdown for last 4 months
  const monthlyBars = [3, 2, 1, 0].map((offset) => {
    const d = new Date(currentYear, currentMonth - 1 - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const inMonth = records.filter((r) => {
      const [ry, rm] = r.tanggalSurat.split('-').map((n) => parseInt(n, 10));
      return ry === y && rm === m;
    });
    return {
      label: `${BULAN_INDONESIA[m - 1].slice(0, 3)} ${y}`,
      masuk: inMonth.filter((r) => r.jenis === 'masuk').length,
      keluar: inMonth.filter((r) => r.jenis === 'keluar').length,
    };
  });
  const maxBar = Math.max(1, ...monthlyBars.map((b) => Math.max(b.masuk, b.keluar)));

  const recentRecords = [...records]
    .sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Operational Overview Banner (Plain typographic layout, no nested cards) */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Periode Aktif · {BULAN_INDONESIA[currentMonth - 1]} {currentYear}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Kendali Arsip & Tata Naskah Dinas
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Masuk sebagai <span className="font-medium text-slate-900">{currentUser.name}</span>{' '}
            ({currentUser.jabatanLabel})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {permissions.canCreate && (
            <>
              <button
                type="button"
                onClick={() => onOpenCreate('masuk')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Inbox className="h-4 w-4 text-slate-500" />
                Catat Surat Masuk
              </button>
              <button
                type="button"
                onClick={() => onOpenCreate('keluar')}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" />
                Buat Surat Keluar
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4-Column KPI Strip (Flat single-elevation surface) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Surat Masuk</span>
            <Inbox className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {masukCount}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {monthRecords.filter((r) => r.jenis === 'masuk').length} masuk bulan ini ·{' '}
            {pendingDisposisi.length} belum disposisi
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Surat Keluar</span>
            <Send className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {keluarCount}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {monthRecords.filter((r) => r.jenis === 'keluar').length} keluar bulan ini
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Menunggu Tanda Tangan</span>
            <FilePenLine className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {pendingSign.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {signedCount} surat sah bertanda tangan digital
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Keamanan Arsip Rahasia</span>
            <Lock className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {secretCount}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {permissions.canViewSecret
              ? 'Terbuka untuk jabatan Anda'
              : 'Terkunci bagi peran saat ini'}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Recent Correspondence Ledger */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Registrasi Surat Terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('surat_masuk')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-200">
            {recentRecords.map((surat) => {
              const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;
              return (
                <button
                  key={surat.id}
                  type="button"
                  onClick={() => onSelectSurat(surat)}
                  className="flex w-full items-start justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {surat.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {isLocked ? 'TERPROTEKSI' : surat.nomorSurat}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(surat.tanggalSurat)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-slate-900">
                      {isLocked
                        ? '[Arsip Klasifikasi Rahasia — Terbatas untuk Pejabat Berwenang]'
                        : surat.perihal}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {surat.jenis === 'masuk'
                        ? `Dari: ${isLocked ? 'Dirahasiakan' : surat.pengirim}`
                        : `Kepada: ${isLocked ? 'Dirahasiakan' : surat.penerima}`}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        surat.digitalSignature
                          ? 'text-emerald-700'
                          : surat.sifat === 'Rahasia'
                            ? 'text-rose-700'
                            : surat.status === 'Menunggu TTD'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                      }`}
                    >
                      {isLocked && <Lock className="h-3.5 w-3.5" />}
                      {surat.digitalSignature && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {surat.status}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Signing Queue + Monthly Volume Chart */}
        <div className="space-y-6 lg:col-span-5">
          {/* Pending Digital Signature Queue */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Antrean Tanda Tangan Digital
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {pendingSign.length} dokumen
              </span>
            </div>

            {pendingSign.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                Seluruh surat keluar telah ditandatangani secara digital.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {pendingSign.slice(0, 4).map((surat) => {
                  const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;
                  return (
                    <div
                      key={surat.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {isLocked ? 'TERPROTEKSI' : surat.nomorSurat}
                        </div>
                        <div className="mt-0.5 truncate text-sm font-medium text-slate-900">
                          {isLocked ? '[Arsip Rahasia]' : surat.perihal}
                        </div>
                      </div>

                      {permissions.canSignDigital && !isLocked ? (
                        <button
                          type="button"
                          onClick={() => onOpenSign(surat)}
                          className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                        >
                          Tandatangani
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectSurat(surat)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          Tinjau
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Monthly Volume Comparison */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Volume Surat 4 Bulan Terakhir
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="text-xs font-medium text-blue-900 hover:underline whitespace-nowrap shrink-0"
              >
                Buka Laporan
              </button>
            </div>

            <div className="mt-5 space-y-3.5">
              {monthlyBars.map((bar) => (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{bar.label}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      Masuk {bar.masuk} · Keluar {bar.keluar}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-2 overflow-hidden rounded-sm bg-slate-100">
                      <div
                        className="h-full bg-slate-800 transition-all"
                        style={{ width: `${(bar.masuk / maxBar) * 100}%` }}
                      />
                    </div>
                    <div className="h-2 overflow-hidden rounded-sm bg-slate-100">
                      <div
                        className="h-full bg-blue-800 transition-all"
                        style={{ width: `${(bar.keluar / maxBar) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-800" />
                Surat Masuk
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-blue-800" />
                Surat Keluar
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
