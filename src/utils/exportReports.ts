import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { AgencySettings, SuratRecord, UserAccount } from '../types/surat';
import { BULAN_INDONESIA, formatTanggalIndonesia, formatTimestampIndonesia } from './numbering';

interface MonthlyExportParams {
  records: SuratRecord[];
  month: number; // 1..12
  year: number;
  agency: AgencySettings;
  currentUser: UserAccount;
  canViewSecret: boolean;
}

function filterAndSanitizeForUser(
  records: SuratRecord[],
  month: number,
  year: number,
  canViewSecret: boolean,
): { visible: SuratRecord[]; redactedCount: number } {
  const periodRecords = records.filter((r) => {
    const [y, m] = r.tanggalSurat.split('-').map((n) => parseInt(n, 10));
    return y === year && m === month;
  });

  if (canViewSecret) {
    return { visible: periodRecords, redactedCount: 0 };
  }

  const visible = periodRecords.filter((r) => r.sifat !== 'Rahasia');
  return {
    visible,
    redactedCount: periodRecords.length - visible.length,
  };
}

export function exportMonthlyExcel({
  records,
  month,
  year,
  agency,
  currentUser,
  canViewSecret,
}: MonthlyExportParams): { fileName: string; exportedCount: number; redactedCount: number } {
  const { visible, redactedCount } = filterAndSanitizeForUser(records, month, year, canViewSecret);
  const monthLabel = BULAN_INDONESIA[month - 1] ?? String(month);
  const masuk = visible.filter((r) => r.jenis === 'masuk');
  const keluar = visible.filter((r) => r.jenis === 'keluar');
  const signedCount = visible.filter((r) => Boolean(r.digitalSignature)).length;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan
  const summaryRows = [
    [agency.indukInstansi],
    [agency.namaInstansi],
    [`LAPORAN BULANAN PERSURATAN DINAS — PERIODE ${monthLabel.toUpperCase()} ${year}`],
    [],
    ['Keterangan', 'Nilai'],
    ['Periode Laporan', `${monthLabel} ${year}`],
    ['Dicetak Oleh', `${currentUser.name} (${currentUser.jabatanLabel})`],
    ['Total Surat Masuk', masuk.length],
    ['Total Surat Keluar', keluar.length],
    ['Total Surat Terdaftar (Sesuai Hak Akses)', visible.length],
    ['Surat Keluar Bertanda Tangan Digital', signedCount],
    ['Surat Rahasia Disembunyikan (Hak Akses)', redactedCount],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 44 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet 2: Surat Masuk
  const masukRows = masuk.map((r, idx) => ({
    No: idx + 1,
    'Nomor Agenda': r.nomorAgenda,
    'Nomor Surat': r.nomorSurat,
    'Tanggal Surat': formatTanggalIndonesia(r.tanggalSurat),
    Klasifikasi: `${r.kodeKlasifikasi} - ${r.namaKlasifikasi}`,
    Pengirim: r.pengirim,
    Perihal: r.perihal,
    Sifat: r.sifat,
    Status: r.status,
    Disposisi: r.disposisi ? `${r.disposisi.tujuanBidang} (${r.disposisi.statusTindakLanjut})` : '-',
  }));
  const wsMasuk = XLSX.utils.json_to_sheet(
    masukRows.length > 0
      ? masukRows
      : [{ Keterangan: `Tidak ada data surat masuk pada ${monthLabel} ${year}` }],
  );
  wsMasuk['!cols'] = [
    { wch: 5 },
    { wch: 18 },
    { wch: 26 },
    { wch: 18 },
    { wch: 24 },
    { wch: 30 },
    { wch: 42 },
    { wch: 12 },
    { wch: 14 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMasuk, 'Surat Masuk');

  // Sheet 3: Surat Keluar
  const keluarRows = keluar.map((r, idx) => ({
    No: idx + 1,
    'Nomor Agenda': r.nomorAgenda,
    'Nomor Surat': r.nomorSurat,
    'Tanggal Surat': formatTanggalIndonesia(r.tanggalSurat),
    Klasifikasi: `${r.kodeKlasifikasi} - ${r.namaKlasifikasi}`,
    Penerima: r.penerima,
    Perihal: r.perihal,
    Sifat: r.sifat,
    Status: r.status,
    'Tanda Tangan Digital': r.digitalSignature
      ? `Terverifikasi (${r.digitalSignature.signerName})`
      : 'Belum Ditandatangani',
    'Hash SHA-256': r.digitalSignature ? r.digitalSignature.hashSha256.slice(0, 24) + '...' : '-',
  }));
  const wsKeluar = XLSX.utils.json_to_sheet(
    keluarRows.length > 0
      ? keluarRows
      : [{ Keterangan: `Tidak ada data surat keluar pada ${monthLabel} ${year}` }],
  );
  wsKeluar['!cols'] = [
    { wch: 5 },
    { wch: 18 },
    { wch: 28 },
    { wch: 18 },
    { wch: 24 },
    { wch: 30 },
    { wch: 42 },
    { wch: 12 },
    { wch: 16 },
    { wch: 30 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsKeluar, 'Surat Keluar');

  const safeMonth = String(month).padStart(2, '0');
  const fileName = `Laporan_Surat_Dinas_${year}_${safeMonth}.xlsx`;
  XLSX.writeFile(wb, fileName);

  return { fileName, exportedCount: visible.length, redactedCount };
}

export function exportMonthlyPdf({
  records,
  month,
  year,
  agency,
  currentUser,
  canViewSecret,
}: MonthlyExportParams): { fileName: string; exportedCount: number; redactedCount: number } {
  const { visible, redactedCount } = filterAndSanitizeForUser(records, month, year, canViewSecret);
  const monthLabel = BULAN_INDONESIA[month - 1] ?? String(month);
  const masuk = visible.filter((r) => r.jenis === 'masuk');
  const keluar = visible.filter((r) => r.jenis === 'keluar');
  const signedCount = keluar.filter((r) => Boolean(r.digitalSignature)).length;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Official Kop Surat Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(agency.indukInstansi, pageWidth / 2, 16, { align: 'center' });
  doc.setFontSize(14);
  doc.text(agency.namaInstansi, pageWidth / 2, 22, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(agency.alamat, pageWidth / 2, 27, { align: 'center' });
  doc.text(`Telp. ${agency.telepon} | Pos-el: ${agency.email}`, pageWidth / 2, 31.5, {
    align: 'center',
  });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(14, 35, pageWidth - 14, 35);
  doc.setLineWidth(0.25);
  doc.line(14, 36.3, pageWidth - 14, 36.3);

  // Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(`LAPORAN BULANAN AGENDA SURAT MASUK & KELUAR`, pageWidth / 2, 44, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Periode: ${monthLabel} ${year}`, pageWidth / 2, 49, { align: 'center' });

  // Executive Summary Box
  autoTable(doc, {
    startY: 54,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    head: [['Surat Masuk', 'Surat Keluar', 'Total Arsip Terakses', 'TTD Digital Sah', 'Arsip Terproteksi']],
    body: [
      [
        `${masuk.length} dokumen`,
        `${keluar.length} dokumen`,
        `${visible.length} dokumen`,
        `${signedCount} surat`,
        `${redactedCount} rahasia`,
      ],
    ],
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // Section A: Surat Masuk
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('A. Rekapitulasi Surat Masuk', 14, afterSummaryY + 8);

  autoTable(doc, {
    startY: afterSummaryY + 11,
    theme: 'striped',
    styles: { fontSize: 8, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
    head: [['No', 'No. Agenda', 'No. Surat Asli', 'Tanggal', 'Pengirim', 'Perihal', 'Sifat', 'Status']],
    body:
      masuk.length > 0
        ? masuk.map((r, i) => [
            i + 1,
            r.nomorAgenda,
            r.nomorSurat,
            formatTanggalIndonesia(r.tanggalSurat),
            r.pengirim,
            r.perihal,
            r.sifat,
            r.status,
          ])
        : [['-', '-', '-', '-', 'Tidak ada data surat masuk pada periode ini', '-', '-', '-']],
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 24 },
      2: { cellWidth: 28 },
      3: { cellWidth: 22 },
      4: { cellWidth: 28 },
      5: { cellWidth: 38 },
      6: { cellWidth: 16 },
      7: { cellWidth: 18 },
    },
  });

  const afterMasukY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // Section B: Surat Keluar
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('B. Rekapitulasi Surat Keluar', 14, afterMasukY + 9);

  autoTable(doc, {
    startY: afterMasukY + 12,
    theme: 'striped',
    styles: { fontSize: 8, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
    head: [['No', 'No. Surat Dinas', 'Tanggal', 'Penerima', 'Perihal', 'Sifat', 'Status TTD']],
    body:
      keluar.length > 0
        ? keluar.map((r, i) => [
            i + 1,
            r.nomorSurat,
            formatTanggalIndonesia(r.tanggalSurat),
            r.penerima,
            r.perihal,
            r.sifat,
            r.digitalSignature ? `Sah (${r.digitalSignature.signerName.split(',')[0]})` : r.status,
          ])
        : [['-', '-', '-', 'Tidak ada data surat keluar pada periode ini', '-', '-', '-']],
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 34 },
      2: { cellWidth: 22 },
      3: { cellWidth: 32 },
      4: { cellWidth: 42 },
      5: { cellWidth: 16 },
      6: { cellWidth: 28 },
    },
  });

  const afterKeluarY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const pageHeight = doc.internal.pageSize.getHeight();

  let signBlockY = afterKeluarY + 12;
  if (signBlockY + 34 > pageHeight - 12) {
    doc.addPage();
    signBlockY = 24;
  }

  if (redactedCount > 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Catatan Keamanan: ${redactedCount} arsip berklasifikasi Rahasia tidak ditampilkan sesuai hak akses jabatan (${currentUser.jabatanLabel}).`,
      14,
      signBlockY,
    );
    signBlockY += 7;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const rightX = pageWidth - 65;
  doc.text(`${agency.kota}, ${formatTanggalIndonesia(new Date().toISOString().slice(0, 10))}`, rightX, signBlockY);
  doc.text('Dicetak dan diverifikasi oleh,', rightX, signBlockY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(currentUser.jabatanLabel, rightX, signBlockY + 10);
  doc.text(currentUser.name, rightX, signBlockY + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`NIP. ${currentUser.nip}`, rightX, signBlockY + 31);

  const safeMonth = String(month).padStart(2, '0');
  const fileName = `Laporan_Bulanan_${year}_${safeMonth}.pdf`;
  doc.save(fileName);

  return { fileName, exportedCount: visible.length, redactedCount };
}

export function exportSingleLetterPdf(surat: SuratRecord, agency: AgencySettings): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Official Kop Surat
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(agency.indukInstansi, pageWidth / 2, 16, { align: 'center' });
  doc.setFontSize(14);
  doc.text(agency.namaInstansi, pageWidth / 2, 22, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(agency.alamat, pageWidth / 2, 27, { align: 'center' });
  doc.text(`Telp. ${agency.telepon} | Pos-el: ${agency.email}`, pageWidth / 2, 31.5, {
    align: 'center',
  });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(16, 35, pageWidth - 16, 35);
  doc.setLineWidth(0.25);
  doc.line(16, 36.3, pageWidth - 16, 36.3);

  if (surat.jenis === 'masuk') {
    // Lembar Disposisi & Ringkasan Arsip Surat Masuk
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('LEMBAR DISPOSISI & KARTU KENDALI SURAT MASUK', pageWidth / 2, 45, {
      align: 'center',
    });

    autoTable(doc, {
      startY: 51,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3, textColor: [15, 23, 42] },
      columnStyles: { 0: { cellWidth: 46, fontStyle: 'bold', fillColor: [241, 245, 249] } },
      body: [
        ['Nomor Agenda', surat.nomorAgenda],
        ['Nomor Surat Asli', surat.nomorSurat],
        ['Tanggal Surat / Catat', `${formatTanggalIndonesia(surat.tanggalSurat)} / ${formatTanggalIndonesia(surat.tanggalCatat)}`],
        ['Asal Surat (Pengirim)', surat.pengirim],
        ['Tujuan', surat.penerima],
        ['Kode Klasifikasi', `${surat.kodeKlasifikasi} — ${surat.namaKlasifikasi}`],
        ['Sifat & Status', `${surat.sifat} / ${surat.status}`],
        ['Perihal', surat.perihal],
        ['Ringkasan Isi', surat.ringkasan || surat.isiSurat],
        ['Lampiran', surat.lampiran || '-'],
      ],
    });

    const afterMetaY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Catatan Disposisi Pimpinan', 16, afterMetaY + 10);

    autoTable(doc, {
      startY: afterMetaY + 13,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3, textColor: [15, 23, 42] },
      columnStyles: { 0: { cellWidth: 46, fontStyle: 'bold', fillColor: [241, 245, 249] } },
      body: surat.disposisi
        ? [
            ['Diteruskan Kepada', surat.disposisi.tujuanBidang],
            ['Instruksi Pimpinan', surat.disposisi.instruksi],
            ['Batas Waktu Tindak Lanjut', formatTanggalIndonesia(surat.disposisi.batasWaktu)],
            ['Status Tindak Lanjut', surat.disposisi.statusTindakLanjut],
            ['Pemberi Disposisi', `${surat.disposisi.dicatatOleh} (${formatTanggalIndonesia(surat.disposisi.tanggalDisposisi)})`],
          ]
        : [['Status Disposisi', 'Belum ada disposisi pimpinan tercatat.']],
    });

    const afterDispoY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

    if (surat.originalScan) {
      const scan = surat.originalScan;
      const boxY = afterDispoY + 8;
      doc.setDrawColor(203, 213, 225);
      doc.setFillColor(248, 250, 252);
      doc.rect(16, boxY, pageWidth - 32, 28, 'FD');

      if (scan.qrVerifyDataUrl) {
        try {
          doc.addImage(scan.qrVerifyDataUrl, 'PNG', 19, boxY + 2, 24, 24);
        } catch {
          // Ignore QR embed fallback
        }
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(22, 163, 74);
      doc.text('ARSIP DIGITAL TERVERIFIKASI DARI DOKUMEN ASLI', 47, boxY + 6.5);
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        `Berkas Asli: ${scan.fileName} · Dipindai oleh: ${scan.scannedByName}`,
        47,
        boxY + 12,
      );
      doc.text(`Waktu Digitalisasi: ${formatTimestampIndonesia(scan.scannedAt)}`, 47, boxY + 17);
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.2);
      doc.text(`SHA-256 Berkas: ${scan.fileHashSha256}`, 47, boxY + 22.5);

      if (scan.previewDataUrl) {
        doc.addPage();
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('LAMPIRAN SALINAN DIGITAL DOKUMEN ASLI', pageWidth / 2, 16, {
          align: 'center',
        });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(
          `Agenda: ${surat.nomorAgenda} · Nomor Asli: ${surat.nomorSurat}`,
          pageWidth / 2,
          21.5,
          { align: 'center' },
        );
        try {
          doc.addImage(scan.previewDataUrl, 'JPEG', 18, 28, pageWidth - 36, 225, undefined, 'FAST');
        } catch {
          // Fallback if image dimension ratio fails
        }
        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`SHA-256: ${scan.fileHashSha256}`, 18, 265);
      }
    }

    const safeNo = surat.nomorAgenda.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Lembar_Disposisi_${safeNo}.pdf`;
    doc.save(fileName);
    return fileName;
  }

  // Formal Surat Keluar Resmi + Tanda Tangan Digital & QR Verification
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `${agency.kota}, ${formatTanggalIndonesia(surat.tanggalSurat)}`,
    pageWidth - 18,
    45,
    { align: 'right' },
  );

  let y = 50;
  const metaRows: [string, string][] = [
    ['Nomor', surat.nomorSurat],
    ['Sifat', surat.sifat],
    ['Lampiran', surat.lampiran || '-'],
    ['Perihal', surat.perihal],
  ];

  for (const [k, v] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.text(k, 18, y);
    doc.text(':', 40, y);
    doc.setFont('helvetica', k === 'Perihal' ? 'bold' : 'normal');
    const lines = doc.splitTextToSize(v, 95);
    doc.text(lines, 44, y);
    y += lines.length * 5;
  }

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.text('Kepada Yth.', 18, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  const recLines = doc.splitTextToSize(surat.penerima, 110);
  doc.text(recLines, 18, y);
  y += recLines.length * 5 + 2;
  doc.setFont('helvetica', 'normal');
  doc.text('di Tempat', 18, y);

  y += 12;
  const bodyLines = doc.splitTextToSize(surat.isiSurat || surat.ringkasan, pageWidth - 36);
  doc.text(bodyLines, 18, y);
  y += bodyLines.length * 5.2 + 14;

  const signX = pageWidth - 82;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(surat.pengirim, signX, y);

  if (surat.digitalSignature) {
    const sig = surat.digitalSignature;
    if (sig.signatureDataUrl) {
      try {
        doc.addImage(sig.signatureDataUrl, 'PNG', signX, y + 3, 46, 16);
      } catch {
        // Fallback if canvas data URL fails
      }
    }
    if (sig.qrDataUrl) {
      try {
        doc.addImage(sig.qrDataUrl, 'PNG', 18, y + 2, 24, 24);
      } catch {
        // Fallback
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(sig.signerName, signX, y + 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`NIP. ${sig.signerNIP}`, signX, y + 29);

    // Verification footer
    const boxY = Math.max(y + 36, 248);
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.rect(18, boxY, pageWidth - 36, 20, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(22, 163, 74);
    doc.text('DOKUMEN DITANDATANGANI SECARA ELEKTRONIK', 22, boxY + 5.5);
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Penandatangan: ${sig.signerName} (${sig.signerJabatan}) · Waktu: ${formatTimestampIndonesia(sig.signedAt)}`,
      22,
      boxY + 10.5,
    );
    doc.setFont('courier', 'normal');
    doc.text(`SHA-256: ${sig.hashSha256}`, 22, boxY + 15.5);
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(180, 83, 9);
    doc.text('[Menunggu Tanda Tangan Digital Pejabat Berwenang]', signX, y + 14);
  }

  const scan = surat.originalScan;
  const scanPreviewUrl = scan?.previewDataUrl;
  if (scan && scanPreviewUrl) {
    doc.addPage();
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('LAMPIRAN SALINAN SCAN ARSIP SURAT KELUAR', pageWidth / 2, 16, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Nomor Surat: ${surat.nomorSurat} · Berkas Asli: ${scan.fileName}`,
      pageWidth / 2,
      21.5,
      { align: 'center' },
    );
    try {
      doc.addImage(scanPreviewUrl, 'JPEG', 18, 28, pageWidth - 36, 225, undefined, 'FAST');
    } catch {
      // Fallback
    }
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`SHA-256 Berkas: ${scan.fileHashSha256}`, 18, 265);
  }

  const safeNo = surat.nomorSurat.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `Surat_Dinas_${safeNo}.pdf`;
  doc.save(fileName);
  return fileName;
}
