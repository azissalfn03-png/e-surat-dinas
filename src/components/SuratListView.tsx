import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  FilePenLine,
  Filter,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { KLASIFIKASI_ARSIP_LIST } from '../data/seedData';
import { JenisSurat, RolePermissions, SifatSurat, SuratRecord } from '../types/surat';
import { formatTanggalIndonesia } from '../utils/numbering';

interface SuratListViewProps {
  jenis: JenisSurat;
  records: SuratRecord[];
  permissions: RolePermissions;
  onOpenCreate: () => void;
  onSelectSurat: (surat: SuratRecord) => void;
  onOpenSign: (surat: SuratRecord) => void;
  onExportSinglePdf: (surat: SuratRecord) => void;
  onDeleteSurat: (surat: SuratRecord) => void;
}

const SIFAT_FILTER_OPTIONS: ('Semua' | SifatSurat)[] = [
  'Semua',
  'Biasa',
  'Penting',
  'Segera',
  'Rahasia',
];

export function SuratListView({
  jenis,
  records,
  permissions,
  onOpenCreate,
  onSelectSurat,
  onOpenSign,
  onExportSinglePdf,
  onDeleteSurat,
}: SuratListViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sifatFilter, setSifatFilter] = useState<'Semua' | SifatSurat>('Semua');
  const [klasFilter, setKlasFilter] = useState<string>('Semua');

  useEffect(() => {
    setSifatFilter('Semua');
    setKlasFilter('Semua');
    setSearchTerm('');
  }, [jenis]);

  const totalByJenis = useMemo(
    () => records.filter((r) => r.jenis === jenis).length,
    [records, jenis],
  );

  // Records matching jenis, classification, and search term (before sifat grouping)
  const baseFiltered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records
      .filter((r) => r.jenis === jenis)
      .filter((r) => (klasFilter === 'Semua' ? true : r.kodeKlasifikasi === klasFilter))
      .filter((r) => {
        if (!q) return true;
        if (r.sifat === 'Rahasia' && !permissions.canViewSecret) {
          return false;
        }
        return (
          r.nomorSurat.toLowerCase().includes(q) ||
          r.nomorAgenda.toLowerCase().includes(q) ||
          r.perihal.toLowerCase().includes(q) ||
          r.pengirim.toLowerCase().includes(q) ||
          r.penerima.toLowerCase().includes(q) ||
          r.kodeKlasifikasi.toLowerCase().includes(q)
        );
      });
  }, [records, jenis, klasFilter, searchTerm, permissions.canViewSecret]);

  const sifatCounts = useMemo(() => {
    const counts: Record<'Semua' | SifatSurat, number> = {
      Semua: baseFiltered.length,
      Biasa: 0,
      Penting: 0,
      Segera: 0,
      Rahasia: 0,
    };
    for (const r of baseFiltered) {
      counts[r.sifat] += 1;
    }
    return counts;
  }, [baseFiltered]);

  const filtered = useMemo(() => {
    return baseFiltered
      .filter((r) => (sifatFilter === 'Semua' ? true : r.sifat === sifatFilter))
      .sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat));
  }, [baseFiltered, sifatFilter]);

  const hasActiveFilter =
    sifatFilter !== 'Semua' || klasFilter !== 'Semua' || searchTerm.trim() !== '';

  const resetFilters = () => {
    setSifatFilter('Semua');
    setKlasFilter('Semua');
    setSearchTerm('');
  };

  const title = jenis === 'masuk' ? 'Daftar Surat Masuk' : 'Daftar Surat Keluar';
  const subtitle =
    jenis === 'masuk'
      ? 'Registrasi surat yang diterima instansi beserta catatan disposisi pimpinan.'
      : 'Penerbitan surat dinas dengan penomoran otomatis dan tanda tangan elektronik.';

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        {permissions.canCreate && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            {jenis === 'masuk' ? 'Catat Surat Masuk' : 'Buat Surat Keluar'}
          </button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari cepat nomor surat, nomor agenda, perihal, atau instansi..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter kode klasifikasi arsip"
            value={klasFilter}
            onChange={(e) => setKlasFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-800 focus:outline-none sm:w-64"
          >
            <option value="Semua">Semua Klasifikasi</option>
            {KLASIFIKASI_ARSIP_LIST.map((k) => (
              <option key={k.kode} value={k.kode}>
                {k.kode} — {k.label}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Filter by Sifat Surat */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              Sifat Surat:
            </span>
            <div
              role="group"
              aria-label="Filter cepat sifat surat"
              className="flex flex-wrap items-center gap-1.5"
            >
              {SIFAT_FILTER_OPTIONS.map((s) => {
                const isActive = sifatFilter === s;
                const count = sifatCounts[s];
                const activeClasses =
                  s === 'Rahasia'
                    ? 'border-rose-700 bg-rose-700 text-white'
                    : s === 'Segera'
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : s === 'Penting'
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-900 bg-slate-900 text-white';

                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSifatFilter(s)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? activeClasses
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    {s === 'Rahasia' && (
                      <Lock
                        className={`h-3 w-3 ${isActive ? 'text-white' : 'text-rose-600'}`}
                      />
                    )}
                    <span>{s}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isActive ? 'text-white/85' : 'text-slate-500'
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 whitespace-nowrap">
            <span className="tabular-nums">
              Menampilkan <strong className="font-semibold text-slate-800">{filtered.length}</strong>{' '}
              dari {totalByJenis} arsip
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* High-Density Data Grid */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              Belum ada surat yang sesuai dengan filter.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ubah filter sifat surat, kata kunci pencarian, atau catat dokumen dinas baru.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Tampilkan Semua Surat
                </button>
              )}
              {permissions.canCreate && (
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Catat Dokumen Baru
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">Agenda / Nomor Surat</th>
                  <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                  <th className="px-4 py-3">{jenis === 'masuk' ? 'Pengirim' : 'Penerima'}</th>
                  <th className="px-4 py-3">Perihal & Klasifikasi</th>
                  <th className="px-4 py-3 whitespace-nowrap">Keamanan / Status</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((surat) => {
                  const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;
                  return (
                    <tr
                      key={surat.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {isLocked ? 'ARSIP TERPROTEKSI' : surat.nomorSurat}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {surat.nomorAgenda}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalIndonesia(surat.tanggalSurat)}
                      </td>
                      <td className="px-4 py-3 align-top text-sm text-slate-800">
                        <div className="max-w-[200px] truncate font-medium">
                          {isLocked
                            ? 'Dirahasiakan'
                            : jenis === 'masuk'
                              ? surat.pengirim
                              : surat.penerima}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => onSelectSurat(surat)}
                          className="max-w-xs text-left font-medium text-slate-900 hover:text-blue-900 hover:underline line-clamp-1"
                        >
                          {isLocked
                            ? '[Klasifikasi Rahasia — Diperlukan Hak Akses Pimpinan]'
                            : surat.perihal}
                        </button>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {surat.kodeKlasifikasi} · {surat.namaKlasifikasi}
                          {surat.disposisi && (
                            <>
                              {' '}
                              · Disposisi: {surat.disposisi.tujuanBidang}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            surat.sifat === 'Rahasia'
                              ? 'text-rose-700'
                              : surat.sifat === 'Segera'
                                ? 'text-amber-700'
                                : surat.sifat === 'Penting'
                                  ? 'text-blue-800'
                                  : 'text-slate-700'
                          }`}
                        >
                          {surat.sifat === 'Rahasia' && <Lock className="h-3.5 w-3.5" />}
                          <span>{surat.sifat}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              surat.digitalSignature
                                ? 'text-emerald-700'
                                : surat.status === 'Menunggu TTD'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }
                          >
                            {surat.status}
                          </span>
                          {surat.digitalSignature && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </div>
                        {surat.originalScan && !isLocked && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <FileCheck2 className="h-3 w-3" />
                            <span>Scan Terverifikasi</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectSurat(surat)}
                            title="Lihat detail surat"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {jenis === 'keluar' &&
                            !surat.digitalSignature &&
                            permissions.canSignDigital &&
                            !isLocked && (
                              <button
                                type="button"
                                onClick={() => onOpenSign(surat)}
                                title="Tandatangani secara digital"
                                className="rounded-md p-1.5 text-blue-800 hover:bg-blue-50"
                              >
                                <FilePenLine className="h-4 w-4" />
                              </button>
                            )}

                          {!isLocked && permissions.canExport && (
                            <button
                              type="button"
                              onClick={() => onExportSinglePdf(surat)}
                              title={
                                jenis === 'masuk'
                                  ? 'Unduh Lembar Disposisi PDF'
                                  : 'Unduh Naskah Surat PDF'
                              }
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          )}

                          {permissions.canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteSurat(surat)}
                              title="Hapus arsip"
                              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
