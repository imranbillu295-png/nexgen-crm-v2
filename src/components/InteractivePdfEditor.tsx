'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  MousePointer,
  Type,
  CheckSquare,
  Eraser,
  PenTool,
  Trash2,
  ZoomIn,
  ZoomOut,
  Download,
  Loader2,
  Bold,
  Minus,
  Plus,
  X,
} from 'lucide-react';

export interface PdfPlacement {
  id: string;
  page: number;
  xPct: number;
  yPct: number;
  value: string;
  fontSize?: number;
  bold?: boolean;
  kind?: 'text' | 'whiteout' | 'signature';
  widthPct?: number;
  heightPct?: number;
  imageDataUrl?: string;
}

interface InteractivePdfEditorProps {
  pdfBase64: string;
  initialPlacements: PdfPlacement[];
  fileName: string;
}

interface PageMeta {
  pageNumber: number;
  width: number;
  height: number;
}

type ToolMode = 'select' | 'text' | 'check' | 'whiteout' | 'signature';

function toWinAnsiSafe(input: string): string {
  return input
    .replace(/[✓✔☑]/g, 'X')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export function InteractivePdfEditor({
  pdfBase64,
  initialPlacements,
  fileName,
}: InteractivePdfEditorProps) {
  const [placements, setPlacements] = useState<PdfPlacement[]>(initialPlacements);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<ToolMode>('text');
  const [zoom, setZoom] = useState(1.15);
  const [pagesMeta, setPagesMeta] = useState<PageMeta[]>([]);
  const [rendering, setRendering] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Signature Draw Modal state
  const [showSigModal, setShowSigModal] = useState(false);
  const [pendingSigUrl, setPendingSigUrl] = useState<string | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigDrawingRef = useRef(false);

  const canvasRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  const pageWrapRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const dragRef = useRef<{
    id: string;
    page: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  useEffect(() => {
    setPlacements(initialPlacements);
    setSelectedId(null);
  }, [initialPlacements]);

  // Render PDF pages onto canvases using pdfjs-dist
  useEffect(() => {
    let cancelled = false;
    async function renderPages() {
      setRendering(true);
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

        const bytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
        const loadingTask = pdfjs.getDocument({ data: bytes });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const metas: PageMeta[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: zoom * 1.35 });
          metas.push({
            pageNumber: i,
            width: viewport.width,
            height: viewport.height,
          });
        }
        setPagesMeta(metas);

        await new Promise((r) => setTimeout(r, 40));
        if (cancelled) return;

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: zoom * 1.35 });
          const canvas = canvasRefs.current[i];
          if (!canvas) continue;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
      } catch (err) {
        console.error('[InteractivePdfEditor] Render error:', err);
      } finally {
        if (!cancelled) setRendering(false);
      }
    }
    if (pdfBase64) renderPages();
    return () => {
      cancelled = true;
    };
  }, [pdfBase64, zoom]);

  // Global pointer drag handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const wrap = pageWrapRefs.current[d.page];
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dxPct = ((e.clientX - d.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - d.startY) / rect.height) * 100;
      const nextX = Math.max(0, Math.min(97, Number((d.origXPct + dxPct).toFixed(2))));
      const nextY = Math.max(1, Math.min(99, Number((d.origYPct + dyPct).toFixed(2))));
      setPlacements((prev) =>
        prev.map((item) => (item.id === d.id ? { ...item, xPct: nextX, yPct: nextY } : item))
      );
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Arrow-key micro-nudging when an item is selected
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedId) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      const step = e.shiftKey ? 1.5 : 0.35;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlacements((prev) =>
          prev.map((p) => (p.id === selectedId ? { ...p, xPct: Math.max(0, Number((p.xPct - step).toFixed(2))) } : p))
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlacements((prev) =>
          prev.map((p) => (p.id === selectedId ? { ...p, xPct: Math.min(97, Number((p.xPct + step).toFixed(2))) } : p))
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPlacements((prev) =>
          prev.map((p) => (p.id === selectedId ? { ...p, yPct: Math.max(1, Number((p.yPct - step).toFixed(2))) } : p))
        );
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPlacements((prev) =>
          prev.map((p) => (p.id === selectedId ? { ...p, yPct: Math.min(99, Number((p.yPct + step).toFixed(2))) } : p))
        );
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        setPlacements((prev) => prev.filter((p) => p.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId]);

  const handlePageClick = (pageNumber: number, e: React.MouseEvent<HTMLDivElement>) => {
    if (tool === 'select') {
      setSelectedId(null);
      return;
    }
    const wrap = pageWrapRefs.current[pageNumber];
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const xPct = Math.max(1, Math.min(95, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(2))));
    const yPct = Math.max(2, Math.min(98, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(2))));

    if (tool === 'signature') {
      if (!pendingSigUrl) {
        setShowSigModal(true);
        return;
      }
      const newId = `sig-${Date.now()}`;
      setPlacements((prev) => [
        ...prev,
        {
          id: newId,
          page: pageNumber,
          xPct,
          yPct,
          value: 'Signature',
          kind: 'signature',
          widthPct: 18,
          heightPct: 5.5,
          imageDataUrl: pendingSigUrl,
        },
      ]);
      setSelectedId(newId);
      setTool('select');
      return;
    }

    if (tool === 'whiteout') {
      const newId = `whiteout-${Date.now()}`;
      setPlacements((prev) => [
        ...prev,
        {
          id: newId,
          page: pageNumber,
          xPct,
          yPct,
          value: '',
          kind: 'whiteout',
          widthPct: 20,
          heightPct: 2.8,
        },
      ]);
      setSelectedId(newId);
      setTool('select');
      return;
    }

    const newId = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newItem: PdfPlacement = {
      id: newId,
      page: pageNumber,
      xPct,
      yPct,
      value: tool === 'check' ? 'X' : 'Type here',
      fontSize: tool === 'check' ? 11 : 10,
      bold: tool === 'check',
      kind: 'text',
    };
    setPlacements((prev) => [...prev, newItem]);
    setSelectedId(newId);
    if (tool === 'text') setTool('select');
  };

  const selectedItem = placements.find((p) => p.id === selectedId) || null;

  const updateSelected = (patch: Partial<PdfPlacement>) => {
    if (!selectedId) return;
    setPlacements((prev) => prev.map((p) => (p.id === selectedId ? { ...p, ...patch } : p)));
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    setPlacements((prev) => prev.filter((p) => p.id !== selectedId));
    setSelectedId(null);
  };

  const handleDownloadFinalPdf = async () => {
    setExporting(true);
    try {
      const bytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pages = pdfDoc.getPages();

      for (const p of placements) {
        const page = pages[Math.max(0, Math.min(pages.length - 1, p.page - 1))];
        if (!page) continue;
        const box = page.getCropBox() || page.getMediaBox();

        if (p.kind === 'whiteout') {
          const w = ((p.widthPct || 20) / 100) * box.width;
          const h = ((p.heightPct || 2.8) / 100) * box.height;
          const x = box.x + (p.xPct / 100) * box.width;
          const y = box.y + box.height - (p.yPct / 100) * box.height - h;
          page.drawRectangle({ x, y, width: w, height: h, color: rgb(1, 1, 1) });
          continue;
        }

        if (p.kind === 'signature' && p.imageDataUrl) {
          try {
            const imgBytes = await fetch(p.imageDataUrl).then((r) => r.arrayBuffer());
            const isPng = p.imageDataUrl.startsWith('data:image/png');
            const img = isPng
              ? await pdfDoc.embedPng(imgBytes)
              : await pdfDoc.embedJpg(imgBytes);
            const w = ((p.widthPct || 18) / 100) * box.width;
            const h = ((p.heightPct || 5.5) / 100) * box.height;
            const x = box.x + (p.xPct / 100) * box.width;
            const y = box.y + box.height - (p.yPct / 100) * box.height - h;
            page.drawImage(img, { x, y, width: w, height: h });
          } catch {
            // Skip invalid image
          }
          continue;
        }

        const safeText = toWinAnsiSafe(p.value || '').trim();
        if (!safeText) continue;
        const x = Math.max(box.x + 8, Math.min(box.x + box.width - 30, box.x + (p.xPct / 100) * box.width));
        const y = Math.max(box.y + 10, Math.min(box.y + box.height - 10, box.y + box.height - (p.yPct / 100) * box.height));
        page.drawText(safeText, {
          x,
          y,
          size: p.fontSize || 10,
          font: p.bold ? boldFont : regularFont,
          color: rgb(0.05, 0.09, 0.2),
        });
      }

      const outBytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="border border-[#DDDBDA] rounded-xl overflow-hidden bg-slate-200 shadow-sm">
      {/* Sejda / iLovePDF Style Sticky Top Toolbar */}
      <div className="sticky top-0 z-30 bg-[#0F172A] text-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#C59326]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool('select')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tool === 'select'
                ? 'bg-[#C59326] text-[#0F172A]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" /> Move / Edit
          </button>
          <button
            type="button"
            onClick={() => setTool('text')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tool === 'text'
                ? 'bg-[#C59326] text-[#0F172A]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Type className="w-3.5 h-3.5" /> Add Text
          </button>
          <button
            type="button"
            onClick={() => setTool('check')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tool === 'check'
                ? 'bg-[#C59326] text-[#0F172A]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" /> Check (X)
          </button>
          <button
            type="button"
            onClick={() => setTool('whiteout')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tool === 'whiteout'
                ? 'bg-[#C59326] text-[#0F172A]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" /> Whiteout
          </button>
          <button
            type="button"
            onClick={() => setShowSigModal(true)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tool === 'signature'
                ? 'bg-[#C59326] text-[#0F172A]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> Sign
          </button>

          <div className="h-5 w-px bg-white/20 mx-1" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            title="Zoom Out"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono px-1">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
            title="Zoom In"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {selectedItem && (
            <>
              <div className="h-5 w-px bg-white/20 mx-1" />
              {selectedItem.kind === 'whiteout' || selectedItem.kind === 'signature' ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ widthPct: Math.max(4, (selectedItem.widthPct || 18) - 2) })
                    }
                    className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
                  >
                    W-
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ widthPct: Math.min(60, (selectedItem.widthPct || 18) + 2) })
                    }
                    className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
                  >
                    W+
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ heightPct: Math.max(1.5, (selectedItem.heightPct || 3) - 0.5) })
                    }
                    className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
                  >
                    H-
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ heightPct: Math.min(20, (selectedItem.heightPct || 3) + 0.5) })
                    }
                    className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono"
                  >
                    H+
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ fontSize: Math.max(7, (selectedItem.fontSize || 10) - 1) })
                    }
                    title="Decrease Font Size"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono">{selectedItem.fontSize || 10}pt</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({ fontSize: Math.min(20, (selectedItem.fontSize || 10) + 1) })
                    }
                    title="Increase Font Size"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelected({ bold: !selectedItem.bold })}
                    title="Toggle Bold"
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      selectedItem.bold ? 'bg-[#C59326] text-[#0F172A]' : 'bg-white/10 hover:bg-white/20'
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={deleteSelected}
                title="Delete Selected"
                className="p-1.5 rounded-lg bg-red-500/80 hover:bg-red-500 text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleDownloadFinalPdf}
          className="px-4 py-1.5 rounded-lg bg-[#FCD34D] hover:bg-[#F59E0B] text-[#0F172A] text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
        >
          {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          {exporting ? 'Preparing PDF...' : 'Download Final PDF'}
        </button>
      </div>

      {/* Helper Tip Bar */}
      <div className="bg-[#FFFBEB] border-b border-[#D4A843]/40 px-4 py-1.5 text-[11px] text-[#92400E] flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Sejda/iLovePDF Mode:</strong>{' '}
          {tool === 'signature'
            ? 'Ab PDF par Signature box mein click karein!'
            : tool === 'whiteout'
            ? 'Jis jagah ko chhupana hai wahan click karein (whiteout box ban jayega).'
            : 'Drag se move karein, click se edit karein, ya Add Text / Check / Whiteout / Sign use karein!'}
        </span>
        <span className="font-semibold">{placements.length} items on PDF</span>
      </div>

      {/* Pages Scroll Area */}
      <div className="p-4 sm:p-6 space-y-6 overflow-x-auto flex flex-col items-center max-h-[900px] overflow-y-auto">
        {rendering && pagesMeta.length === 0 && (
          <div className="py-16 flex flex-col items-center gap-2 text-slate-600 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-[#C59326]" />
            <span>Loading interactive PDF editor...</span>
          </div>
        )}

        {pagesMeta.map((pm) => {
          const pageItems = placements.filter((p) => p.page === pm.pageNumber);
          return (
            <div
              key={pm.pageNumber}
              className="relative shadow-lg bg-white border border-slate-300"
              style={{ width: pm.width, height: pm.height }}
            >
              <div
                ref={(el) => {
                  pageWrapRefs.current[pm.pageNumber] = el;
                }}
                onClick={(e) => handlePageClick(pm.pageNumber, e)}
                className={`relative w-full h-full ${
                  tool === 'text'
                    ? 'cursor-text'
                    : tool === 'check' || tool === 'whiteout' || tool === 'signature'
                    ? 'cursor-crosshair'
                    : 'cursor-default'
                }`}
              >
                <canvas
                  ref={(el) => {
                    canvasRefs.current[pm.pageNumber] = el;
                  }}
                  className="block w-full h-full pointer-events-none"
                />

                {pageItems.map((item) => {
                  const isSel = item.id === selectedId;

                  if (item.kind === 'whiteout') {
                    return (
                      <div
                        key={item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(item.id);
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedId(item.id);
                          dragRef.current = {
                            id: item.id,
                            page: pm.pageNumber,
                            startX: e.clientX,
                            startY: e.clientY,
                            origXPct: item.xPct,
                            origYPct: item.yPct,
                          };
                        }}
                        style={{
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          width: `${item.widthPct || 20}%`,
                          height: `${item.heightPct || 2.8}%`,
                        }}
                        className={`absolute bg-white cursor-grab active:cursor-grabbing ${
                          isSel ? 'ring-2 ring-[#0176D3] z-20' : 'ring-1 ring-slate-300/70 z-10'
                        }`}
                      />
                    );
                  }

                  if (item.kind === 'signature' && item.imageDataUrl) {
                    return (
                      <div
                        key={item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(item.id);
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedId(item.id);
                          dragRef.current = {
                            id: item.id,
                            page: pm.pageNumber,
                            startX: e.clientX,
                            startY: e.clientY,
                            origXPct: item.xPct,
                            origYPct: item.yPct,
                          };
                        }}
                        style={{
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          width: `${item.widthPct || 18}%`,
                          height: `${item.heightPct || 5.5}%`,
                        }}
                        className={`absolute cursor-grab active:cursor-grabbing ${
                          isSel ? 'ring-2 ring-[#0176D3] z-20' : 'hover:ring-1 hover:ring-[#C59326] z-10'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageDataUrl}
                          alt="Signature"
                          className="w-full h-full object-contain pointer-events-none"
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(item.id);
                      }}
                      onPointerDown={(e) => {
                        if ((e.target as HTMLElement).tagName === 'INPUT') return;
                        e.stopPropagation();
                        setSelectedId(item.id);
                        dragRef.current = {
                          id: item.id,
                          page: pm.pageNumber,
                          startX: e.clientX,
                          startY: e.clientY,
                          origXPct: item.xPct,
                          origYPct: item.yPct,
                        };
                      }}
                      style={{
                        left: `${item.xPct}%`,
                        top: `${item.yPct}%`,
                        transform: 'translateY(-82%)',
                      }}
                      className={`absolute group flex items-center gap-0.5 rounded px-1 transition ${
                        isSel
                          ? 'ring-2 ring-[#0176D3] bg-[#EFF6FF]/90 z-20'
                          : 'hover:ring-1 hover:ring-[#C59326] bg-white/75 z-10'
                      }`}
                    >
                      <span
                        title="Drag to move"
                        className="cursor-grab active:cursor-grabbing text-[11px] bg-sky-100/80 text-[#0176D3] rounded select-none px-1 py-0.5 font-bold"
                      >
                        ⋮⋮
                      </span>
                      <input
                        value={item.value}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPlacements((prev) =>
                            prev.map((p) => (p.id === item.id ? { ...p, value: val } : p))
                          );
                        }}
                        style={{
                          fontSize: `${(item.fontSize || 10) * zoom * 1.25}px`,
                          fontWeight: item.bold ? 700 : 500,
                          width: `${Math.max(3, item.value.length + 1)}ch`,
                        }}
                        className="bg-transparent text-[#0D1733] focus:outline-none min-w-[24px] max-w-[460px]"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded pointer-events-none">
                Page {pm.pageNumber} / {pagesMeta.length}
              </div>
            </div>
          );
        })}
      </div>

      {/* Draw / Upload Signature Modal */}
      {showSigModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-[#0F172A]">Draw or Upload Signature</h3>
              <button type="button" onClick={() => setShowSigModal(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={400}
              height={150}
              onPointerDown={(e) => {
                const c = sigCanvasRef.current;
                if (!c) return;
                const ctx = c.getContext('2d');
                if (!ctx) return;
                const r = c.getBoundingClientRect();
                sigDrawingRef.current = true;
                ctx.beginPath();
                ctx.lineWidth = 2.4;
                ctx.lineCap = 'round';
                ctx.strokeStyle = '#0F172A';
                ctx.moveTo(e.clientX - r.left, e.clientY - r.top);
              }}
              onPointerMove={(e) => {
                if (!sigDrawingRef.current) return;
                const c = sigCanvasRef.current;
                if (!c) return;
                const ctx = c.getContext('2d');
                if (!ctx) return;
                const r = c.getBoundingClientRect();
                ctx.lineTo(e.clientX - r.left, e.clientY - r.top);
                ctx.stroke();
              }}
              onPointerUp={() => {
                sigDrawingRef.current = false;
              }}
              className="w-full h-[150px] border-2 border-dashed border-slate-300 rounded-lg bg-slate-50 touch-none cursor-crosshair"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const c = sigCanvasRef.current;
                    if (!c) return;
                    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 hover:bg-slate-50"
                >
                  Clear
                </button>
                <label className="px-3 py-1.5 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  Upload PNG/JPG
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setPendingSigUrl(String(reader.result));
                        setShowSigModal(false);
                        setTool('signature');
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  const c = sigCanvasRef.current;
                  if (!c) return;
                  setPendingSigUrl(c.toDataURL('image/png'));
                  setShowSigModal(false);
                  setTool('signature');
                }}
                className="px-4 py-1.5 rounded bg-[#0F172A] text-white font-semibold"
              >
                Use Signature
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
