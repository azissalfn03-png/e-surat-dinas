import { CheckCircle2, Download, Eye, FilePenLine, Lock, ShieldCheck } from 'lucide-react';
import { RolePermissions, SuratRecord, UserAccount } from '../types/surat';
import { formatTanggalIndonesia, formatTimestampIndonesia } from '../utils/numbering';

interface TandaTanganViewProps {
  records: SuratRecord[];
  currentUser: UserAccount;
  permissions: RolePermissions;
  onSelectSurat: (surat: SuratRecord) => void;
  onOpenSign: (surat: SuratRecord) => void;
  onExportSinglePdf: (surat: SuratRecord) => void;
}

export function TandaTanganView({
  records,
  currentUser,
  permissions,
  onSelectSurat,
  onOpenSign,
  onExportSinglePdf,
}: TandaTanganViewProps) {
  const outgoing = records
    .filter((r) => r.jenis === 'keluar')
    .sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat));

  const pending = outgoing.filter((r) => !r.digitalSignature);
  const signed = outgoing.filter((r) => Boolean(r.digitalSignature));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Otorisasi & Tanda Tangan Digital
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Penandatanganan elektronik surat keluar menggunakan hash integritas SHA-256 dan QR
            verifikasi.
          </p>
        </div>
        <div className="text-xs text-slate-600">
          Otoritas aktif:{' '}
          <span className="font-semibold text-slate-900">{currentUser.jabatanLabel}</span> ·{' '}
          {permissions.canSignDigital ? (
            <span className="font-medium text-emerald-700">Memiliki Wewenang TTD</span>
          ) : (
            <span className="font-medium text-amber-700">Hanya Tinjau (Tanpa Wewenang TTD)</span>
          )}
        </div>
      </div>

      {/* Pending Queue */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Menunggu Tanda Tangan Pejabat
          </h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {pending.length} surat
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Tidak ada surat keluar yang menunggu tanda tangan saat ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {pending.map((surat) => {
              const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;
              return (
                <div
                  key={surat.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {isLocked ? 'ARSIP RAHASIA' : surat.nomorSurat}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTanggalIndonesia(surat.tanggalSurat)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Sifat: {surat.sifat}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-slate-900">
                      {isLocked ? '[Surat Rahasia — Akses Dibatasi]' : surat.perihal}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Tujuan: {isLocked ? 'Dirahasiakan' : surat.penerima}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectSurat(surat)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Tinjau
                    </button>

                    {permissions.canSignDigital && !isLocked ? (
                      <button
                        type="button"
                        onClick={() => onOpenSign(surat)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                      >
                        <FilePenLine className="h-3.5 w-3.5" />
                        Tandatangani
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Lock className="h-3.5 w-3.5" />
                        Terkunci
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Signed & Verified Ledger */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Arsip Surat Bertanda Tangan Elektronik Sah
          </h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {signed.length} terverifikasi
          </span>
        </div>

        {signed.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Belum ada dokumen yang ditandatangani secara digital.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {signed.map((surat) => {
              const sig = surat.digitalSignature!;
              const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;
              return (
                <div
                  key={surat.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {sig.qrDataUrl && !isLocked && (
                      <img
                        src={sig.qrDataUrl}
                        alt="QR Verifikasi"
                        referrerPolicy="no-referrer"
                        className="hidden h-14 w-14 shrink-0 rounded border border-slate-200 p-0.5 sm:block"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Sah Elektronik
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-800 tabular-nums">
                          {isLocked ? 'ARSIP RAHASIA' : surat.nomorSurat}
                        </span>
                      </div>
                      <h4 className="mt-1 truncate text-sm font-semibold text-slate-900">
                        {isLocked ? '[Surat Rahasia — Akses Dibatasi]' : surat.perihal}
                      </h4>
                      <div className="mt-0.5 text-xs text-slate-600">
                        Penandatangan: {sig.signerName} ({sig.signerJabatan}) ·{' '}
                        {formatTimestampIndonesia(sig.signedAt)}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                        SHA-256: {sig.hashSha256}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectSurat(surat)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                      Verifikasi
                    </button>
                    {!isLocked && permissions.canExport && (
                      <button
                        type="button"
                        onClick={() => onExportSinglePdf(surat)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Unduh PDF
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
