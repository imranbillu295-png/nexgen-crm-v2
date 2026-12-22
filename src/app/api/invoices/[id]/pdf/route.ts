import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessFinancials } from '@/lib/rbac';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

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
  if (!canAccessFinancials(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id: params.id },
    include: { student: true, items: true, branch: true },
  });
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  try {
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      try {
        const logoPath = path.join(process.cwd(), 'public', 'nexgen-logo.png');
        if (fs.existsSync(logoPath)) {
          doc.image(logoPath, { width: 180 });
          doc.moveDown(0.5);
        }
      } catch {
        // Ignore logo read failure in serverless
      }
      doc.fontSize(16).fillColor('#032D60').text('NEXGEN EDUCATION & MIGRATION CONSULTANTS', { align: 'left' });
      doc.fontSize(10).fillColor('#555').text(`Branch: ${invoice.branch?.name || 'Melbourne'} | Invoice #: ${invoice.invoiceNumber}`);
      doc.moveDown();
      doc.fontSize(12).fillColor('#000').text(`Bill To: ${invoice.student.firstName} ${invoice.student.lastName} (${invoice.student.studentCode})`);
      doc.text(`Status: ${invoice.status} | Due Date: ${invoice.dueDate}`);
      doc.moveDown();
      doc.fontSize(11).text('Line Items:', { underline: true });
      invoice.items.forEach((item, idx) => {
        doc.text(`${idx + 1}. ${item.description} - Qty ${item.quantity} x $${item.unitPrice.toFixed(2)} = $${item.amount.toFixed(2)}`);
      });
      doc.moveDown();
      doc.fontSize(13).text(`Total: $${invoice.totalAmount.toFixed(2)} AUD | Paid: $${invoice.paidAmount.toFixed(2)} AUD`);
      doc.end();
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${invoice.invoiceNumber}.pdf"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PDF generation failed' },
      { status: 500 }
    );
  }
}
