const PDFDocument = require('pdfkit');

const money = (n) => (Number(n) || 0).toFixed(2);

/**
 * Stream a PDF invoice directly to an Express response.
 * @param {import('mongoose').Document} invoice - the Invoice document
 * @param {import('express').Response} res - response to pipe the PDF into
 */
const streamInvoicePdf = (invoice, res) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
        'Content-Disposition',
        `inline; filename="${invoice.invoiceNumber || 'invoice'}.pdf"`
    );

    doc.pipe(res);

    // ---- Header ----
    doc.fontSize(20).text('Clinic OS', { align: 'left' });
    doc.fontSize(10).fillColor('#666').text('Medical Center Invoice', { align: 'left' });
    doc.moveDown(0.5);

    doc.fillColor('#000').fontSize(16).text('INVOICE', { align: 'right' });
    doc.fontSize(10).fillColor('#444')
        .text(`Invoice #: ${invoice.invoiceNumber || '-'}`, { align: 'right' })
        .text(`Date: ${new Date(invoice.createdAt || Date.now()).toLocaleDateString()}`, {
            align: 'right'
        })
        .text(`Status: ${invoice.status || '-'}`, { align: 'right' });

    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#cccccc').stroke();
    doc.moveDown();

    // ---- Bill to / Provider ----
    const detailTop = doc.y;
    doc.fillColor('#000').fontSize(11).text('Bill To:', 50, detailTop);
    doc.fontSize(10).fillColor('#444')
        .text(invoice.patientName || '-', 50)
        .text(invoice.patientEmail || '', 50)
        .text(invoice.patientPhone || '', 50);

    doc.fontSize(11).fillColor('#000').text('Provider:', 320, detailTop);
    doc.fontSize(10).fillColor('#444')
        .text(invoice.doctorName || '-', 320)
        .text(invoice.dueDate ? `Due: ${new Date(invoice.dueDate).toLocaleDateString()}` : '', 320);

    doc.moveDown(2);

    // ---- Items table ----
    const tableTop = doc.y;
    const cols = { item: 50, qty: 300, price: 360, disc: 430, total: 490 };

    doc.fontSize(10).fillColor('#000');
    doc.text('Service', cols.item, tableTop);
    doc.text('Qty', cols.qty, tableTop);
    doc.text('Unit', cols.price, tableTop);
    doc.text('Disc', cols.disc, tableTop);
    doc.text('Total', cols.total, tableTop);
    doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).strokeColor('#cccccc').stroke();

    let y = tableTop + 22;
    doc.fillColor('#444');
    for (const item of invoice.items || []) {
        doc.text(item.serviceName || '-', cols.item, y, { width: 240 });
        doc.text(String(item.quantity || 0), cols.qty, y);
        doc.text(money(item.unitPrice), cols.price, y);
        doc.text(money(item.discount), cols.disc, y);
        doc.text(money(item.total), cols.total, y);
        y += 20;
        if (y > 720) {
            doc.addPage();
            y = 50;
        }
    }

    doc.moveTo(50, y).lineTo(545, y).strokeColor('#cccccc').stroke();
    y += 10;

    // ---- Totals ----
    const totalsX = 380;
    const printTotal = (label, value, bold = false) => {
        doc.fontSize(10).fillColor(bold ? '#000' : '#444');
        if (bold) doc.font('Helvetica-Bold');
        doc.text(label, totalsX, y);
        doc.text(money(value), cols.total, y);
        if (bold) doc.font('Helvetica');
        y += 18;
    };

    printTotal('Subtotal:', invoice.subtotal);
    printTotal('Discount:', invoice.discountTotal);
    printTotal(`Tax (${invoice.taxRate || 0}%):`, invoice.taxAmount);
    printTotal('Grand Total:', invoice.grandTotal, true);
    printTotal('Paid:', invoice.paidAmount);
    printTotal('Due:', invoice.dueAmount, true);

    if (invoice.notes) {
        doc.moveDown(2).fontSize(9).fillColor('#666').text(`Notes: ${invoice.notes}`, 50, y + 20, {
            width: 495
        });
    }

    doc.fontSize(8).fillColor('#999').text(
        'Thank you for choosing Clinic OS.',
        50,
        780,
        { align: 'center', width: 495 }
    );

    doc.end();
};

module.exports = { streamInvoicePdf };
