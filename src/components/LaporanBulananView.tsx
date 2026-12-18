import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Lock } from 'lucide-react';
import { KLASIFIKASI_ARSIP_LIST } from '../data/seedData';
import { RolePermissions, SifatSurat, SuratRecord } from '../types/surat';
import { BULAN_INDONESIA, formatTanggalIndonesia } from '../utils/numbering';

interface LaporanBulananViewProps {
  records: SuratRecord[];
  permissions: RolePermissions;
  onExportPdf: (month: number, year: number) => void;
  onExportExcel: (month: number, year: number) => void;
  onSelectSurat: (surat: SuratRecord) => void;
}

export function LaporanBulananView({
  records,
  permissions,
  onExportPdf,
  onExportExcel,
  onSelectSurat,
}: LaporanBulananViewProps) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [jenisView, setJenisView] = useState<'semua' | 'masuk' | 'keluar'>('semua');

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([now.getFullYear()]);
    records.forEach((r) => {
      const y = parseInt(r.tanggalSurat.slice(0, 4), 10);
      if (!Number.isNaN(y)) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [records, now]);

  const periodRecords = useMemo(() => {
    return records
      .filter((r) => {
        const [y, m] = r.tanggalSurat.split('-').map((n) => parseInt(n, 10));
        return y === selectedYear && m === selectedMonth;
      })
      .sort((a, b) => a.tanggalSurat.localeCompare(b.tanggalSurat));
  }, [records, selectedMonth, selectedYear]);

  const visibleRecords = useMemo(() => {
    return periodRecords.filter((r) => {
      if (jenisView !== 'semua' && r.jenis !== jenisView) return false;
      return true;
    });
  }, [periodRecords, jenisView]);

  const masukCount = periodRecords.filter((r) => r.jenis === 'masuk').length;
  const keluarCount = periodRecords.filter((r) => r.jenis === 'keluar').length;
  const signedCount = periodRecords.filter((r) => Boolean(r.digitalSignature)).length;
  const secretCount = periodRecords.filter((r) => r.sifat === 'Rahasia').length;

  const bySifat = useMemo(() => {
    const counts: Record<SifatSurat, number> = {
      Biasa: 0,
      Penting: 0,
      Segera: 0,
      Rahasia: 0,
    };
    periodRecords.forEach((r) => {
      counts[r.sifat] += 1;
    });
    return counts;
  }, [periodRecords]);

  const byKlasifikasi = useMemo(() => {
    const map = new Map<string, { kode: string; label: string; masuk: number; keluar: number }>();
    for (const k of KLASIFIKASI_ARSIP_LIST) {
      map.set(k.kode, { kode: k.kode, label: k.label, masuk: 0, keluar: 0 });
    }
    for (const r of periodRecords) {
      const existing = map.get(r.kodeKlasifikasi) ?? {
        kode: r.kodeKlasifikasi,
        label: r.namaKlasifikasi,
        masuk: 0,
        keluar: 0,
      };
      if (r.jenis === 'masuk') existing.masuk += 1;
      else existing.keluar += 1;
      map.set(r.kodeKlasifikasi, existing);
    }
    return Array.from(map.values()).filter((x) => x.masuk > 0 || x.keluar > 0);
  }, [periodRecords]);

  return (
    <div className="space-y-6">
      {/* Header & Period Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Laporan Bulanan Persuratan Dinas
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Rekapitulasi periodik surat masuk dan keluar beserta ekspor resmi berformat PDF dan
            Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Pilih Bulan Laporan"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-800 focus:outline-none"
          >
            {BULAN_INDONESIA.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Pilih Tahun Laporan"
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-medium text-slate-800 focus:border-blue-800 focus:outline-none"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {permissions.canExport ? (
            <>
              <button
                type="button"
                onClick={() => onExportExcel(selectedMonth, selectedYear)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                Ekspor Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => onExportPdf(selectedMonth, selectedYear)}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <FileText className="h-4 w-4" />
                Ekspor PDF Resmi
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <Lock className="h-3.5 w-3.5" />
              Ekspor laporan dinonaktifkan untuk jabatan Anda
            </span>
          )}
        </div>
      </div>

      {/* Period KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Surat Masuk</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {masukCount}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Surat Keluar</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {keluarCount}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">TTD Digital Sah</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {signedCount}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Arsip Rahasia</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {secretCount}
          </div>
        </div>
      </div>

      {/* Analytical Breakdown Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Breakdown by Klasifikasi */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Rekapitulasi per Kode Klasifikasi Arsip
            </h3>
          </div>
          {byKlasifikasi.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              Belum ada transaksi surat pada periode {BULAN_INDONESIA[selectedMonth - 1]}{' '}
              {selectedYear}.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-5 py-2.5">Kode & Bidang Klasifikasi</th>
                  <th className="px-4 py-2.5 text-right">Masuk</th>
                  <th className="px-4 py-2.5 text-right">Keluar</th>
                  <th className="px-5 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {byKlasifikasi.map((row) => (
                  <tr key={row.kode}>
                    <td className="px-5 py-2.5 font-medium text-slate-800">
                      <span className="font-mono text-slate-500">{row.kode}</span> · {row.label}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{row.masuk}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{row.keluar}</td>
                    <td className="px-5 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {row.masuk + row.keluar}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Breakdown by Sifat Keamanan */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Distribusi Sifat & Keamanan Arsip
          </h3>
          <div className="mt-4 space-y-3">
            {(['Biasa', 'Penting', 'Segera', 'Rahasia'] as SifatSurat[]).map((sifat) => {
              const val = bySifat[sifat];
              const pct = periodRecords.length > 0 ? (val / periodRecords.length) * 100 : 0;
              return (
                <div key={sifat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{sifat}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {val} surat ({Math.round(pct)}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className={`h-full transition-all ${
                        sifat === 'Rahasia'
                          ? 'bg-rose-700'
                          : sifat === 'Segera'
                            ? 'bg-amber-600'
                            : sifat === 'Penting'
                              ? 'bg-blue-800'
                              : 'bg-slate-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {!permissions.canViewSecret && secretCount > 0 && (
            <p className="mt-4 text-xs text-rose-700">
              Catatan: {secretCount} surat berklasifikasi Rahasia akan otomatis disaring dari file
              ekspor PDF/Excel sesuai hak akses jabatan Anda.
            </p>
          )}
        </section>
      </div>

      {/* Period Register Preview Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Pratinjau Data Rekapitulasi ({BULAN_INDONESIA[selectedMonth - 1]} {selectedYear})
          </h3>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'masuk', label: 'Masuk' },
                { id: 'keluar', label: 'Keluar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setJenisView(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  jenisView === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-2.5">Jenis</th>
                <th className="px-4 py-2.5">Nomor Surat</th>
                <th className="px-4 py-2.5">Tanggal</th>
                <th className="px-4 py-2.5">Pengirim / Penerima</th>
                <th className="px-4 py-2.5">Perihal</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada arsip surat pada periode ini.
                  </td>
                </tr>
              ) : (
                visibleRecords.map((r) => {
                  const isLocked = r.sifat === 'Rahasia' && !permissions.canViewSecret;
                  return (
                    <tr
                      key={r.id}
                      onClick={() => onSelectSurat(r)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                        {r.jenis === 'masuk' ? 'Masuk' : 'Keluar'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        {isLocked ? 'TERPROTEKSI' : r.nomorSurat}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalIndonesia(r.tanggalSurat)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {isLocked
                          ? 'Dirahasiakan'
                          : r.jenis === 'masuk'
                            ? r.pengirim
                            : r.penerima}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {isLocked ? '[Arsip Rahasia — Terbatas]' : r.perihal}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{r.status}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
