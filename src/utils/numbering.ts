import { JenisSurat, SuratRecord } from '../types/surat';

const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

export function toRomanMonth(monthOneBased: number): string {
  const idx = Math.max(1, Math.min(12, monthOneBased)) - 1;
  return ROMAN_MONTHS[idx];
}

export function padSequence(num: number, digits = 3): string {
  return String(num).padStart(digits, '0');
}

export function getNextSequenceNumber(
  records: SuratRecord[],
  jenis: JenisSurat,
  year: number,
): number {
  const matching = records.filter((r) => {
    if (r.jenis !== jenis) return false;
    const recordYear = parseInt(r.tanggalSurat.slice(0, 4), 10);
    return recordYear === year;
  });

  let maxSeq = 0;
  for (const rec of matching) {
    // Try extracting 3-digit sequence from nomorAgenda (e.g., 014/SM/XII/2026)
    const agendaMatch = rec.nomorAgenda.match(/^(\d{1,4})\//);
    if (agendaMatch) {
      const val = parseInt(agendaMatch[1], 10);
      if (val > maxSeq) maxSeq = val;
    }
    // Also check nomorSurat second segment for outgoing mail (e.g., 800/014/DISDIK/XII/2026)
    if (jenis === 'keluar') {
      const parts = rec.nomorSurat.split('/');
      if (parts.length >= 2) {
        const val = parseInt(parts[1], 10);
        if (!Number.isNaN(val) && val > maxSeq) maxSeq = val;
      }
    }
  }
  return maxSeq + 1;
}

export function generateAutoNomorAgenda(
  records: SuratRecord[],
  jenis: JenisSurat,
  tanggalStr: string,
): string {
  const date = tanggalStr ? new Date(`${tanggalStr}T00:00:00`) : new Date();
  const year = Number.isNaN(date.getTime()) ? new Date().getFullYear() : date.getFullYear();
  const month = Number.isNaN(date.getTime()) ? new Date().getMonth() + 1 : date.getMonth() + 1;
  const seq = getNextSequenceNumber(records, jenis, year);
  const code = jenis === 'masuk' ? 'SM' : 'SK';
  return `${padSequence(seq)}/${code}/${toRomanMonth(month)}/${year}`;
}

export function generateAutoNomorSuratKeluar(
  records: SuratRecord[],
  kodeKlasifikasi: string,
  kodeInstansi: string,
  tanggalStr: string,
): string {
  const date = tanggalStr ? new Date(`${tanggalStr}T00:00:00`) : new Date();
  const year = Number.isNaN(date.getTime()) ? new Date().getFullYear() : date.getFullYear();
  const month = Number.isNaN(date.getTime()) ? new Date().getMonth() + 1 : date.getMonth() + 1;
  const seq = getNextSequenceNumber(records, 'keluar', year);
  const cleanKlas = kodeKlasifikasi.trim() || '000';
  const cleanInst = kodeInstansi.trim().toUpperCase() || 'DINAS';
  return `${cleanKlas}/${padSequence(seq)}/${cleanInst}/${toRomanMonth(month)}/${year}`;
}

export const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatTanggalIndonesia(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthName = BULAN_INDONESIA[monthIdx] ?? parts[1];
  return `${day} ${monthName} ${year}`;
}

export function formatTimestampIndonesia(isoTimestamp: string): string {
  if (!isoTimestamp) return '-';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  const day = d.getDate();
  const month = BULAN_INDONESIA[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm} WIB`;
}
