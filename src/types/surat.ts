export type JenisSurat = 'masuk' | 'keluar';

export type SifatSurat = 'Biasa' | 'Penting' | 'Segera' | 'Rahasia';

export type StatusSurat =
  | 'Draft'
  | 'Menunggu TTD'
  | 'Ditandatangani'
  | 'Terkirim'
  | 'Diterima'
  | 'Didisposisi'
  | 'Diarsipkan';

export type JabatanId =
  | 'kepala_dinas'
  | 'sekretaris'
  | 'kasubbag_umum'
  | 'staf_tu';

export interface RolePermissions {
  canCreate: boolean;
  canEditAll: boolean;
  canDelete: boolean;
  canSignDigital: boolean;
  canDisposition: boolean;
  canViewSecret: boolean;
  canExport: boolean;
  canManageRoles: boolean;
  canOverrideNumber: boolean;
}

export interface RoleDefinition {
  id: JabatanId;
  label: string;
  eselon: string;
  description: string;
  permissions: RolePermissions;
}

export interface UserAccount {
  id: string;
  name: string;
  nip: string;
  jabatanId: JabatanId;
  jabatanLabel: string;
  unit: string;
  pangkat: string;
  pin: string;
}

export interface DigitalSignature {
  signerId: string;
  signerName: string;
  signerNIP: string;
  signerJabatan: string;
  signedAt: string;
  hashSha256: string;
  signatureDataUrl: string;
  qrDataUrl: string;
  algorithm: 'SHA-256 + ECDSA-Sim';
}

export interface DisposisiInfo {
  tujuanBidang: string;
  instruksi: string;
  batasWaktu: string;
  dicatatOleh: string;
  tanggalDisposisi: string;
  statusTindakLanjut: 'Belum Diproses' | 'Sedang Diproses' | 'Selesai';
}

export interface OriginalScanInfo {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileHashSha256: string;
  scannedAt: string;
  scannedByName: string;
  scannedByJabatan: string;
  qrVerifyDataUrl: string;
  previewDataUrl?: string;
  extractedByAi: boolean;
  detectedOriginalSigner?: string;
}

export interface SuratRecord {
  id: string;
  jenis: JenisSurat;
  nomorAgenda: string;
  nomorSurat: string;
  kodeKlasifikasi: string;
  namaKlasifikasi: string;
  tanggalSurat: string; // YYYY-MM-DD
  tanggalCatat: string; // YYYY-MM-DD
  pengirim: string;
  penerima: string;
  perihal: string;
  ringkasan: string;
  isiSurat: string;
  sifat: SifatSurat;
  status: StatusSurat;
  lampiran: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  digitalSignature?: DigitalSignature;
  disposisi?: DisposisiInfo;
  originalScan?: OriginalScanInfo;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorJabatan: string;
  action:
    | 'CREATE_SURAT'
    | 'UPDATE_SURAT'
    | 'DELETE_SURAT'
    | 'SIGN_DIGITAL'
    | 'DISPOSISI'
    | 'EXPORT_PDF'
    | 'EXPORT_EXCEL'
    | 'SWITCH_JABATAN'
    | 'UPDATE_RBAC'
    | 'ACCESS_DENIED'
    | 'LOGIN'
    | 'LOGOUT';
  targetNomor: string;
  detail: string;
}

export interface KlasifikasiArsip {
  kode: string;
  label: string;
  deskripsi: string;
}

export interface AgencySettings {
  indukInstansi: string;
  namaInstansi: string;
  kodeInstansi: string;
  alamat: string;
  telepon: string;
  email: string;
  website: string;
  kota: string;
}

export type ActiveTab =
  | 'ringkasan'
  | 'surat_masuk'
  | 'surat_keluar'
  | 'tanda_tangan'
  | 'laporan'
  | 'hak_akses';
