import type { InvoiceDocumentModel } from "./types";
import { formatRupiah } from "./logic";

function sanitizePdfText(value: string): string {
  return (value || "")
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, "|")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "")
    .trim();
}

async function loadLogoAsDataUrl(): Promise<string | null> {
  try {
    const res = await fetch("/logo.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateInvoicePdfBlob(
  model: InvoiceDocumentModel
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentW = pageWidth - marginX * 2;

  // Strict formal corporate monochrome palette (black, graphite, neutral grays)
  const INK: [number, number, number] = [17, 17, 17];
  const DARK_GRAY: [number, number, number] = [51, 51, 51];
  const MUTED: [number, number, number] = [102, 102, 102];
  const LINE: [number, number, number] = [212, 212, 212];
  const TINT: [number, number, number] = [245, 245, 245];
  const TABLE_HEAD: [number, number, number] = [38, 38, 38];

  let y = 16;

  // === 1. KOP PERUSAHAAN (KIRI) & JUDUL + METADATA INVOICE (KANAN) ===
  const logoDataUrl = await loadLogoAsDataUrl();
  let companyX = marginX;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "PNG", marginX, y, 15, 15);
      companyX = marginX + 19;
    } catch {
      companyX = marginX;
    }
  }

  const companyMaxW = 92;
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  const companyNameLines = doc.splitTextToSize(
    sanitizePdfText(model.settings.companyName).toUpperCase(),
    companyMaxW
  );
  doc.text(companyNameLines, companyX, y + 4.8);

  let leftHeaderY = y + 4.8 + companyNameLines.length * 4.8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  if (model.settings.companyTagline) {
    const tagLines = doc.splitTextToSize(
      sanitizePdfText(model.settings.companyTagline),
      companyMaxW
    );
    doc.text(tagLines, companyX, leftHeaderY);
    leftHeaderY += tagLines.length * 3.8 + 0.8;
  }

  const contactBlock = [
    sanitizePdfText(model.settings.companyAddress),
    `Telp/WA: ${sanitizePdfText(model.settings.companyPhone)}  |  Email: ${sanitizePdfText(model.settings.companyEmail)}`,
    model.settings.companyNpwp
      ? `NPWP: ${sanitizePdfText(model.settings.companyNpwp)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  const companyMetaLines = doc.splitTextToSize(contactBlock, companyMaxW);
  doc.setFontSize(7.8);
  doc.text(companyMetaLines, companyX, leftHeaderY);
  leftHeaderY += companyMetaLines.length * 3.8;

  // Top-right: Formal INVOICE title + structured key-value metadata
  const rightColEdge = pageWidth - marginX;
  const metaLabelX = pageWidth - marginX - 60;

  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("INVOICE", rightColEdge, y + 6, { align: "right" });

  const statusText =
    model.statusBayar === "Lunas"
      ? "LUNAS"
      : model.statusBayar === "DP"
        ? "DP / SEBAGIAN"
        : model.statusBayar === "Batal"
          ? "DIBATALKAN"
          : "BELUM LUNAS";

  const metaRows: Array<[string, string]> = [
    ["No. Invoice", sanitizePdfText(model.nomorInvoice)],
    ["Kode Nota", sanitizePdfText(model.kodeNota)],
    ["Tanggal", sanitizePdfText(model.tanggalTerbit)],
    ["Jam Terbit", sanitizePdfText(model.jamTerbit)],
    ["Jatuh Tempo", sanitizePdfText(model.jatuhTempo)],
    ["Status", statusText],
  ];

  let rightHeaderY = y + 11.5;
  for (const [label, value] of metaRows) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(...MUTED);
    doc.text(label, metaLabelX, rightHeaderY);

    doc.setFont("helvetica", label === "No. Invoice" || label === "Status" ? "bold" : "normal");
    doc.setTextColor(...INK);
    doc.text(value, rightColEdge, rightHeaderY, { align: "right" });
    rightHeaderY += 4.2;
  }

  // Classic Indonesian formal letterhead double rule (thick + hairline)
  y = Math.max(leftHeaderY, rightHeaderY) + 4;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, rightColEdge, y);
  doc.setLineWidth(0.2);
  doc.line(marginX, y + 1.1, rightColEdge, y + 1.1);

  y += 9;

  // === 2. DITAGIHKAN KEPADA (KIRI) & DETAIL LAYANAN (KANAN) ===
  const colGap = 10;
  const colW = (contentW - colGap) / 2;
  const rightX = marginX + colW + colGap;

  // Left: Bill To
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text("DITAGIHKAN KEPADA", marginX, y);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + 1.8, marginX + colW, y + 1.8);

  let leftY = y + 6.2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  const primaryRecipient = sanitizePdfText(
    model.pelangganInstansi || model.pelangganNama
  );
  const recipientLines = doc.splitTextToSize(primaryRecipient, colW);
  doc.text(recipientLines, marginX, leftY);
  leftY += recipientLines.length * 4.5 + 0.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.setTextColor(...DARK_GRAY);
  if (
    model.pelangganInstansi &&
    model.pelangganNama !== model.pelangganInstansi
  ) {
    doc.text(
      `Up. / Penyewa : ${sanitizePdfText(model.pelangganNama)}`,
      marginX,
      leftY
    );
    leftY += 4.2;
  }
  if (model.pelangganPic) {
    doc.text(`PIC           : ${sanitizePdfText(model.pelangganPic)}`, marginX, leftY);
    leftY += 4.2;
  }
  if (model.pelangganAlamat) {
    const addrLines = doc.splitTextToSize(
      sanitizePdfText(model.pelangganAlamat),
      colW
    );
    doc.text(addrLines, marginX, leftY);
    leftY += addrLines.length * 4 + 0.4;
  }
  if (model.pelangganWa) {
    doc.text(
      `Telp / WA     : ${sanitizePdfText(model.pelangganWa)}`,
      marginX,
      leftY
    );
    leftY += 4.2;
  }

  // Right: Service & Fleet Info
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text("DETAIL LAYANAN & ARMADA", rightX, y);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(rightX, y + 1.8, rightColEdge, y + 1.8);

  let rightY = y + 6.2;
  const tripRows: Array<[string, string]> = [
    [
      "Unit Armada",
      sanitizePdfText(
        `${model.armadaNama}${model.armadaPlat ? ` (${model.armadaPlat})` : ""}`
      ),
    ],
    ["Paket", sanitizePdfText(model.paketLabel)],
    [
      model.kind === "kontrak" ? "Mulai" : "Berangkat",
      sanitizePdfText(model.jadwalMulai),
    ],
    [
      model.kind === "kontrak" ? "Berakhir" : "Pulang",
      sanitizePdfText(model.jadwalSelesai),
    ],
    ["Durasi", sanitizePdfText(model.durasiLabel)],
  ];
  if (model.tujuan) {
    tripRows.push(["Tujuan", sanitizePdfText(model.tujuan)]);
  }

  for (const [k, v] of tripRows) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...MUTED);
    doc.text(k, rightX, rightY);
    doc.setFont("helvetica", k === "Unit Armada" ? "bold" : "normal");
    doc.setTextColor(...INK);
    const valLines = doc.splitTextToSize(v, colW - 24);
    doc.text(valLines, rightX + 24, rightY);
    rightY += Math.max(4.3, valLines.length * 4);
  }

  y = Math.max(leftY, rightY) + 8;

  // === 3. TABEL RINCIAN BIAYA (FORMAL, SUDUT TEGAS, MONOKROM) ===
  const tableHeaders = [
    { label: "NO", x: marginX + 3, align: "left" as const },
    { label: "DESKRIPSI LAYANAN", x: marginX + 13, align: "left" as const },
    { label: "QTY / DURASI", x: marginX + 109, align: "center" as const },
    { label: "HARGA SATUAN", x: marginX + 143, align: "right" as const },
    { label: "JUMLAH", x: rightColEdge - 3, align: "right" as const },
  ];

  doc.setFillColor(...TABLE_HEAD);
  doc.rect(marginX, y, contentW, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  for (const h of tableHeaders) {
    doc.text(h.label, h.x, y + 5.2, { align: h.align });
  }
  y += 8;

  model.items.forEach((item) => {
    const descLines = doc.splitTextToSize(sanitizePdfText(item.deskripsi), 82);
    const subLines = item.subDeskripsi
      ? doc.splitTextToSize(sanitizePdfText(item.subDeskripsi), 82)
      : [];
    const rowHeight = Math.max(
      11,
      4.5 + descLines.length * 4.2 + subLines.length * 3.7 + 2.5
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(...MUTED);
    doc.text(String(item.no), marginX + 3, y + 5.6);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(descLines, marginX + 13, y + 5.6);

    if (subLines.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.7);
      doc.setTextColor(...MUTED);
      doc.text(subLines, marginX + 13, y + 5.6 + descLines.length * 4.2);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(...DARK_GRAY);
    doc.text(sanitizePdfText(item.qtyLabel), marginX + 109, y + 5.6, {
      align: "center",
    });
    doc.text(formatRupiah(item.hargaSatuan), marginX + 143, y + 5.6, {
      align: "right",
    });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(formatRupiah(item.jumlah), rightColEdge - 3, y + 5.6, {
      align: "right",
    });

    y += rowHeight;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(marginX, y, rightColEdge, y);
  });

  y += 7;

  // === 4. TERBILANG (KIRI) & RINGKASAN TOTAL (KANAN) ===
  const summaryW = 74;
  const summaryX = rightColEdge - summaryW;
  const leftNoteW = contentW - summaryW - 12;

  // Formal monochrome Terbilang block with left hairline rule
  const terbilangLines = doc.splitTextToSize(
    sanitizePdfText(model.terbilang),
    leftNoteW - 6
  );
  const terbilangH = Math.max(13, 8 + terbilangLines.length * 4.1);
  doc.setFillColor(...TINT);
  doc.rect(marginX, y, leftNoteW, terbilangH, "F");
  doc.setFillColor(...INK);
  doc.rect(marginX, y, 0.9, terbilangH, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text("TERBILANG", marginX + 4, y + 4.4);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.4);
  doc.setTextColor(...INK);
  doc.text(terbilangLines, marginX + 4, y + 9);

  let leftFootY = y + terbilangH + 5;
  if (model.catatan) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text("CATATAN", marginX, leftFootY);
    leftFootY += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...DARK_GRAY);
    const noteLines = doc.splitTextToSize(
      sanitizePdfText(model.catatan),
      leftNoteW
    );
    doc.text(noteLines, marginX, leftFootY);
    leftFootY += noteLines.length * 3.9 + 3;
  }

  // Right accounting totals
  let sumY = y + 3;
  const drawSummaryRow = (
    label: string,
    val: string,
    opts?: { bold?: boolean; size?: number; labelMuted?: boolean }
  ) => {
    doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    doc.setFontSize(opts?.size ?? 8.5);
    doc.setTextColor(...(opts?.labelMuted === false ? INK : MUTED));
    doc.text(label, summaryX, sumY);
    doc.setTextColor(...INK);
    doc.text(val, rightColEdge, sumY, { align: "right" });
    sumY += 5.2;
  };

  drawSummaryRow("Subtotal", formatRupiah(model.subtotal));
  if (model.diskonNominal > 0) {
    drawSummaryRow("Potongan / Diskon", `- ${formatRupiah(model.diskonNominal)}`);
  }

  doc.setDrawColor(...INK);
  doc.setLineWidth(0.45);
  doc.line(summaryX, sumY - 2, rightColEdge, sumY - 2);
  sumY += 2.6;

  drawSummaryRow("TOTAL TAGIHAN", formatRupiah(model.totalTagihan), {
    bold: true,
    size: 10,
    labelMuted: false,
  });

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.line(summaryX, sumY - 1.6, rightColEdge, sumY - 1.6);
  sumY += 2.6;

  const paidLabel = model.metodeBayar
    ? `Sudah Dibayar (${sanitizePdfText(model.metodeBayar)})`
    : "Sudah Dibayar";
  drawSummaryRow(paidLabel, formatRupiah(model.sudahDibayar));

  if (model.statusBayar === "Lunas") {
    doc.setFillColor(...TINT);
    doc.rect(summaryX, sumY - 3.3, summaryW, 7.6, "F");
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.35);
    doc.line(summaryX, sumY - 3.3, rightColEdge, sumY - 3.3);
    doc.line(summaryX, sumY + 4.3, rightColEdge, sumY + 4.3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text("STATUS PEMBAYARAN", summaryX + 2.5, sumY + 1.5);
    doc.text("LUNAS", rightColEdge - 2.5, sumY + 1.5, { align: "right" });
    sumY += 9;
  } else if (model.statusBayar === "Batal") {
    drawSummaryRow("Status", "DIBATALKAN", { bold: true, labelMuted: false });
  } else {
    doc.setFillColor(...TINT);
    doc.rect(summaryX, sumY - 3.3, summaryW, 7.6, "F");
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.35);
    doc.line(summaryX, sumY - 3.3, rightColEdge, sumY - 3.3);
    doc.line(summaryX, sumY + 4.3, rightColEdge, sumY + 4.3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text("SISA TAGIHAN", summaryX + 2.5, sumY + 1.5);
    doc.text(formatRupiah(model.sisaTagihan), rightColEdge - 2.5, sumY + 1.5, {
      align: "right",
    });
    sumY += 9;
  }

  y = Math.max(leftFootY, sumY) + 10;

  // === 5. INFORMASI PEMBAYARAN & TANDA TANGAN ===
  const requiredFooterSpace = 66;
  let footerStartY = Math.max(y, 206);
  if (y > pageHeight - requiredFooterSpace) {
    doc.addPage();
    footerStartY = 20;
  }
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(marginX, footerStartY, rightColEdge, footerStartY);

  const footY = footerStartY + 6.5;

  // Bottom Left: Bank Transfer Info & Terms
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text("INFORMASI PEMBAYARAN", marginX, footY);

  let bankY = footY + 5;
  doc.setFontSize(8.4);
  if (model.settings.bankName || model.settings.bankAccountNumber) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    const bankLine = doc.splitTextToSize(
      `${sanitizePdfText(model.settings.bankName) || "Transfer Bank"}  |  No. Rek: ${sanitizePdfText(model.settings.bankAccountNumber) || "-"}`,
      102
    );
    doc.text(bankLine, marginX, bankY);
    bankY += bankLine.length * 4.2;
    if (model.settings.bankAccountHolder) {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...DARK_GRAY);
      doc.text(
        `Atas Nama: ${sanitizePdfText(model.settings.bankAccountHolder)}`,
        marginX,
        bankY
      );
      bankY += 4.6;
    }
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      "Rekening pembayaran belum diatur (atur di menu Pengaturan Invoice).",
      marginX,
      bankY
    );
    bankY += 4.6;
  }

  if (model.settings.paymentTerms) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.7);
    doc.setTextColor(...MUTED);
    const termLines = doc.splitTextToSize(
      sanitizePdfText(model.settings.paymentTerms),
      102
    );
    doc.text(termLines, marginX, bankY);
    bankY += termLines.length * 3.7 + 2;
  }
  if (model.settings.invoiceNotes) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.7);
    doc.setTextColor(...MUTED);
    const closingLines = doc.splitTextToSize(
      sanitizePdfText(model.settings.invoiceNotes),
      102
    );
    doc.text(closingLines, marginX, bankY);
  }

  // Bottom Right: Formal Signature Block
  const sigCenterX = rightColEdge - 28;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...DARK_GRAY);
  doc.text(`Madiun, ${sanitizePdfText(model.tanggalTerbit)}`, sigCenterX, footY, {
    align: "center",
  });
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK);
  doc.text("Hormat Kami,", sigCenterX, footY + 4.5, { align: "center" });

  // Formal monochrome stamp when paid (clean office stamp, no bright colors or tilt)
  if (model.statusBayar === "Lunas") {
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.45);
    doc.rect(sigCenterX - 15, footY + 9.5, 30, 8.5, "S");
    doc.setLineWidth(0.15);
    doc.rect(sigCenterX - 14.2, footY + 10.3, 28.4, 6.9, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.setTextColor(...INK);
    doc.text("LUNAS", sigCenterX, footY + 15.1, { align: "center" });
  }

  doc.setDrawColor(...DARK_GRAY);
  doc.setLineWidth(0.3);
  doc.line(sigCenterX - 24, footY + 25, sigCenterX + 24, footY + 25);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.8);
  doc.setTextColor(...INK);
  doc.text(sanitizePdfText(model.settings.signerName), sigCenterX, footY + 29.6, {
    align: "center",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text(sanitizePdfText(model.settings.signerTitle), sigCenterX, footY + 33.6, {
    align: "center",
  });

  // Formal document footer line
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.2);
  doc.line(marginX, pageHeight - 13, rightColEdge, pageHeight - 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(130, 130, 130);
  const microBar = doc.splitTextToSize(
    `Dokumen tagihan resmi diterbitkan oleh ${sanitizePdfText(model.settings.companyName)} | No. ${sanitizePdfText(model.nomorInvoice)} | Terbit ${sanitizePdfText(model.tanggalTerbit)} ${sanitizePdfText(model.jamTerbit)}`,
    contentW
  );
  doc.text(microBar, pageWidth / 2, pageHeight - 8.5, { align: "center" });

  return doc.output("blob");
}

export async function downloadInvoicePdf(
  model: InvoiceDocumentModel
): Promise<void> {
  const blob = await generateInvoicePdfBlob(model);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = model.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function shareInvoicePdf(
  model: InvoiceDocumentModel
): Promise<"shared" | "cancelled" | "downloaded"> {
  const blob = await generateInvoicePdfBlob(model);
  const file = new File([blob], model.filename, { type: "application/pdf" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === "function"
  ) {
    try {
      await navigator.share({
        title: `Invoice ${model.kodeNota} - ${model.settings.companyName}`,
        text: `Invoice resmi ${model.kodeNota} untuk ${model.pelangganInstansi || model.pelangganNama} (${model.settings.companyName}).`,
        files: [file],
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = model.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "downloaded";
}
