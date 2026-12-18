import { useEffect, useRef, useState } from 'react';
import { FileCheck2, FileText, Loader2, RefreshCw, ScanLine, Upload, X } from 'lucide-react';
import { KLASIFIKASI_ARSIP_LIST, TEMPLAT_SURAT_KELUAR } from '../data/seedData';
import {
  AgencySettings,
  JenisSurat,
  OriginalScanInfo,
  RolePermissions,
  SifatSurat,
  SuratRecord,
  UserAccount,
} from '../types/surat';
import {
  arrayBufferToBase64,
  compressImageFileToDataUrl,
  computeBufferSha256,
  generateOriginalScanQrDataUrl,
} from '../utils/crypto';
import {
  generateAutoNomorAgenda,
  generateAutoNomorSuratKeluar,
} from '../utils/numbering';

interface SuratFormModalProps {
  open: boolean;
  defaultJenis: JenisSurat;
  records: SuratRecord[];
  agency: AgencySettings;
  currentUser: UserAccount;
  permissions: RolePermissions;
  onClose: () => void;
  onSubmit: (newSurat: SuratRecord) => void;
}

interface PendingScanDraft {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileHashSha256: string;
  scannedAt: string;
  previewDataUrl?: string;
  extractedByAi: boolean;
  detectedOriginalSigner?: string;
}

