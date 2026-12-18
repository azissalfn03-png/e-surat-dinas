// Menghasilkan db/seed.sql dari src/data/seedData.ts agar seed tetap satu sumber.
// Jalankan: npx tsx db/generate-seed.ts  (cukup saat ingin mengubah seed)
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { computeLetterSha256 } from '../src/utils/crypto';
import {
  DEFAULT_AGENCY_SETTINGS,
  DEFAULT_ROLES,
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_SURAT_RECORDS,
} from '../src/data/seedData';

const __dirname = dirname(fileURLToPath(import.meta.url));

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "''");

const json = (v: unknown): string | null =>
  v === undefined || v === null ? null : `'${esc(JSON.stringify(v))}'`;

const isoToSql = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(
    d.getUTCHours(),
  )}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}`;
};

const svgSignatureDataUrl = (name: string, jabatan: string): string => {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='140'>` +
    `<style>.n{font:600 11px sans-serif;fill:#334155}.j{font:400 10px sans-serif;fill:#64748b}</style>` +
    `<path d='M48 86 C75 28 105 25 112 74 C118 108 138 38 162 65 C178 82 205 48 232 68 C255 84 290 56 355 62' ` +
    `fill='none' stroke='#1e3a8a' stroke-width='2.6' stroke-linecap='round'/>` +
    `<path d='M42 98 Q190 88 368 94' fill='none' stroke='#334155' stroke-width='1.6'/>` +
    `<text x='44' y='118' class='n'>Ditandatangani oleh: ${esc(name)}</text>` +
    `<text x='44' y='132' class='j'>${esc(jabatan)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

async function buildSignedSample(): Promise<object | null> {
  const sample = INITIAL_SURAT_RECORDS.find((r) => r.id === 'srt-203');
  if (!sample) return null;
  const signer = DEMO_USERS[0];
  const signedAt = '2026-12-10T15:20:00.000Z';
  const hashSha256 = await computeLetterSha256(sample, signer.nip, signedAt);
  const qrDataUrl = await QRCode.toDataURL(
    [
      'E-SURAT DINAS | VERIFIKASI TANDA TANGAN ELEKTRONIK',
      `Nomor: ${sample.nomorSurat}`,
      `Penandatangan: ${signer.name}`,
      `NIP: ${signer.nip}`,
      `Jabatan: ${signer.jabatanLabel}`,
      `Waktu: ${signedAt}`,
      `SHA-256: ${hashSha256.slice(0, 24)}...`,
    ].join('\n'),
    { width: 180, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } },
  );
  return {
    signerId: signer.id,
    signerName: signer.name,
    signerNIP: signer.nip,
    signerJabatan: signer.jabatanLabel,
    signedAt,
    hashSha256,
    signatureDataUrl: svgSignatureDataUrl(signer.name, signer.jabatanLabel),
    qrDataUrl,
    algorithm: 'SHA-256 + ECDSA-Sim',
  };
}

const pinHash = (pin: string) => createHash('sha256').update(pin).digest('hex');

async function main() {
  const signed = await buildSignedSample();
  const sampleSignature = (id: string) => (signed && id === 'srt-203' ? json(signed) : 'NULL');

  const rows: string[] = [];

  rows.push(`USE esurat_dinas;`);

  rows.push(`INSERT INTO roles (id, label, eselon, description, permissions) VALUES`);
  rows.push(
    DEFAULT_ROLES.map(
      (r) =>
        `('${esc(r.id)}','${esc(r.label)}','${esc(r.eselon)}','${esc(r.description)}',${json(
          r.permissions,
        )})`,
    ).join(',\n') + ';',
  );

  rows.push(
    `INSERT INTO agency (id, induk_instansi, nama_instansi, kode_instansi, alamat, telepon, email, website, kota) VALUES ` +
      `(1,'${esc(DEFAULT_AGENCY_SETTINGS.indukInstansi)}','${esc(
        DEFAULT_AGENCY_SETTINGS.namaInstansi,
      )}','${esc(DEFAULT_AGENCY_SETTINGS.kodeInstansi)}','${esc(
        DEFAULT_AGENCY_SETTINGS.alamat,
      )}','${esc(DEFAULT_AGENCY_SETTINGS.telepon)}','${esc(
        DEFAULT_AGENCY_SETTINGS.email,
      )}','${esc(DEFAULT_AGENCY_SETTINGS.website)}','${esc(DEFAULT_AGENCY_SETTINGS.kota)}');`,
  );

  rows.push(`INSERT INTO users (id, name, nip, jabatan_id, jabatan_label, unit, pangkat, pin_hash) VALUES`);
  rows.push(
    DEMO_USERS.map(
      (u) =>
        `('${esc(u.id)}','${esc(u.name)}','${esc(u.nip)}','${esc(u.jabatanId)}','${esc(
          u.jabatanLabel,
        )}','${esc(u.unit)}','${esc(u.pangkat)}','${pinHash(u.pin)}')`,
    ).join(',\n') + ';',
  );

  rows.push(`INSERT INTO surat (id, jenis, nomor_agenda, nomor_surat, kode_klasifikasi, nama_klasifikasi, tanggal_surat, tanggal_catat, pengirim, penerima, perihal, ringkasan, isi_surat, sifat, status, lampiran, created_by_id, created_by_name, created_at, updated_at, digital_signature, disposisi, original_scan) VALUES`);
  rows.push(
    INITIAL_SURAT_RECORDS.map((s) => {
      const sign = sampleSignature(s.id);
      return `('${esc(s.id)}','${esc(s.jenis)}','${esc(s.nomorAgenda)}','${esc(
        s.nomorSurat,
      )}','${esc(s.kodeKlasifikasi)}','${esc(s.namaKlasifikasi)}','${esc(
        s.tanggalSurat,
      )}','${esc(s.tanggalCatat)}','${esc(s.pengirim)}','${esc(s.penerima)}','${esc(
        s.perihal,
      )}','${esc(s.ringkasan)}','${esc(s.isiSurat)}','${esc(s.sifat)}','${esc(
        s.status,
      )}','${esc(s.lampiran)}','${esc(s.createdById)}','${esc(s.createdByName)}','${isoToSql(
        s.createdAt,
      )}','${isoToSql(s.updatedAt)}',${sign},${json(s.disposisi)},${json(s.originalScan)})`;
    }).join(',\n') + ';',
  );

  rows.push(`INSERT INTO audit_logs (id, timestamp, actor_name, actor_jabatan, action, target_nomor, detail) VALUES`);
  rows.push(
    INITIAL_AUDIT_LOGS.map(
      (a) =>
        `('${esc(a.id)}','${isoToSql(a.timestamp)}','${esc(a.actorName)}','${esc(
          a.actorJabatan,
        )}','${esc(a.action)}','${esc(a.targetNomor)}','${esc(a.detail)}')`,
    ).join(',\n') + ';',
  );

  const out = rows.join('\n\n') + '\n';
  writeFileSync(join(__dirname, 'seed.sql'), out, 'utf8');
  console.log(`db/seed.sql ditulis (${out.length} bytes).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});