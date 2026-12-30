'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  MousePointer,
  Type,
  CheckSquare,
  Trash2,
  ZoomIn,
  ZoomOut,
  Download,
  Loader2,
  Bold,
  Minus,
  Plus,
} from 'lucide-react';

export interface PdfPlacement {
  id: string;
  page: number;
  xPct: number;
  yPct: number;
  value: string;
  fontSize?: number;
  bold?: boolean;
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

type ToolMode = 'select' | 'text' | 'check';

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

        // Wait a tick for canvases to mount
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

  // Arrow-key micro-nudging when an item is selected (and not typing inside an input)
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

    const newId = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newItem: PdfPlacement = {
      id: newId,
      page: pageNumber,
      xPct,
      yPct,
      value: tool === 'check' ? 'X' : 'Type here',
      fontSize: tool === 'check' ? 11 : 10,
      bold: tool === 'check',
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
        const safeText = toWinAnsiSafe(p.value || '').trim();
        if (!safeText) continue;
        const page = pages[Math.max(0, Math.min(pages.length - 1, p.page - 1))];
        if (!page) continue;
        const box = page.getCropBox() || page.getMediaBox();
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
      {/* Sejda-Style Sticky Top Toolbar */}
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
            <CheckSquare className="w-3.5 h-3.5" /> Add Check (X)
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
          <strong>Tip:</strong> Kisi bhi text ko <strong>drag</strong> karke line par set karein,{' '}
          <strong>click</strong> karke edit karein, ya <strong>Add Text / Add Check (X)</strong> chunn kar PDF par kahin bhi click karein!
        </span>
        <span className="font-semibold">{placements.length} text items on PDF</span>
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
                    : tool === 'check'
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
                  return (
                    <div
                      key={item.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(item.id);
                      }}
                      onPointerDown={(e) => {
                        // Allow dragging when clicking the handle or outer border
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
    </div>
  );
}
