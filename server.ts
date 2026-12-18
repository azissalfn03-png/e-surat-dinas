import 'dotenv/config';
import express from 'express';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import mariadb from 'mariadb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const VALID_KLASIFIKASI = new Set(['000', '005', '090', '100', '400', '555', '800', '900']);
const VALID_SIFAT = new Set(['Biasa', 'Penting', 'Segera', 'Rahasia']);

const pool = mariadb.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'esurat',
  password: process.env.DB_PASSWORD || 'esurat-pass',
  database: process.env.DB_NAME || 'esurat_dinas',
  connectionLimit: 10,
  dateStrings: true,
  supportBigNumbers: true,
});

// Normalisasi baris DB -> bentuk yang dipakai frontend (camelCase + JSON parse)
const mapSurat = (r: Record<string, any>) => ({
  id: r.id,
  jenis: r.jenis,
  nomorAgenda: r.nomor_agenda,
  nomorSurat: r.nomor_surat,
  kodeKlasifikasi: r.kode_klasifikasi,
  namaKlasifikasi: r.nama_klasifikasi,
  tanggalSurat: r.tanggal_surat,
  tanggalCatat: r.tanggal_catat,
  pengirim: r.pengirim,
  penerima: r.penerima,
  perihal: r.perihal,
  ringkasan: r.ringkasan ?? '',
  isiSurat: r.isi_surat ?? '',
  sifat: r.sifat,
  status: r.status,
  lampiran: r.lampiran,
  createdById: r.created_by_id,
  createdByName: r.created_by_name,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  digitalSignature:
    typeof r.digital_signature === 'string' ? JSON.parse(r.digital_signature) : r.digital_signature,
  disposisi: typeof r.disposisi === 'string' ? JSON.parse(r.disposisi) : r.disposisi,
  originalScan: typeof r.original_scan === 'string' ? JSON.parse(r.original_scan) : r.original_scan,
});

const mapRole = (r: Record<string, any>) => ({
  id: r.id,
  label: r.label,
  eselon: r.eselon,
  description: r.description,
  permissions: typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions,
});

const mapAgency = (r: Record<string, any>) => ({
  indukInstansi: r.induk_instansi,
  namaInstansi: r.nama_instansi,
  kodeInstansi: r.kode_instansi,
  alamat: r.alamat,
  telepon: r.telepon,
  email: r.email,
  website: r.website,
  kota: r.kota,
});

const mapAudit = (r: Record<string, any>) => ({
  id: r.id,
  timestamp: r.timestamp,
  actorName: r.actor_name,
  actorJabatan: r.actor_jabatan,
  action: r.action,
  targetNomor: r.target_nomor,
  detail: r.detail,
});

const mapUser = (r: Record<string, any>) => ({
  id: r.id,
  name: r.name,
  nip: r.nip,
  jabatanId: r.jabatan_id,
  jabatanLabel: r.jabatan_label,
  unit: r.unit,
  pangkat: r.pangkat,
  pin: '••••',
});

