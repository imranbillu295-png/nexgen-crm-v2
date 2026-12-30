import { PDFArray, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';

export interface PdfTextAnchor {
  page: number;
  xPct: number;
  endXPct: number;
  yPct: number;
  text: string;
}

type Matrix = [number, number, number, number, number, number];

function multiplyMatrix(m: Matrix, c: Matrix): Matrix {
  return [
    m[0] * c[0] + m[1] * c[2],
    m[0] * c[1] + m[1] * c[3],
    m[2] * c[0] + m[3] * c[2],
    m[2] * c[1] + m[3] * c[3],
    m[4] * c[0] + m[5] * c[2] + c[4],
    m[4] * c[1] + m[5] * c[3] + c[5],
  ];
}

function unescapePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, ' ')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextFromTjArg(arg: string): string {
  const parts: string[] = [];
  const litRegex = /\((?:\\.|[^\\)])*\)/g;
  let m: RegExpExecArray | null;
  while ((m = litRegex.exec(arg)) !== null) {
    parts.push(unescapePdfLiteral(m[0].slice(1, -1)));
  }
  return parts.join('');
}

function extractPageStreams(pdfDoc: PDFDocument, pageIndex: number): string {
  const page = pdfDoc.getPages()[pageIndex];
  if (!page) return '';
  const contents = page.node.get(PDFName.of('Contents'));
  if (!contents) return '';

  const refs = contents instanceof PDFArray ? contents.asArray() : [contents];
  const chunks: string[] = [];

  for (const ref of refs) {
    const obj = pdfDoc.context.lookup(ref);
    if (obj instanceof PDFRawStream) {
      try {
        const decoded = decodePDFRawStream(obj).decode();
        chunks.push(Buffer.from(decoded).toString('latin1'));
      } catch {
        // Skip unreadable stream
      }
    }
  }
  return chunks.join('\n');
}

/**
 * Extracts baseline (xPct, endXPct, yPct) coordinates of short form labels
 * from each page of a PDF, tracking q/Q graphics state and cm transformation matrices.
 */
export function extractPdfTextAnchors(pdfDoc: PDFDocument): PdfTextAnchor[] {
  const anchors: PdfTextAnchor[] = [];
  const pages = pdfDoc.getPages();

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    const box = page.getCropBox() || page.getMediaBox();
    if (!box.width || !box.height) continue;

    const stream = extractPageStreams(pdfDoc, pIdx);
    if (!stream) continue;

    const pageAnchors: PdfTextAnchor[] = [];
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const ctmStack: Matrix[] = [];

    let inText = false;
    let tx = 0;
    let ty = 0;
    let lineX = 0;
    let lineY = 0;
    let leading = 12;
    let fontSize = 10;

    const lines = stream.split(/\r?\n/);
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      if (trimmed === 'q') {
        ctmStack.push([...ctm] as Matrix);
        continue;
      }
      if (trimmed === 'Q') {
        const prev = ctmStack.pop();
        if (prev) ctm = prev;
        continue;
      }

      const cmMatch = trimmed.match(
        /(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+cm$/
      );
      if (cmMatch) {
        const m: Matrix = [
          Number(cmMatch[1]),
          Number(cmMatch[2]),
          Number(cmMatch[3]),
          Number(cmMatch[4]),
          Number(cmMatch[5]),
          Number(cmMatch[6]),
        ];
        ctm = multiplyMatrix(m, ctm);
        continue;
      }

      if (trimmed === 'BT') {
        inText = true;
        tx = 0;
        ty = 0;
        lineX = 0;
        lineY = 0;
        continue;
      }
      if (trimmed === 'ET') {
        inText = false;
        continue;
      }
      if (!inText) continue;

      const tfMatch = trimmed.match(/\/F\S+\s+([\d.]+)\s+Tf/);
      if (tfMatch) fontSize = Number(tfMatch[1]) || fontSize;

      const tlMatch = trimmed.match(/(-?[\d.]+)\s+TL/);
      if (tlMatch) leading = Math.abs(Number(tlMatch[1])) || leading;

      const tmMatch = trimmed.match(
        /(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm/
      );
      if (tmMatch) {
        lineX = Number(tmMatch[5]);
        lineY = Number(tmMatch[6]);
        tx = lineX;
        ty = lineY;
      }

      const tdMatch = trimmed.match(/(-?[\d.]+)\s+(-?[\d.]+)\s+T[dD]/);
      if (tdMatch) {
        const dx = Number(tdMatch[1]);
        const dy = Number(tdMatch[2]);
        if (trimmed.endsWith('TD') && dy !== 0) leading = Math.abs(dy);
        lineX += dx;
        lineY += dy;
        tx = lineX;
        ty = lineY;
      }

      if (trimmed === 'T*') {
        lineY -= leading;
        tx = lineX;
        ty = lineY;
      }

      let text = '';
      if (trimmed.includes('TJ')) {
        const arrMatch = trimmed.match(/\[([\s\S]*)\]\s*TJ/);
        if (arrMatch) text = extractTextFromTjArg(arrMatch[1]);
      } else if (trimmed.endsWith('Tj')) {
        const litMatch = trimmed.match(/(\((?:\\.|[^\\)])*\))\s*Tj/);
        if (litMatch) text = extractTextFromTjArg(litMatch[1]);
      }

      const clean = text.replace(/\s+/g, ' ').trim();
      if (clean.length >= 2 && clean.length <= 55) {
        const px = tx * ctm[0] + ty * ctm[2] + ctm[4];
        const py = tx * ctm[1] + ty * ctm[3] + ctm[5];
        if (py >= box.y && py <= box.y + box.height) {
          const estWidth = clean.length * fontSize * Math.abs(ctm[0] || 1) * 0.48;
          const xPct = Math.max(0, Math.min(99, Number((((px - box.x) / box.width) * 100).toFixed(1))));
          const endXPct = Math.max(
            xPct,
            Math.min(99, Number((((px + estWidth - box.x) / box.width) * 100).toFixed(1)))
          );
          const yPct = Math.max(
            0,
            Math.min(99, Number((((box.y + box.height - py) / box.height) * 100).toFixed(1)))
          );
          pageAnchors.push({
            page: pIdx + 1,
            xPct,
            endXPct,
            yPct,
            text: clean,
          });
        }
      }
    }

    // Group nearby fragments on the same line (within 0.6% yPct)
    pageAnchors.sort((a, b) => a.yPct - b.yPct || a.xPct - b.xPct);
    const merged: PdfTextAnchor[] = [];
    for (const cur of pageAnchors) {
      const prev = merged[merged.length - 1];
      if (
        prev &&
        Math.abs(prev.yPct - cur.yPct) <= 0.6 &&
        cur.xPct - prev.endXPct >= -1 &&
        cur.xPct - prev.endXPct <= 2.5 &&
        prev.text.length + cur.text.length <= 55
      ) {
        prev.text = `${prev.text} ${cur.text}`.replace(/\s+/g, ' ').trim();
        prev.endXPct = Math.max(prev.endXPct, cur.endXPct);
      } else {
        merged.push({ ...cur });
      }
    }

    anchors.push(...merged.slice(0, 75));
  }

  return anchors;
}
