import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  FilePenLine,
  Lock,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { BIDANG_DISPOSISI_LIST } from '../data/seedData';
import {
  DisposisiInfo,
  OriginalScanInfo,
  RolePermissions,
  SuratRecord,
  UserAccount,
} from '../types/surat';
import {
  compressImageFileToDataUrl,
  computeBufferSha256,
  computeLetterSha256,
  generateOriginalScanQrDataUrl,
} from '../utils/crypto';
import { formatTanggalIndonesia, formatTimestampIndonesia } from '../utils/numbering';

interface SuratDetailDrawerProps {
  surat: SuratRecord | null;
  currentUser: UserAccount;
  permissions: RolePermissions;
  onClose: () => void;
  onOpenSign: (surat: SuratRecord) => void;
  onSaveDisposition: (suratId: string, disposisi: DisposisiInfo) => void;
  onAttachScan: (suratId: string, scanInfo: OriginalScanInfo) => void;
  onExportSinglePdf: (surat: SuratRecord) => void;
}

export function SuratDetailDrawer({
  surat,
  currentUser,
  permissions,
  onClose,
  onOpenSign,
  onSaveDisposition,
  onAttachScan,
  onExportSinglePdf,
}: SuratDetailDrawerProps) {
  const [tujuanBidang, setTujuanBidang] = useState(BIDANG_DISPOSISI_LIST[0]);
  const [instruksi, setInstruksi] = useState('');
  const [batasWaktu, setBatasWaktu] = useState('');
  const [statusTindakLanjut, setStatusTindakLanjut] = useState<
    'Belum Diproses' | 'Sedang Diproses' | 'Selesai'
  >('Sedang Diproses');
  const [integrityValid, setIntegrityValid] = useState<boolean | null>(null);
  const [scanVerifyStatus, setScanVerifyStatus] = useState<'idle' | 'match' | 'mismatch'>('idle');
  const [expandScanPreview, setExpandScanPreview] = useState(false);
  const [attachingScan, setAttachingScan] = useState(false);
  const verifyFileRef = useRef<HTMLInputElement>(null);
  const attachFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!surat) return;
    setIntegrityValid(null);
    setScanVerifyStatus('idle');
    setExpandScanPreview(false);
    if (surat.disposisi) {
      setTujuanBidang(surat.disposisi.tujuanBidang);
      setInstruksi(surat.disposisi.instruksi);
      setBatasWaktu(surat.disposisi.batasWaktu);
      setStatusTindakLanjut(surat.disposisi.statusTindakLanjut);
    } else {
      setTujuanBidang(BIDANG_DISPOSISI_LIST[0]);
      setInstruksi('');
      setBatasWaktu(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
      setStatusTindakLanjut('Belum Diproses');
    }

    // Real SHA-256 verification check if digitally signed
    if (surat.digitalSignature) {
      const sig = surat.digitalSignature;
      computeLetterSha256(surat, sig.signerNIP, sig.signedAt).then((recomputed) => {
        setIntegrityValid(recomputed === sig.hashSha256);
      });
    }
  }, [surat]);

  if (!surat) return null;

  const isLocked = surat.sifat === 'Rahasia' && !permissions.canViewSecret;

  const handleSaveDisposition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruksi.trim()) return;
    onSaveDisposition(surat.id, {
      tujuanBidang,
      instruksi: instruksi.trim(),
      batasWaktu,
      dicatatOleh: currentUser.name,
      tanggalDisposisi: new Date().toISOString().slice(0, 10),
      statusTindakLanjut,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60">
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Detail Arsip Surat"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">
              {surat.jenis === 'masuk' ? 'Arsip Surat Masuk' : 'Arsip Surat Keluar'} ·{' '}
              <span className="font-mono tabular-nums">{surat.nomorAgenda}</span>
            </div>
            <h2 className="mt-0.5 truncate font-display text-lg font-bold text-slate-900">
              {isLocked ? 'Dokumen Berklasifikasi Rahasia' : surat.nomorSurat}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup panel detail"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {isLocked ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-center">
              <Lock className="mx-auto h-8 w-8 text-rose-700" />
              <h3 className="mt-3 font-display text-base font-bold text-rose-950">
                Akses Arsip Rahasia Dibatasi
              </h3>
              <p className="mt-1.5 text-sm text-rose-800">
                Jabatan Anda saat ini ({currentUser.jabatanLabel}) tidak memiliki izin untuk
                membuka isi, lampiran, atau mengekspor dokumen berkategori{' '}
                <span className="font-semibold">Rahasia</span>. Hubungi Kepala Dinas atau
                Sekretaris Dinas untuk otorisasi.
              </p>
            </div>
          ) : (
            <>
              {/* Metadata Grid */}
              <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-slate-200 pb-5 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-xs text-slate-500">Perihal</span>
                  <p className="mt-0.5 font-semibold text-slate-900">{surat.perihal}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Kode Klasifikasi</span>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {surat.kodeKlasifikasi} — {surat.namaKlasifikasi}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">
                    {surat.jenis === 'masuk' ? 'Asal / Pengirim' : 'Penandatangan'}
                  </span>
                  <p className="mt-0.5 text-slate-900">{surat.pengirim}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Tujuan / Penerima</span>
                  <p className="mt-0.5 text-slate-900">{surat.penerima}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Tanggal Surat</span>
                  <p className="mt-0.5 font-mono text-slate-900 tabular-nums">
                    {formatTanggalIndonesia(surat.tanggalSurat)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Sifat & Status</span>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {surat.sifat} · {surat.status}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Lampiran</span>
                  <p className="mt-0.5 text-slate-900">{surat.lampiran}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Dicatat Oleh</span>
                  <p className="mt-0.5 text-slate-900">{surat.createdByName}</p>
                </div>
              </div>

              {/* Letter Content */}
              <div>
                <h3 className="text-xs font-semibold text-slate-500">
                  Isi Pokok / Ringkasan Naskah
                </h3>
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                  {surat.isiSurat || surat.ringkasan}
                </div>
              </div>

              {/* Verified Original Document Digitalization Panel */}
              {surat.originalScan ? (
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Arsip Digital Terverifikasi dari Dokumen Asli
                    </h3>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <FileCheck2 className="h-4 w-4" />
                      Segel SHA-256 Tercatat
                    </span>
                  </div>

                  <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
                    {surat.originalScan.qrVerifyDataUrl && (
                      <img
                        src={surat.originalScan.qrVerifyDataUrl}
                        alt="QR Verifikasi Digitalisasi Dokumen Asli"
                        referrerPolicy="no-referrer"
                        className="h-24 w-24 shrink-0 rounded border border-slate-200 bg-white p-1"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <div className="font-semibold text-slate-900">
                        {surat.originalScan.fileName}{' '}
                        <span className="font-mono font-normal text-slate-500">
                          ({Math.max(1, Math.round(surat.originalScan.fileSizeBytes / 1024))} KB)
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Dipindai oleh: {surat.originalScan.scannedByName} (
                        {surat.originalScan.scannedByJabatan})
                      </div>
                      <div className="text-slate-500">
                        Waktu Digitalisasi: {formatTimestampIndonesia(surat.originalScan.scannedAt)}
                      </div>
                      {surat.originalScan.detectedOriginalSigner && (
                        <div className="text-slate-600">
                          Penandatangan pada surat asli:{' '}
                          <span className="font-medium text-slate-900">
                            {surat.originalScan.detectedOriginalSigner}
                          </span>
                        </div>
                      )}
                      <div className="truncate font-mono text-[11px] text-slate-500">
                        SHA-256 Berkas Asli: {surat.originalScan.fileHashSha256}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <input
                          ref={verifyFileRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f || !surat.originalScan) return;
                            const buf = await f.arrayBuffer();
                            const hash = await computeBufferSha256(buf);
                            setScanVerifyStatus(
                              hash === surat.originalScan.fileHashSha256 ? 'match' : 'mismatch',
                            );
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => verifyFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Uji Kecocokan Berkas Asli
                        </button>

                        {surat.originalScan.previewDataUrl && (
                          <button
                            type="button"
                            onClick={() => setExpandScanPreview((p) => !p)}
                            className="text-xs font-medium text-blue-900 hover:underline"
                          >
                            {expandScanPreview ? 'Sembunyikan Gambar Asli' : 'Lihat Gambar Scan Asli'}
                          </button>
                        )}
                      </div>

                      {scanVerifyStatus === 'match' && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <ShieldCheck className="h-4 w-4" />
                          Cocok 100% — Berkas identik dengan dokumen asli yang dipindai.
                        </div>
                      )}
                      {scanVerifyStatus === 'mismatch' && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                          <ShieldAlert className="h-4 w-4" />
                          Tidak Cocok — Hash SHA-256 berkas berbeda dari arsip asli.
                        </div>
                      )}
                    </div>
                  </div>

                  {expandScanPreview && surat.originalScan.previewDataUrl && (
                    <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <img
                        src={surat.originalScan.previewDataUrl}
                        alt="Salinan Scan Dokumen Asli"
                        referrerPolicy="no-referrer"
                        className="mx-auto max-h-96 w-auto rounded object-contain"
                      />
                    </div>
                  )}
                </div>
              ) : (
                permissions.canCreate && (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
                    <input
                      ref={attachFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setAttachingScan(true);
                        try {
                          const buf = await f.arrayBuffer();
                          const fileHashSha256 = await computeBufferSha256(buf);
                          const scannedAt = new Date().toISOString();
                          let previewDataUrl: string | undefined;
                          if (f.type.startsWith('image/')) {
                            previewDataUrl = await compressImageFileToDataUrl(f, 1000, 0.72);
                          }
                          const qrVerifyDataUrl = await generateOriginalScanQrDataUrl({
                            nomorAgenda: surat.nomorAgenda,
                            nomorSurat: surat.nomorSurat,
                            fileName: f.name,
                            fileHashSha256,
                            scannedAt,
                            scannedByName: currentUser.name,
                          });
                          onAttachScan(surat.id, {
                            fileName: f.name,
                            mimeType: f.type,
                            fileSizeBytes: f.size,
                            fileHashSha256,
                            scannedAt,
                            scannedByName: currentUser.name,
                            scannedByJabatan: currentUser.jabatanLabel,
                            qrVerifyDataUrl,
                            previewDataUrl,
                            extractedByAi: false,
                          });
                        } finally {
                          setAttachingScan(false);
                        }
                      }}
                    />
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="text-xs text-slate-600">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <ScanLine className="h-4 w-4 text-blue-900" />
                          Lampirkan Scan Berkas Fisik / PDF
                        </div>
                        <p className="mt-0.5">
                          Belum ada salinan scan berkas fisik pada arsip ini. Unggah untuk menyegel
                          dengan SHA-256 & QR verifikasi.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={attachingScan}
                        onClick={() => attachFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {attachingScan ? 'Menyegel...' : 'Unggah Scan'}
                      </button>
                    </div>
                  </div>
                )
              )}

              {/* Digital Signature Section (for Outgoing Mail) */}
              {surat.jenis === 'keluar' && (
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Status Tanda Tangan Digital
                    </h3>
                    {surat.digitalSignature && integrityValid !== null && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          integrityValid ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {integrityValid ? (
                          <>
                            <ShieldCheck className="h-4 w-4" />
                            Hash SHA-256 Valid
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="h-4 w-4" />
                            Integritas Tidak Cocok
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {surat.digitalSignature ? (
                    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                      {surat.digitalSignature.qrDataUrl && (
                        <img
                          src={surat.digitalSignature.qrDataUrl}
                          alt="Kode QR Verifikasi Tanda Tangan Digital"
                          referrerPolicy="no-referrer"
                          className="h-24 w-24 shrink-0 rounded border border-slate-200 bg-white p-1"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {surat.digitalSignature.signatureDataUrl && (
                          <img
                            src={surat.digitalSignature.signatureDataUrl}
                            alt="Spesimen Tanda Tangan"
                            referrerPolicy="no-referrer"
                            className="h-14 w-auto object-contain"
                          />
                        )}
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{surat.digitalSignature.signerName}</span>
                        </div>
                        <div className="text-xs text-slate-600">
                          {surat.digitalSignature.signerJabatan} · NIP.{' '}
                          <span className="font-mono tabular-nums">
                            {surat.digitalSignature.signerNIP}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          Waktu TTD: {formatTimestampIndonesia(surat.digitalSignature.signedAt)}
                        </div>
                        <div className="truncate font-mono text-[11px] text-slate-500">
                          SHA-256: {surat.digitalSignature.hashSha256}
                        </div>
                        <details className="pt-1 text-xs text-slate-600">
                          <summary className="cursor-pointer font-medium text-blue-900 hover:underline">
                            Lihat isi teks QR Code
                          </summary>
                          <pre className="mt-1.5 overflow-x-auto rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-700">
{`E-SURAT DINAS | VERIFIKASI TANDA TANGAN ELEKTRONIK
Nomor: ${surat.nomorSurat}
Penandatangan: ${surat.digitalSignature.signerName}
NIP: ${surat.digitalSignature.signerNIP}
Jabatan: ${surat.digitalSignature.signerJabatan}
Waktu: ${surat.digitalSignature.signedAt}
SHA-256: ${surat.digitalSignature.hashSha256.slice(0, 24)}...`}
                          </pre>
                        </details>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                      <p className="text-xs text-slate-600">
                        Dokumen ini belum memiliki tanda tangan digital resmi.
                      </p>
                      {permissions.canSignDigital ? (
                        <button
                          type="button"
                          onClick={() => onOpenSign(surat)}
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                        >
                          <FilePenLine className="h-3.5 w-3.5" />
                          Tandatangani Sekarang
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">
                          Menunggu otorisasi Kepala Dinas / Sekretaris
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Disposition Section (for Incoming Mail) */}
              {surat.jenis === 'masuk' && (
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Disposisi Pimpinan
                  </h3>

                  {surat.disposisi && !permissions.canDisposition && (
                    <div className="mt-3 space-y-2 text-sm">
                      <div>
                        <span className="text-xs text-slate-500">Diteruskan ke:</span>
                        <p className="font-medium text-slate-900">
                          {surat.disposisi.tujuanBidang}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500">Instruksi:</span>
                        <p className="text-slate-800">{surat.disposisi.instruksi}</p>
                      </div>
                      <div className="text-xs text-slate-500">
                        Batas Waktu: {formatTanggalIndonesia(surat.disposisi.batasWaktu)} ·
                        Status: {surat.disposisi.statusTindakLanjut}
                      </div>
                    </div>
                  )}

                  {!surat.disposisi && !permissions.canDisposition && (
                    <p className="mt-2 text-xs text-slate-500">
                      Menunggu arahan disposisi dari Kepala Dinas atau Sekretaris Dinas.
                    </p>
                  )}

                  {permissions.canDisposition && (
                    <form onSubmit={handleSaveDisposition} className="mt-3 space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Diteruskan Kepada Bidang
                          </label>
                          <select
                            value={tujuanBidang}
                            onChange={(e) => setTujuanBidang(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
                          >
                            {BIDANG_DISPOSISI_LIST.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Batas Waktu Tindak Lanjut
                          </label>
                          <input
                            type="date"
                            value={batasWaktu}
                            onChange={(e) => setBatasWaktu(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Isi Instruksi Disposisi
                        </label>
                        <textarea
                          rows={2}
                          value={instruksi}
                          onChange={(e) => setInstruksi(e.target.value)}
                          placeholder="Contoh: Tindak lanjuti dan siapkan laporan teknis paling lambat Jumat..."
                          required
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-800 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <select
                          aria-label="Status tindak lanjut disposisi"
                          value={statusTindakLanjut}
                          onChange={(e) =>
                            setStatusTindakLanjut(
                              e.target.value as 'Belum Diproses' | 'Sedang Diproses' | 'Selesai',
                            )
                          }
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800"
                        >
                          <option value="Belum Diproses">Belum Diproses</option>
                          <option value="Sedang Diproses">Sedang Diproses</option>
                          <option value="Selesai">Selesai</option>
                        </select>

                        <button
                          type="submit"
                          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                        >
                          {surat.disposisi ? 'Perbarui Disposisi' : 'Simpan Disposisi'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>

          {!isLocked && permissions.canExport && (
            <button
              type="button"
              onClick={() => onExportSinglePdf(surat)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              {surat.jenis === 'masuk' ? 'Unduh Lembar Disposisi PDF' : 'Unduh Surat Resmi PDF'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
