import { PDFArray, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';

export interface PdfTextAnchor {
  page: number;
  xPct: number;
  endXPct: number;
  yPct: number;
  text: string;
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
 * Extracts approximate baseline (xPct, endXPct, yPct) coordinates of short text labels
 * from each page of a PDF using pdf-lib's built-in stream decoder.
 */
export function extractPdfTextAnchors(pdfDoc: PDFDocument): PdfTextAnchor[] {
  const anchors: PdfTextAnchor[] = [];
  const pages = pdfDoc.getPages();

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    const { width, height } = page.getSize();
    if (!width || !height) continue;

    const stream = extractPageStreams(pdfDoc, pIdx);
    if (!stream) continue;

    const btBlocks = stream.match(/BT[\s\S]*?ET/g) || [];
    const pageAnchors: PdfTextAnchor[] = [];

    // Also track simple page-level CTM scale/translate if present before BT blocks
    let ctmScaleX = 1;
    let ctmScaleY = 1;
    let ctmOffsetX = 0;
    let ctmOffsetY = 0;
    const cmMatches = stream.match(/(-?[\d.]+)\s+0\s+0\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+cm/g) || [];
    for (const cmStr of cmMatches) {
      const m = cmStr.match(/(-?[\d.]+)\s+0\s+0\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+cm/);
      if (m) {
        const sx = Number(m[1]);
        const sy = Number(m[2]);
        const ox = Number(m[3]);
        const oy = Number(m[4]);
        if (sx > 0 && sx <= 2 && sy > 0 && sy <= 2) {
          ctmScaleX = sx;
          ctmScaleY = sy;
          ctmOffsetX = ox;
          ctmOffsetY = oy;
          break;
        }
      }
    }

    for (const block of btBlocks) {
      let tx = 0;
      let ty = 0;
      let lineX = 0;
      let lineY = 0;
      let leading = 12;
      let fontSize = 10;

      const lines = block.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const tfMatch = trimmed.match(/\/F\S+\s+([\d.]+)\s+Tf/);
        if (tfMatch) {
          fontSize = Number(tfMatch[1]) || fontSize;
        }

        const tlMatch = trimmed.match(/(-?[\d.]+)\s+TL/);
        if (tlMatch) {
          leading = Math.abs(Number(tlMatch[1])) || leading;
        }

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
        const realTx = tx * ctmScaleX + ctmOffsetX;
        const realTy = ty * ctmScaleY + ctmOffsetY;
        if (clean.length >= 2 && clean.length <= 55 && realTy > 0 && realTy < height) {
          const estWidth = clean.length * fontSize * ctmScaleX * 0.48;
          const xPct = Math.max(0, Math.min(99, Number(((realTx / width) * 100).toFixed(1))));
          const endXPct = Math.max(
            xPct,
            Math.min(99, Number((((realTx + estWidth) / width) * 100).toFixed(1)))
          );
          const yPct = Math.max(
            0,
            Math.min(99, Number((((height - realTy) / height) * 100).toFixed(1)))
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
