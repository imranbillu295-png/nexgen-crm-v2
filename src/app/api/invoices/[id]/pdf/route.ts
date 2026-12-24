import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessFinancials, isAdminRole } from '@/lib/rbac';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Register standard fonts explicitly so pdfkit works cleanly when bundled on Vercel
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { registerStdFonts } = require('pdfkit') as { registerStdFonts?: (...fonts: unknown[]) => void };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Helvetica = require('pdfkit/standard-fonts/Helvetica');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const HelveticaBold = require('pdfkit/standard-fonts/HelveticaBold');
if (typeof registerStdFonts === 'function') {
  registerStdFonts(Helvetica.default || Helvetica, HelveticaBold.default || HelveticaBold);
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user || (!canAccessFinancials(user) && !isAdminRole(user))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id: params.id },
    include: { student: true, items: true, branch: true, bankAccount: true },
  });
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  try {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageW = doc.page.width;
      const margin = 45;
      const contentW = pageW - margin * 2;

      // Top Navy & Gold Letterhead Accent Bars
      doc.rect(0, 0, pageW, 10).fill('#0F172A');
      doc.rect(0, 10, pageW, 3).fill('#C59326');

      // Letterhead Logo (Left)
      let logoLoaded = false;
      try {
        const logoPath = path.join(process.cwd(), 'public', 'nexgen-logo.png');
        if (fs.existsSync(logoPath)) {
          const logoBuf = fs.readFileSync(logoPath);
          doc.image(logoBuf, margin, 26, { width: 135 });
          logoLoaded = true;
        }
      } catch {
        // Ignore logo read failure in serverless
      }

      // Letterhead Company Info (Right)
      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor('#0F172A')
        .text('NEXGEN EDUCATION & MIGRATION CONSULTANTS', margin + (logoLoaded ? 145 : 0), 28, {
          width: contentW - (logoLoaded ? 145 : 0),
          align: 'right',
        });
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#475569')
        .text(
          `Branch: ${invoice.branch?.name || 'Melbourne'} • Australia & Offshore`,
          margin + (logoLoaded ? 145 : 0),
          45,
          { width: contentW - (logoLoaded ? 145 : 0), align: 'right' }
        )
        .text(
          'Email: accounts@nexgenconsultants.com.au • Web: nexgenconsultants.com.au',
          margin + (logoLoaded ? 145 : 0),
          57,
          { width: contentW - (logoLoaded ? 145 : 0), align: 'right' }
        );

      // Divider
      doc.moveTo(margin, 86).lineTo(pageW - margin, 86).lineWidth(1.5).strokeColor('#C59326').stroke();

      // TAX INVOICE Title & Status Pill
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#0F172A').text('TAX INVOICE', margin, 98);
      const statusColor =
        invoice.status === 'PAID'
          ? '#15803D'
          : invoice.status === 'PARTIAL'
          ? '#B45309'
          : '#B91C1C';
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(statusColor)
        .text(`STATUS: ${invoice.status}`, margin, 104, { width: contentW, align: 'right' });

      // Bill To & Invoice Metadata Box
      const boxY = 128;
      doc.roundedRect(margin, boxY, contentW, 74, 4).fillAndStroke('#F8FAFC', '#DDDBDA');

      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#64748B')
        .text('BILL TO', margin + 12, boxY + 10);
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0F172A')
        .text(`${invoice.student.firstName} ${invoice.student.lastName}`, margin + 12, boxY + 23);
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#334155')
        .text(`Student Code: ${invoice.student.studentCode}`, margin + 12, boxY + 38)
        .text(
          `Phone: ${invoice.student.phone || '--'}${invoice.student.email ? ` • ${invoice.student.email}` : ''}`,
          margin + 12,
          boxY + 51
        );

      const rightColX = margin + contentW / 2 + 10;
      const issueDate = new Date(invoice.createdAt).toLocaleDateString('en-AU');
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#0F172A')
        .text(`Invoice #: ${invoice.invoiceNumber}`, rightColX, boxY + 14, {
          width: contentW / 2 - 22,
          align: 'right',
        });
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#334155')
        .text(`Issue Date: ${issueDate}`, rightColX, boxY + 30, {
          width: contentW / 2 - 22,
          align: 'right',
        })
        .text(`Due Date: ${invoice.dueDate || '--'}`, rightColX, boxY + 45, {
          width: contentW / 2 - 22,
          align: 'right',
        });

      // Line Items Table Header
      let y = 220;
      doc.rect(margin, y, contentW, 24).fill('#0F172A');
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#FFFFFF')
        .text('#', margin + 10, y + 7, { width: 24 })
        .text('Description', margin + 36, y + 7, { width: 260 })
        .text('Qty', margin + 300, y + 7, { width: 45, align: 'right' })
        .text('Unit (AUD)', margin + 350, y + 7, { width: 75, align: 'right' })
        .text('Amount (AUD)', margin + 430, y + 7, { width: contentW - 440, align: 'right' });

      y += 24;
      invoice.items.forEach((item, idx) => {
        if (idx % 2 === 1) {
          doc.rect(margin, y, contentW, 24).fill('#F8FAFC');
        }
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor('#0F172A')
          .text(String(idx + 1), margin + 10, y + 7, { width: 24 })
          .text(item.description, margin + 36, y + 7, { width: 260 })
          .text(String(item.quantity), margin + 300, y + 7, { width: 45, align: 'right' })
          .text(`$${item.unitPrice.toFixed(2)}`, margin + 350, y + 7, { width: 75, align: 'right' })
          .text(`$${item.amount.toFixed(2)}`, margin + 430, y + 7, {
            width: contentW - 440,
            align: 'right',
          });
        y += 24;
      });

      doc.moveTo(margin, y).lineTo(pageW - margin, y).lineWidth(1).strokeColor('#DDDBDA').stroke();
      y += 14;

      // Totals Summary (Right-aligned)
      const balanceDue = Math.max(0, invoice.totalAmount - invoice.paidAmount);
      const totalsX = margin + contentW - 210;
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#334155')
        .text('Total Amount:', totalsX, y, { width: 110 })
        .text(`$${invoice.totalAmount.toFixed(2)} AUD`, totalsX + 110, y, {
          width: 100,
          align: 'right',
        });
      y += 16;
      doc
        .text('Amount Paid:', totalsX, y, { width: 110 })
        .text(`$${invoice.paidAmount.toFixed(2)} AUD`, totalsX + 110, y, {
          width: 100,
          align: 'right',
        });
      y += 18;
      doc.roundedRect(totalsX - 8, y - 4, 218, 24, 3).fill('#FEF2F2');
      doc
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .fillColor('#B91C1C')
        .text('Balance Due:', totalsX, y + 2, { width: 110 })
        .text(`$${balanceDue.toFixed(2)} AUD`, totalsX + 110, y + 2, {
          width: 100,
          align: 'right',
        });

      // Bank / Payment Details Box (if linked)
      if (invoice.bankAccount) {
        y += 42;
        doc.roundedRect(margin, y, contentW, 66, 4).fillAndStroke('#FFFBEB', '#D4A843');
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#92400E')
          .text('PAYMENT / BANK TRANSFER DETAILS (AUD)', margin + 12, y + 10);
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor('#451A03')
          .text(
            `Bank: ${invoice.bankAccount.bankName}   |   Account Name: ${invoice.bankAccount.accountName}`,
            margin + 12,
            y + 25
          )
          .text(
            `BSB / IFSC: ${invoice.bankAccount.bsbOrIfsc}   |   Account #: ${invoice.bankAccount.accountNumber}${
              invoice.bankAccount.payId ? `   |   PayID: ${invoice.bankAccount.payId}` : ''
            }`,
            margin + 12,
            y + 39
          )
          .text(`Payment Reference: ${invoice.invoiceNumber}`, margin + 12, y + 52);
      }

      if (invoice.notes) {
        y += 82;
        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#475569')
          .text('Notes:', margin, y);
        doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(invoice.notes, margin, y + 12, {
          width: contentW,
        });
      }

      // Official Letterhead Footer
      const footerY = doc.page.height - 55;
      doc.moveTo(margin, footerY).lineTo(pageW - margin, footerY).lineWidth(1).strokeColor('#C59326').stroke();
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#64748B')
        .text(
          'Thank you for choosing NexGen Education & Migration Consultants. This is an official computer-generated invoice.',
          margin,
          footerY + 8,
          { width: contentW, align: 'center' }
        );

      doc.end();
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${invoice.invoiceNumber}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PDF generation failed' },
      { status: 500 }
    );
  }
}
