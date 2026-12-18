import { useEffect, useMemo, useRef, useState } from 'react';
import { Inbox, Lock, Search, Send, X } from 'lucide-react';
import { RolePermissions, SuratRecord } from '../types/surat';
import { formatTanggalIndonesia } from '../utils/numbering';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  records: SuratRecord[];
  permissions: RolePermissions;
  onSelectSurat: (surat: SuratRecord) => void;
}

export function QuickSearchModal({
  open,
  onClose,
  records,
  permissions,
  onSelectSurat,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [jenisFilter, setJenisFilter] = useState<'all' | 'masuk' | 'keluar'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .filter((r) => {
        if (jenisFilter !== 'all' && r.jenis !== jenisFilter) return false;
        if (r.sifat === 'Rahasia' && !permissions.canViewSecret) {
          // Do not leak secret text in search results
          return q === '' || 'rahasia'.includes(q);
        }
        if (!q) return true;
        return (
          r.nomorSurat.toLowerCase().includes(q) ||
          r.nomorAgenda.toLowerCase().includes(q) ||
          r.perihal.toLowerCase().includes(q) ||
          r.pengirim.toLowerCase().includes(q) ||
          r.penerima.toLowerCase().includes(q) ||
          r.kodeKlasifikasi.toLowerCase().includes(q) ||
          r.namaKlasifikasi.toLowerCase().includes(q) ||
          r.ringkasan.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [records, query, jenisFilter, permissions.canViewSecret]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 sm:pt-24">
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label="Pencarian Cepat Arsip Surat"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik nomor surat, nomor agenda, perihal, pengirim, atau kode klasifikasi..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup pencarian cepat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Filter */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'masuk', label: 'Surat Masuk' },
                { id: 'keluar', label: 'Surat Keluar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setJenisFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  jenisFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {results.length} hasil
          </span>
        </div>

        {/* Results */}
        <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Tidak ditemukan surat yang sesuai dengan kata kunci Anda.
            </div>
          ) : (
            results.map((surat) => {
              const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;
              return (
                <button
                  key={surat.id}
                  type="button"
                  onClick={() => {
                    onSelectSurat(surat);
                    onClose();
                  }}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="mt-0.5 shrink-0 text-slate-400">
                    {isLocked ? (
                      <Lock className="h-4 w-4 text-rose-600" />
                    ) : surat.jenis === 'masuk' ? (
                      <Inbox className="h-4 w-4 text-slate-600" />
                    ) : (
                      <Send className="h-4 w-4 text-blue-800" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums text-slate-700">
                        {isLocked ? 'ARSIP RAHASIA' : surat.nomorSurat}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{surat.nomorAgenda}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(surat.tanggalSurat)}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-sm font-medium text-slate-900">
                      {isLocked
                        ? '[Isi surat disembunyikan — Hak akses Rahasia diperlukan]'
                        : surat.perihal}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">
                      {isLocked
                        ? 'Akses terbatas untuk Kepala Dinas / Sekretaris'
                        : surat.jenis === 'masuk'
                          ? `Pengirim: ${surat.pengirim}`
                          : `Tujuan: ${surat.penerima}`}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