export function SuratFormModal({
  open,
  defaultJenis,
  records,
  agency,
  currentUser,
  permissions,
  onClose,
  onSubmit,
}: SuratFormModalProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const scanFileRef = useRef<HTMLInputElement>(null);

  const [jenis, setJenis] = useState<JenisSurat>(defaultJenis);
  const [kodeKlasifikasi, setKodeKlasifikasi] = useState('005');
  const [tanggalSurat, setTanggalSurat] = useState(todayIso);
  const [nomorAgenda, setNomorAgenda] = useState('');
  const [nomorSurat, setNomorSurat] = useState('');
  const [manualNumberOverride, setManualNumberOverride] = useState(false);
  const [pengirim, setPengirim] = useState('');
  const [penerima, setPenerima] = useState('');
  const [perihal, setPerihal] = useState('');
  const [ringkasan, setRingkasan] = useState('');
  const [isiSurat, setIsiSurat] = useState('');
  const [sifat, setSifat] = useState<SifatSurat>('Biasa');
  const [lampiran, setLampiran] = useState('-');
  const [errorMsg, setErrorMsg] = useState('');

  const [scanning, setScanning] = useState(false);
  const [scanStatusMsg, setScanStatusMsg] = useState('');
  const [scanDraft, setScanDraft] = useState<PendingScanDraft | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setJenis(defaultJenis);
    setKodeKlasifikasi('005');
    setTanggalSurat(todayIso);
    setManualNumberOverride(false);
    setPerihal('');
    setRingkasan('');
    setIsiSurat('');
    setSifat('Biasa');
    setLampiran('-');
    setErrorMsg('');
    setScanning(false);
    setScanStatusMsg('');
    setScanDraft(null);
    setActiveTemplateId('');
    if (defaultJenis === 'masuk') {
      setPengirim('');
      setPenerima(`Kepala ${agency.namaInstansi}`);
      setNomorSurat('');
    } else {
      setPengirim(`Kepala ${agency.namaInstansi}`);
      setPenerima('');
    }
  }, [open, defaultJenis, todayIso, agency.namaInstansi]);

  // Recalculate auto-numbering whenever jenis, klasifikasi, or date changes
  useEffect(() => {
    if (!open) return;
    const autoAgenda = generateAutoNomorAgenda(records, jenis, tanggalSurat);
    setNomorAgenda(autoAgenda);

    if (jenis === 'keluar' && !manualNumberOverride) {
      const autoOut = generateAutoNomorSuratKeluar(
        records,
        kodeKlasifikasi,
        agency.kodeInstansi,
        tanggalSurat,
      );
      setNomorSurat(autoOut);
    }
  }, [open, jenis, kodeKlasifikasi, tanggalSurat, records, agency.kodeInstansi, manualNumberOverride]);

  if (!open) return null;

  const handleRegenerateNumber = () => {
    setManualNumberOverride(false);
    setNomorAgenda(generateAutoNomorAgenda(records, jenis, tanggalSurat));
    if (jenis === 'keluar') {
      setNomorSurat(
        generateAutoNomorSuratKeluar(
          records,
          kodeKlasifikasi,
          agency.kodeInstansi,
          tanggalSurat,
        ),
      );
    }
  };

  const handleScanOriginalDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Format dokumen scan harus JPG, PNG, WebP, atau PDF.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Ukuran dokumen scan maksimal 10 MB.');
      return;
    }

    setErrorMsg('');
    setScanning(true);
    setScanStatusMsg('Menghitung sidik jari SHA-256 & memindai isi dokumen asli...');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const fileHashSha256 = await computeBufferSha256(arrayBuffer);
      const base64Data = arrayBufferToBase64(arrayBuffer);

      let previewDataUrl: string | undefined;
      if (file.type.startsWith('image/')) {
        previewDataUrl = await compressImageFileToDataUrl(file, 1000, 0.72);
      }

      const response = await fetch('/api/scan-surat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: file.type,
          base64Data,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        nomorSurat?: string;
        tanggalSurat?: string;
        pengirim?: string;
        penerima?: string;
        perihal?: string;
        kodeKlasifikasi?: string;
        sifat?: SifatSurat;
        lampiran?: string;
        ringkasan?: string;
        isiSurat?: string;
        penandatanganAsli?: string;
      };

      if (!response.ok) {
        // Keep SHA-256 verification even if AI extraction failed
        setScanDraft({
          fileName: file.name,
          mimeType: file.type,
          fileSizeBytes: file.size,
          fileHashSha256,
          scannedAt: new Date().toISOString(),
          previewDataUrl,
          extractedByAi: false,
        });
        setErrorMsg(
          payload.error ||
            'Pemindaian otomatis gagal, namun sidik jari berkas asli tetap tersimpan untuk verifikasi.',
        );
        setScanStatusMsg('');
        return;
      }

      if (payload.nomorSurat) {
        if (jenis === 'masuk') {
          setNomorSurat(payload.nomorSurat);
        } else if (permissions.canOverrideNumber) {
          setManualNumberOverride(true);
          setNomorSurat(payload.nomorSurat);
        }
      }
      if (payload.tanggalSurat) setTanggalSurat(payload.tanggalSurat);
      if (payload.pengirim) setPengirim(payload.pengirim);
      if (payload.penerima) setPenerima(payload.penerima);
      if (payload.perihal) setPerihal(payload.perihal);
      if (payload.kodeKlasifikasi) setKodeKlasifikasi(payload.kodeKlasifikasi);
      if (payload.sifat) setSifat(payload.sifat);
      if (payload.lampiran) setLampiran(payload.lampiran);
      if (payload.ringkasan) setRingkasan(payload.ringkasan);
      if (payload.isiSurat) setIsiSurat(payload.isiSurat);

      setScanDraft({
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
        fileHashSha256,
        scannedAt: new Date().toISOString(),
        previewDataUrl,
        extractedByAi: true,
        detectedOriginalSigner: payload.penandatanganAsli || undefined,
      });
      setScanStatusMsg(
        'Dokumen asli berhasil dipindai dan disegel dengan sidik jari digital SHA-256.',
      );
    } catch {
      setErrorMsg('Gagal menghubungi layanan pemindai dokumen.');
      setScanStatusMsg('');
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomorSurat.trim() || !perihal.trim() || !pengirim.trim() || !penerima.trim()) {
      setErrorMsg('Harap lengkapi Nomor Surat, Pengirim, Penerima, dan Perihal.');
      return;
    }

    const duplicate = records.some(
      (r) =>
        r.nomorSurat.trim().toLowerCase() === nomorSurat.trim().toLowerCase() &&
        r.jenis === jenis,
    );
    if (duplicate) {
      setErrorMsg(
        `Nomor surat "${nomorSurat}" sudah terdaftar pada arsip. Gunakan penomoran otomatis atau nomor lain.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const klasObj = KLASIFIKASI_ARSIP_LIST.find((k) => k.kode === kodeKlasifikasi);
      const nowIso = new Date().toISOString();

      let originalScan: OriginalScanInfo | undefined;
      if (scanDraft) {
        const qrVerifyDataUrl = await generateOriginalScanQrDataUrl({
          nomorAgenda: nomorAgenda.trim(),
          nomorSurat: nomorSurat.trim(),
          fileName: scanDraft.fileName,
          fileHashSha256: scanDraft.fileHashSha256,
          scannedAt: scanDraft.scannedAt,
          scannedByName: currentUser.name,
        });

        originalScan = {
          fileName: scanDraft.fileName,
          mimeType: scanDraft.mimeType,
          fileSizeBytes: scanDraft.fileSizeBytes,
          fileHashSha256: scanDraft.fileHashSha256,
          scannedAt: scanDraft.scannedAt,
          scannedByName: currentUser.name,
          scannedByJabatan: currentUser.jabatanLabel,
          qrVerifyDataUrl,
          previewDataUrl: scanDraft.previewDataUrl,
          extractedByAi: scanDraft.extractedByAi,
          detectedOriginalSigner: scanDraft.detectedOriginalSigner,
        };
      }

      const record: SuratRecord = {
        id: `srt-${Date.now()}`,
        jenis,
        nomorAgenda: nomorAgenda.trim(),
        nomorSurat: nomorSurat.trim(),
        kodeKlasifikasi,
        namaKlasifikasi: klasObj?.label ?? 'Umum',
        tanggalSurat,
        tanggalCatat: todayIso,
        pengirim: pengirim.trim(),
        penerima: penerima.trim(),
        perihal: perihal.trim(),
        ringkasan: ringkasan.trim() || perihal.trim(),
        isiSurat: isiSurat.trim() || ringkasan.trim() || perihal.trim(),
        sifat,
        status: jenis === 'masuk' ? 'Diterima' : 'Menunggu TTD',
        lampiran: lampiran.trim() || '-',
        createdById: currentUser.id,
        createdByName: currentUser.name,
        createdAt: nowIso,
        updatedAt: nowIso,
        originalScan,
      };

      onSubmit(record);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label="Formulir Pencatatan Surat Dinas"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Pencatatan Surat Dinas
            </h2>
            <p className="text-xs text-slate-500">
              Pindai dokumen asli (masuk/keluar) untuk pengisian otomatis dan arsip digital
              terverifikasi SHA-256.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup formulir"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Segmented Type Selector */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <span className="text-xs font-semibold text-slate-700">Jenis Pencatatan</span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setJenis('masuk');
                  setManualNumberOverride(false);
                  setNomorSurat('');
                  setPengirim('');
                  setPenerima(`Kepala ${agency.namaInstansi}`);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  jenis === 'masuk'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Surat Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setJenis('keluar');
                  setManualNumberOverride(false);
                  setPengirim(`Kepala ${agency.namaInstansi}`);
                  setPenerima('');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  jenis === 'keluar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Surat Keluar
              </button>
            </div>
          </div>

          {/* Scan Otomatis Dokumen Asli (Surat Masuk & Surat Keluar) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <input
              ref={scanFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleScanOriginalDocument}
              className="hidden"
            />
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <ScanLine className="h-4 w-4 text-blue-900" />
                  <span>
                    Scan Otomatis Dokumen {jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}{' '}
                    (Foto / Scan / PDF)
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {jenis === 'masuk'
                    ? 'Membaca nomor surat, pengirim, perihal, dan isi naskah secara otomatis serta menyegel berkas asli dengan hash SHA-256 & QR.'
                    : 'Pindai arsip fisik/PDF surat keluar untuk mengisi perihal, tujuan, dan isi surat sekaligus menyimpan salinan scan terverifikasi SHA-256.'}
                </p>
              </div>
              <button
                type="button"
                disabled={scanning}
                onClick={() => scanFileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Memindai...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    {scanDraft ? 'Pindai Ulang Berkas' : 'Unggah & Pindai'}
                  </>
                )}
              </button>
            </div>

            {scanStatusMsg && (
              <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700">
                <FileCheck2 className="h-4 w-4 shrink-0" />
                <span>{scanStatusMsg}</span>
              </div>
            )}

            {scanDraft && (
              <div className="mt-3 flex items-start gap-3 rounded-md border border-slate-200 bg-white p-3">
                {scanDraft.previewDataUrl && (
                  <img
                    src={scanDraft.previewDataUrl}
                    alt="Pratinjau Scan Dokumen Asli"
                    referrerPolicy="no-referrer"
                    className="h-16 w-14 shrink-0 rounded border border-slate-200 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 text-xs">
                  <div className="truncate font-semibold text-slate-900">
                    {scanDraft.fileName}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                    SHA-256: {scanDraft.fileHashSha256}
                  </div>
                  {scanDraft.detectedOriginalSigner && (
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      Penandatangan Terdeteksi: {scanDraft.detectedOriginalSigner}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Templat Baku Tata Naskah Dinas (Surat Keluar) */}
          {jenis === 'keluar' && (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <FileText className="h-4 w-4 text-blue-900" />
                  <span>Templat Baku Tata Naskah Dinas</span>
                </div>
                {activeTemplateId && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTemplateId('');
                      setPerihal('');
                      setIsiSurat('');
                      setRingkasan('');
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                  >
                    Kosongkan
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Pilih format resmi agar klasifikasi, penomoran otomatis, dan kerangka isi surat
                langsung terisi.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {TEMPLAT_SURAT_KELUAR.map((tpl) => {
                  const selected = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setActiveTemplateId(tpl.id);
                        setManualNumberOverride(false);
                        setKodeKlasifikasi(tpl.kodeKlasifikasi);
                        setSifat(tpl.sifat);
                        setLampiran(tpl.lampiran);
                        setPerihal(tpl.perihal);
                        setIsiSurat(tpl.isiSurat);
                        setRingkasan(tpl.isiSurat);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-blue-900 bg-blue-50 text-blue-950'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Kode Klasifikasi Arsip
              </label>
              <select
                value={kodeKlasifikasi}
                onChange={(e) => setKodeKlasifikasi(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {KLASIFIKASI_ARSIP_LIST.map((k) => (
                  <option key={k.kode} value={k.kode}>
                    {k.kode} — {k.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tanggal Surat
              </label>
              <input
                type="date"
                value={tanggalSurat}
                onChange={(e) => setTanggalSurat(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          {/* Automatic Numbering Box */}
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nomor Agenda (Otomatis)
              </label>
              <input
                type="text"
                value={nomorAgenda}
                readOnly={!permissions.canOverrideNumber}
                onChange={(e) => setNomorAgenda(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none read-only:bg-slate-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  {jenis === 'keluar' ? 'Nomor Surat Resmi (Otomatis)' : 'Nomor Surat Asli Pengirim'}
                </label>
                {jenis === 'keluar' && (
                  <button
                    type="button"
                    onClick={handleRegenerateNumber}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-900 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reset Otomatis
                  </button>
                )}
              </div>
              <input
                type="text"
                value={nomorSurat}
                readOnly={jenis === 'keluar' && !permissions.canOverrideNumber}
                onChange={(e) => {
                  if (jenis === 'keluar') setManualNumberOverride(true);
                  setNomorSurat(e.target.value);
                }}
                placeholder={jenis === 'masuk' ? 'Contoh: 005/128/SETDA/XII/2026' : ''}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none read-only:bg-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {jenis === 'masuk' ? 'Instansi Pengirim' : 'Pejabat Penandatangan / Unit'}
              </label>
              <input
                type="text"
                value={pengirim}
                onChange={(e) => setPengirim(e.target.value)}
                placeholder="Nama instansi atau pejabat pengirim"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {jenis === 'masuk' ? 'Ditujukan Kepada' : 'Instansi / Pejabat Penerima'}
              </label>
              <input
                type="text"
                value={penerima}
                onChange={(e) => setPenerima(e.target.value)}
                placeholder="Nama instansi atau tujuan surat"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Perihal Surat
            </label>
            <input
              type="text"
              value={perihal}
              onChange={(e) => setPerihal(e.target.value)}
              placeholder="Ringkasan pokok maksud surat"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Sifat & Tingkat Keamanan Arsip
              </label>
              <select
                value={sifat}
                onChange={(e) => setSifat(e.target.value as SifatSurat)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                <option value="Biasa">Biasa (Terbuka Internal)</option>
                <option value="Penting">Penting (Prioritas)</option>
                <option value="Segera">Segera (Kilat)</option>
                <option value="Rahasia">Rahasia (Terkunci Berdasarkan Jabatan)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Lampiran
              </label>
              <input
                type="text"
                value={lampiran}
                onChange={(e) => setLampiran(e.target.value)}
                placeholder="Contoh: 1 Berkas, atau -"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {jenis === 'keluar'
                ? 'Isi Pokok Naskah Surat'
                : 'Isi Naskah Surat Asli (Hasil Scan / Ringkasan)'}
            </label>
            <textarea
              rows={5}
              value={isiSurat}
              onChange={(e) => {
                setIsiSurat(e.target.value);
                if (!ringkasan) setRingkasan(e.target.value);
              }}
              placeholder="Tuliskan atau pindai isi lengkap surat asli agar tersimpan secara digital..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || scanning}
              className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan ke Arsip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
