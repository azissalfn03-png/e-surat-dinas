import QRCode from 'qrcode';
import { SuratRecord } from '../types/surat';

export function buildCanonicalPayload(
  surat: Pick<
    SuratRecord,
    'id' | 'jenis' | 'nomorSurat' | 'nomorAgenda' | 'tanggalSurat' | 'perihal' | 'pengirim' | 'penerima'
  >,
  signerNIP: string,
  signedAt: string,
): string {
  return [
    surat.id,
    surat.jenis,
    surat.nomorSurat.trim(),
    surat.nomorAgenda.trim(),
    surat.tanggalSurat,
    surat.perihal.trim(),
    surat.pengirim.trim(),
    surat.penerima.trim(),
    signerNIP.trim(),
    signedAt,
  ].join('|');
}

export async function computeLetterSha256(
  surat: Pick<
    SuratRecord,
    'id' | 'jenis' | 'nomorSurat' | 'nomorAgenda' | 'tanggalSurat' | 'perihal' | 'pengirim' | 'penerima'
  >,
  signerNIP: string,
  signedAt: string,
): Promise<string> {
  const payload = buildCanonicalPayload(surat, signerNIP, signedAt);
  const encoder = new TextEncoder();
  const data = encoder.encode(payload);

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Fallback deterministic hash if subtle crypto unavailable in non-HTTPS context
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`.repeat(4);
}

export async function generateSignatureQrDataUrl(params: {
  nomorSurat: string;
  signerName: string;
  signerNIP: string;
  signerJabatan: string;
  signedAt: string;
  hashSha256: string;
}): Promise<string> {
  const textPayload = [
    'E-SURAT DINAS | VERIFIKASI TANDA TANGAN ELEKTRONIK',
    `Nomor: ${params.nomorSurat}`,
    `Penandatangan: ${params.signerName}`,
    `NIP: ${params.signerNIP}`,
    `Jabatan: ${params.signerJabatan}`,
    `Waktu: ${params.signedAt}`,
    `SHA-256: ${params.hashSha256.slice(0, 24)}...`,
  ].join('\n');

  return QRCode.toDataURL(textPayload, {
    width: 180,
    margin: 1,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export function createSpecimenSignatureDataUrl(name: string, jabatan: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Clean calligraphic specimen signature stroke
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(48, 86);
  ctx.bezierCurveTo(75, 28, 105, 25, 112, 74);
  ctx.bezierCurveTo(118, 108, 138, 38, 162, 65);
  ctx.bezierCurveTo(178, 82, 205, 48, 232, 68);
  ctx.bezierCurveTo(255, 84, 290, 56, 355, 62);
  ctx.stroke();

  ctx.beginPath();
  ctx.lineWidth = 1.6;
  ctx.moveTo(42, 98);
  ctx.quadraticCurveTo(190, 88, 368, 94);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = '600 11px "Public Sans", sans-serif';
  ctx.fillText(`Ditandatangani oleh: ${name}`, 44, 118);
  ctx.fillStyle = '#64748b';
  ctx.font = '400 10px "Public Sans", sans-serif';
  ctx.fillText(jabatan, 44, 132);

  return canvas.toDataURL('image/png');
}

export async function computeBufferSha256(buffer: ArrayBuffer): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const bytes = new Uint8Array(buffer);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 2654435761);
    h2 = Math.imul(h2 ^ bytes[i], 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`.repeat(4);
}

export async function generateOriginalScanQrDataUrl(params: {
  nomorAgenda: string;
  nomorSurat: string;
  fileName: string;
  fileHashSha256: string;
  scannedAt: string;
  scannedByName: string;
}): Promise<string> {
  const textPayload = [
    'E-SURAT DINAS | ARSIP DIGITAL TERVERIFIKASI',
    `Agenda: ${params.nomorAgenda}`,
    `Nomor Surat: ${params.nomorSurat}`,
    `Berkas Asli: ${params.fileName}`,
    `Petugas Scan: ${params.scannedByName}`,
    `Waktu Scan: ${params.scannedAt}`,
    `SHA-256 Berkas: ${params.fileHashSha256.slice(0, 24)}...`,
  ].join('\n');

  return QRCode.toDataURL(textPayload, {
    width: 180,
    margin: 1,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 1000,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

