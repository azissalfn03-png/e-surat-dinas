-- E-Surat Dinas — Skema Database (MariaDB 10.6+)
-- Struktur: 6 tabel, kolom JSON untuk objek bersarang (signature, disposisi, scan, permissions).

CREATE DATABASE IF NOT EXISTS esurat_dinas
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE esurat_dinas;

-- Surat masuk & keluar
CREATE TABLE IF NOT EXISTS surat (
  id               VARCHAR(20)  NOT NULL PRIMARY KEY,
  jenis            ENUM('masuk','keluar') NOT NULL,
  nomor_agenda     VARCHAR(60)  NOT NULL,
  nomor_surat      VARCHAR(100) NOT NULL,
  kode_klasifikasi VARCHAR(4)   NOT NULL,
  nama_klasifikasi VARCHAR(80)  NOT NULL,
  tanggal_surat    DATE         NOT NULL,
  tanggal_catat    DATE         NOT NULL,
  pengirim         VARCHAR(160) NOT NULL,
  penerima         VARCHAR(160) NOT NULL,
  perihal          VARCHAR(200) NOT NULL,
  ringkasan        TEXT,
  isi_surat        TEXT,
  sifat            ENUM('Biasa','Penting','Segera','Rahasia') NOT NULL DEFAULT 'Biasa',
  status           VARCHAR(30)  NOT NULL DEFAULT 'Draft',
  lampiran         VARCHAR(160) NOT NULL DEFAULT '-',
  created_by_id    VARCHAR(20)  NOT NULL,
  created_by_name  VARCHAR(100) NOT NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  digital_signature JSON,
  disposisi        JSON,
  original_scan    JSON,
  INDEX idx_jenis        (jenis),
  INDEX idx_status       (status),
  INDEX idx_tanggal_catat (tanggal_catat),
  INDEX idx_kode_klasifikasi (kode_klasifikasi)
) ENGINE=InnoDB;

-- Definisi role & matriks hak akses
CREATE TABLE IF NOT EXISTS roles (
  id          VARCHAR(30) NOT NULL PRIMARY KEY,
  label       VARCHAR(80) NOT NULL,
  eselon      VARCHAR(30) NOT NULL,
  description TEXT,
  permissions JSON
) ENGINE=InnoDB;

-- Pengaturan instansi (single row)
CREATE TABLE IF NOT EXISTS agency (
  id             TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  induk_instansi VARCHAR(120) NOT NULL,
  nama_instansi  VARCHAR(120) NOT NULL,
  kode_instansi  VARCHAR(60)  NOT NULL,
  alamat         VARCHAR(200) NOT NULL,
  telepon        VARCHAR(40)  NOT NULL,
  email          VARCHAR(120) NOT NULL,
  website        VARCHAR(120) NOT NULL,
  kota           VARCHAR(60)  NOT NULL
) ENGINE=InnoDB;

-- Akun pegawai (PIN disimpan sebagai hash AMAN demi produksi)
CREATE TABLE IF NOT EXISTS users (
  id           VARCHAR(20) NOT NULL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  nip          VARCHAR(40)  NOT NULL UNIQUE,
  jabatan_id   VARCHAR(30)  NOT NULL,
  jabatan_label VARCHAR(80) NOT NULL,
  unit         VARCHAR(120) NOT NULL,
  pangkat      VARCHAR(80)  NOT NULL,
  pin_hash     VARCHAR(120) NOT NULL,
  CONSTRAINT fk_users_role FOREIGN KEY (jabatan_id) REFERENCES roles(id)
) ENGINE=InnoDB;

-- Jejak audit
CREATE TABLE IF NOT EXISTS audit_logs (
  id           VARCHAR(40) NOT NULL PRIMARY KEY,
  timestamp    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actor_name   VARCHAR(100) NOT NULL,
  actor_jabatan VARCHAR(100) NOT NULL,
  action       VARCHAR(30)  NOT NULL,
  target_nomor VARCHAR(120) NOT NULL,
  detail       TEXT
) ENGINE=InnoDB;