const pinHash = (pin: string) => createHash('sha256').update(pin).digest('hex');

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '15mb' }));

  // ---------- Reference data ----------
  app.get('/api/config', async (_req, res) => {
    try {
      const [roles, agencyRows, users] = await Promise.all([
        pool.query('SELECT * FROM roles'),
        pool.query('SELECT * FROM agency WHERE id = 1'),
        pool.query('SELECT * FROM users'),
      ]);
      res.json({
        roles: roles.map(mapRole),
        agency: mapAgency(agencyRows[0]),
        users: users.map(mapUser),
      });
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  // ---------- Surat ----------
  app.get('/api/surat', async (_req, res) => {
    try {
      const rows = await pool.query(
        'SELECT * FROM surat ORDER BY tanggal_catat DESC, created_at DESC',
      );
      res.json(rows.map(mapSurat));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  app.post('/api/surat', async (req, res) => {
    const b = req.body;
    const id = b.id ?? `srt-${Date.now().toString(36)}`;
    try {
      const result = await pool.query(
        `INSERT INTO surat
          (id, jenis, nomor_agenda, nomor_surat, kode_klasifikasi, nama_klasifikasi, tanggal_surat, tanggal_catat,
           pengirim, penerima, perihal, ringkasan, isi_surat, sifat, status, lampiran, created_by_id, created_by_name,
           created_at, updated_at, digital_signature, disposisi, original_scan)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          id,
          b.jenis,
          b.nomorAgenda,
          b.nomorSurat,
          b.kodeKlasifikasi,
          b.namaKlasifikasi,
          b.tanggalSurat,
          b.tanggalCatat,
          b.pengirim,
          b.penerima,
          b.perihal,
          b.ringkasan,
          b.isiSurat,
          b.sifat,
          b.status,
          b.lampiran,
          b.createdById,
          b.createdByName,
          b.createdAt,
          b.updatedAt,
          b.digitalSignature ?? null,
          b.disposisi ?? null,
          b.originalScan ?? null,
        ],
      );
      const [row] = await pool.query('SELECT * FROM surat WHERE id = ?', [id]);
      res.status(201).json(mapSurat(row));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  app.patch('/api/surat/:id', async (req, res) => {
    const { id } = req.params;
    const b = req.body;

    // Bidang yang bisa diubah: seluruh state surat (status, disposisi, signature, scan, dll)
    const fields: Record<string, unknown> = {
      jenis: b.jenis,
      nomor_agenda: b.nomorAgenda,
      nomor_surat: b.nomorSurat,
      kode_klasifikasi: b.kodeKlasifikasi,
      nama_klasifikasi: b.namaKlasifikasi,
      tanggal_surat: b.tanggalSurat,
      tanggal_catat: b.tanggalCatat,
      pengirim: b.pengirim,
      penerima: b.penerima,
      perihal: b.perihal,
      ringkasan: b.ringkasan,
      isi_surat: b.isiSurat,
      sifat: b.sifat,
      status: b.status,
      lampiran: b.lampiran,
      created_by_id: b.createdById,
      created_by_name: b.createdByName,
      created_at: b.createdAt,
      updated_at: b.updatedAt,
      digital_signature: b.digitalSignature ?? undefined,
      disposisi: b.disposisi ?? undefined,
      original_scan: b.originalScan ?? undefined,
    };

    const cols: string[] = [];
    const vals: unknown[] = [];
    for (const [col, val] of Object.entries(fields)) {
      if (val !== undefined) {
        cols.push(`${col} = ?`);
        vals.push(val);
      }
    }
    if (cols.length === 0) {
      return res.status(400).json({ error: 'Tidak ada data yang diubah.' });
    }

    try {
      await pool.query(`UPDATE surat SET ${cols.join(', ')} WHERE id = ?`, [...vals, id]);
      const [row] = await pool.query('SELECT * FROM surat WHERE id = ?', [id]);
      if (!row) return res.status(404).json({ error: 'Surat tidak ditemukan.' });
      res.json(mapSurat(row));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  app.delete('/api/surat/:id', async (req, res) => {
    try {
      await pool.query('DELETE FROM surat WHERE id = ?', [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  // ---------- Audit ----------
  app.get('/api/audit', async (_req, res) => {
    try {
      const rows = await pool.query('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 100');
      res.json(rows.map(mapAudit));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  app.post('/api/audit', async (req, res) => {
    const a = req.body;
    const id = a.id ?? `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await pool.query(
        'INSERT INTO audit_logs (id, timestamp, actor_name, actor_jabatan, action, target_nomor, detail) VALUES (?,?,?,?,?,?,?)',
        [id, a.timestamp, a.actorName, a.actorJabatan, a.action, a.targetNomor, a.detail],
      );
      res.status(201).json({ ...a, id });
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  // ---------- Autentikasi ----------
  app.post('/api/login', async (req, res) => {
    const { nip, pin } = req.body ?? {};
    if (typeof nip !== 'string' || typeof pin !== 'string') {
      return res.status(400).json({ error: 'NIP dan PIN wajib diisi.' });
    }
    try {
      const normalized = nip.replace(/\s+/g, '').trim();
      const [row] = await pool.query('SELECT * FROM users WHERE REPLACE(nip, " ", "") = ?', [
        normalized,
      ]);
      if (!row || row.pin_hash !== pinHash(pin)) {
        return res.status(401).json({ error: 'NIP atau PIN tidak sesuai.' });
      }
      res.json(mapUser(row));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  // ---------- Role & Agency ----------
  app.patch('/api/roles/:id', async (req, res) => {
    const { permissions } = req.body ?? {};
    if (!permissions) return res.status(400).json({ error: 'permissions wajib diisi.' });
    try {
      await pool.query('UPDATE roles SET permissions = ? WHERE id = ?', [
        JSON.stringify(permissions),
        req.params.id,
      ]);
      const [row] = await pool.query('SELECT * FROM roles WHERE id = ?', [req.params.id]);
      res.json(mapRole(row));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  app.patch('/api/agency', async (req, res) => {
    const a = req.body;
    try {
      await pool.query(
        'UPDATE agency SET induk_instansi=?, nama_instansi=?, kode_instansi=?, alamat=?, telepon=?, email=?, website=?, kota=? WHERE id=1',
        [
          a.indukInstansi,
          a.namaInstansi,
          a.kodeInstansi,
          a.alamat,
          a.telepon,
          a.email,
          a.website,
          a.kota,
        ],
      );
      const [row] = await pool.query('SELECT * FROM agency WHERE id = 1');
      res.json(mapAgency(row));
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  // ---------- Reset ke data awal ----------
  app.post('/api/reset', async (_req, res) => {
    try {
      await pool.query('DELETE FROM surat');
      await pool.query('DELETE FROM audit_logs');
      await resetSeed();
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: messageOf(err) });
    }
  });

  // ---------- Server-side Gemini OCR (tidak berubah) ----------
  app.post('/api/scan-surat', async (req, res) => {
    try {
      const { mimeType, base64Data } = req.body ?? {};

      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({
          error:
            'Format dokumen tidak didukung. Gunakan gambar JPG, PNG, WebP, atau dokumen PDF.',
        });
      }

      if (
        typeof base64Data !== 'string' ||
        base64Data.length === 0 ||
        base64Data.length > 14_000_000
      ) {
        return res.status(400).json({
          error: 'Ukuran berkas terlalu besar atau data kosong (maksimum sekitar 10 MB).',
        });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error:
            'GEMINI_API_KEY belum tersedia di server. Silakan periksa panel Settings > Secrets.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = `Anda adalah asisten tata naskah dinas pemerintahan Indonesia.
Analisis dokumen surat asli (gambar atau PDF) yang dilampirkan dan ekstrak seluruh informasinya secara akurat dalam bahasa Indonesia baku.

Panduan pengisian:
1. nomorSurat: Nomor surat resmi yang tertera pada kepala surat (jika tidak ada, kosongkan string "").
2. tanggalSurat: Tanggal surat dalam format YYYY-MM-DD (konversi tanggal bahasa Indonesia seperti "12 Desember 2026" menjadi "2026-12-12"; jika tidak terbaca, kosongkan "").
3. pengirim: Nama instansi, lembaga, atau pejabat pengirim surat (perhatikan kop surat atau penandatangan).
4. penerima: Tujuan surat ("Kepada Yth. ...").
5. perihal: Pokok atau perihal surat.
6. kodeKlasifikasi: Pilih SATU kode yang paling sesuai dari daftar: 000 (Umum), 005 (Undangan), 090 (Perjalanan Dinas), 100 (Pemerintahan), 400 (Kesejahteraan/Layanan Publik), 555 (Komunikasi & Informatika), 800 (Kepegawaian), 900 (Keuangan).
7. sifat: Pilih SATU dari: Biasa, Penting, Segera, Rahasia.
8. lampiran: Keterangan lampiran yang tertulis pada surat (misal "1 Berkas" atau "-").
9. ringkasan: Ringkasan padat 1-2 kalimat mengenai inti surat.
10. isiSurat: Transkripsi lengkap dan rapi dari isi naskah surat asli agar terdokumentasi secara digital.
11. penandatanganAsli: Nama dan jabatan penandatangan yang tertera di bagian bawah surat asli (jika terlihat, misal "Drs. Budi, M.Si. - Kepala BKD"; jika tidak terlihat kosongkan "").`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType, data: base64Data } },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nomorSurat: { type: Type.STRING },
              tanggalSurat: { type: Type.STRING },
              pengirim: { type: Type.STRING },
              penerima: { type: Type.STRING },
              perihal: { type: Type.STRING },
              kodeKlasifikasi: { type: Type.STRING },
              sifat: { type: Type.STRING },
              lampiran: { type: Type.STRING },
              ringkasan: { type: Type.STRING },
              isiSurat: { type: Type.STRING },
              penandatanganAsli: { type: Type.STRING },
            },
            required: [
              'nomorSurat',
              'tanggalSurat',
              'pengirim',
              'penerima',
              'perihal',
              'kodeKlasifikasi',
              'sifat',
              'lampiran',
              'ringkasan',
              'isiSurat',
              'penandatanganAsli',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, string>;

      const safeKlas = VALID_KLASIFIKASI.has(parsed.kodeKlasifikasi)
        ? parsed.kodeKlasifikasi
        : '000';
      const safeSifat = VALID_SIFAT.has(parsed.sifat) ? parsed.sifat : 'Biasa';
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.tanggalSurat ?? '')
        ? parsed.tanggalSurat
        : '';

      return res.json({
        nomorSurat: (parsed.nomorSurat ?? '').trim(),
        tanggalSurat: safeDate,
        pengirim: (parsed.pengirim ?? '').trim(),
        penerima: (parsed.penerima ?? '').trim(),
        perihal: (parsed.perihal ?? '').trim(),
        kodeKlasifikasi: safeKlas,
        sifat: safeSifat,
        lampiran: (parsed.lampiran ?? '-').trim() || '-',
        ringkasan: (parsed.ringkasan ?? '').trim(),
        isiSurat: (parsed.isiSurat ?? '').trim(),
        penandatanganAsli: (parsed.penandatanganAsli ?? '').trim(),
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memindai dokumen dengan AI.';
      console.error('Error /api/scan-surat:', err);
      return res.status(500).json({ error: message });
    }
  });

  // ---------- Static / SPA ----------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', async () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
    await ensureSeed();
  });
}

async function ensureSeed() {
  try {
    const [{ n }] = await pool.query('SELECT COUNT(*) AS n FROM surat');
    if (Number(n) === 0) {
      await resetSeed();
      console.log('Database kosong — data awal (seed) dimuat.');
    }
  } catch (err) {
    console.error('Gagal memeriksa seed:', err);
  }
}

async function resetSeed() {
  const sqlPath = path.join(__dirname, 'db', 'seed.sql');
  const host = process.env.DB_HOST || '127.0.0.1';
  const user = process.env.DB_USER || 'esurat';
  const pass = process.env.DB_PASSWORD || 'esurat-pass';
  const name = process.env.DB_NAME || 'esurat_dinas';
  try {
    // INSERT (...) VALUES (...) dalam seed.sql tidak bisa di-escape dengan aman lewat
    // driver mariadb (multi-statement + length besar), jadi jalankan lewat CLI mariadb.
    execFileSync('mariadb', [`-h${host}`, `-u${user}`, `-p${pass}`, name], {
      input: readFileSync(sqlPath, 'utf8'),
      stdio: ['pipe', 'inherit', 'inherit'],
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.warn(`Gagal menjalankan seed via CLI mariadb: ${detail}`);
    console.warn('Jalankan manual: mariadb -h <host> -u esurat -p < db/seed.sql');
  }
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : 'Terjadi kesalahan server.';
}

startServer();