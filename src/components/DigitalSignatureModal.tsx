import { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, ImagePlus, ShieldCheck, X } from 'lucide-react';
import { DigitalSignature, SuratRecord, UserAccount } from '../types/surat';
import {
  computeLetterSha256,
  createSpecimenSignatureDataUrl,
  generateSignatureQrDataUrl,
} from '../utils/crypto';

interface DigitalSignatureModalProps {
  surat: SuratRecord | null;
  currentUser: UserAccount;
  onClose: () => void;
  onSigned: (suratId: string, signature: DigitalSignature) => void;
}

export function DigitalSignatureModal({
  surat,
  currentUser,
  onClose,
  onSigned,
}: DigitalSignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [mode, setMode] = useState<'specimen' | 'upload' | 'canvas'>('specimen');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const specimenPreviewUrl = useMemo(() => {
    if (!surat) return '';
    return createSpecimenSignatureDataUrl(currentUser.name, currentUser.jabatanLabel);
  }, [surat, currentUser.name, currentUser.jabatanLabel]);

  useEffect(() => {
    if (!surat) return;
    setMode('specimen');
    setHasStroke(false);
    setUploadedDataUrl('');
    setUploadedFileName('');
    setPinInput('');
    setErrorMsg('');
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [surat]);

  if (!surat) return null;

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Format file harus berupa gambar PNG atau JPG.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        setUploadedFileName(file.name);
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (pinInput.trim() !== currentUser.pin) {
      setErrorMsg('PIN otorisasi jabatan tidak sesuai (PIN standar akun demo: 1234).');
      return;
    }

    if (mode === 'canvas' && !hasStroke) {
      setErrorMsg('Silakan goreskan tanda tangan pada kanvas atau pilih Spesimen Otomatis.');
      return;
    }

    if (mode === 'upload' && !uploadedDataUrl) {
      setErrorMsg('Silakan unggah gambar tanda tangan PNG/JPG terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const signedAt = new Date().toISOString();
      let signatureDataUrl = specimenPreviewUrl;
      if (mode === 'canvas' && canvasRef.current) {
        signatureDataUrl = canvasRef.current.toDataURL('image/png');
      } else if (mode === 'upload' && uploadedDataUrl) {
        signatureDataUrl = uploadedDataUrl;
      }

      const hashSha256 = await computeLetterSha256(surat, currentUser.nip, signedAt);
      const qrDataUrl = await generateSignatureQrDataUrl({
        nomorSurat: surat.nomorSurat,
        signerName: currentUser.name,
        signerNIP: currentUser.nip,
        signerJabatan: currentUser.jabatanLabel,
        signedAt,
        hashSha256,
      });

      const signature: DigitalSignature = {
        signerId: currentUser.id,
        signerName: currentUser.name,
        signerNIP: currentUser.nip,
        signerJabatan: currentUser.jabatanLabel,
        signedAt,
        hashSha256,
        signatureDataUrl,
        qrDataUrl,
        algorithm: 'SHA-256 + ECDSA-Sim',
      };

      onSigned(surat.id, signature);
      onClose();
    } catch {
      setErrorMsg('Gagal menghasilkan tanda tangan digital.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label="Penandatanganan Digital Surat Dinas"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Tanda Tangan Digital Resmi
            </h2>
            <p className="mt-0.5 font-mono text-xs text-slate-500">{surat.nomorSurat}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup modal tanda tangan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSignSubmit} className="space-y-4 px-6 py-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div className="font-semibold text-slate-900">{surat.perihal}</div>
            <div className="mt-1 text-slate-600">
              Penandatangan: <span className="font-medium text-slate-900">{currentUser.name}</span>{' '}
              ({currentUser.jabatanLabel})
            </div>
            <div className="mt-0.5 font-mono text-slate-500">NIP. {currentUser.nip}</div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Signature Mode Tabs */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700">
              Metode Tanda Tangan
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('specimen')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'specimen'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Spesimen Otomatis
              </button>
              <button
                type="button"
                onClick={() => setMode('upload')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'upload'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unggah Gambar
              </button>
              <button
                type="button"
                onClick={() => setMode('canvas')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'canvas'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Goresan Mouse
              </button>
            </div>
          </div>

          {mode === 'specimen' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-700">
                Pratinjau Spesimen Resmi (tanpa perlu menggambar manual):
              </div>
              {specimenPreviewUrl && (
                <div className="mt-2 flex justify-center rounded-md border border-slate-200 bg-white p-2">
                  <img
                    src={specimenPreviewUrl}
                    alt="Pratinjau Spesimen Tanda Tangan Pejabat"
                    referrerPolicy="no-referrer"
                    className="h-24 w-auto object-contain"
                  />
                </div>
              )}
              <p className="mt-2 text-[11px] text-slate-500">
                Disertai segel elektronik QR Code & hash SHA-256 unik untuk dokumen ini.
              </p>
            </div>
          )}

          {mode === 'upload' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-xs text-slate-600">
                  {uploadedFileName ? (
                    <span className="font-medium text-slate-900">{uploadedFileName}</span>
                  ) : (
                    'Unggah hasil pindai/foto tanda tangan (PNG transparan atau JPG).'
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Pilih Gambar
                </button>
              </div>
              {uploadedDataUrl && (
                <div className="mt-3 flex justify-center rounded-md border border-slate-200 bg-white p-2">
                  <img
                    src={uploadedDataUrl}
                    alt="Pratinjau Tanda Tangan Diunggah"
                    referrerPolicy="no-referrer"
                    className="h-24 w-auto object-contain"
                  />
                </div>
              )}
            </div>
          )}

          {mode === 'canvas' && (
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Bubuhkan tanda tangan pada area di bawah ini</span>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Bersihkan
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={460}
                height={150}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="mt-1.5 h-36 w-full touch-none rounded-lg border border-dashed border-slate-300 bg-white cursor-crosshair"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              PIN Verifikasi Jabatan (Demo: <span className="font-mono">1234</span>)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN otorisasi"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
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
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? 'Memproses...' : 'Sahkan & Tandatangani'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
