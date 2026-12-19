'use client';

import { useEffect, useState } from 'react';
import { Clock, Pencil, Trash2, Check, X, AlignLeft, LayoutList } from 'lucide-react';

interface NotesStreamEditorProps {
  heading?: string;
  value: string;
  onSave: (newTextBlock: string) => Promise<void> | void;
}

interface ParsedNote {
  id: number;
  dateTime: string;
  body: string;
  raw: string;
}

const SEPARATOR = '\n---\n';

function formatNow(): string {
  return new Date().toLocaleString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseNotesBlock(block: string): ParsedNote[] {
  const trimmed = (block || '').trim();
  if (!trimmed) return [];
  const parts = trimmed
    .split(/\n---\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return parts.map((raw, idx) => {
    const lines = raw.split('\n');
    const first = lines[0]?.trim() || '';
    const dateMatch = first.match(/^\[(\d{1,2}\s+\w+\s+\d{4}.*?)\]$/) || first.match(/^@(.+)$/);
    if (dateMatch) {
      return {
        id: idx,
        dateTime: dateMatch[1].trim(),
        body: lines.slice(1).join('\n').trim(),
        raw,
      };
    }
    return { id: idx, dateTime: '', body: raw, raw };
  });
}

function serializeNotes(notes: ParsedNote[]): string {
  return notes
    .map((n) => (n.dateTime ? `@${n.dateTime}\n${n.body}` : n.body))
    .join(SEPARATOR);
}

function getTagColor(tag: string): string {
  const upper = tag.toUpperCase();
  if (upper.includes('URGENT') || upper.includes('CRITICAL') || upper.includes('REFUSAL')) {
    return 'bg-red-100 text-red-800 border-red-200';
  }
  if (upper.includes('FOLLOW') || upper.includes('PENDING') || upper.includes('WAIT')) {
    return 'bg-amber-100 text-amber-800 border-amber-200';
  }
  if (upper.includes('PAID') || upper.includes('DONE') || upper.includes('APPROVED') || upper.includes('GRANT')) {
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  }
  if (upper.includes('CALL') || upper.includes('WHATSAPP') || upper.includes('EMAIL')) {
    return 'bg-sky-100 text-sky-800 border-sky-200';
  }
  return 'bg-slate-100 text-slate-800 border-slate-200';
}

function renderTextWithTags(text: string) {
  const tokens = text.split(/(\[[A-Za-z0-9_\-\s]+\])/g);
  return tokens.map((part, i) => {
    if (/^\[[A-Za-z0-9_\-\s]+\]$/.test(part)) {
      const label = part.slice(1, -1);
      return (
        <span
          key={i}
          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border mx-0.5 align-middle ${getTagColor(label)}`}
        >
          {label}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function NotesStreamEditor({
  heading = 'Notes',
  value,
  onSave,
}: NotesStreamEditorProps) {
  const [view, setView] = useState<'CARDS' | 'TEXT'>('CARDS');
  const [draft, setDraft] = useState('');
  const [rawText, setRawText] = useState(value || '');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRawText(value || '');
  }, [value]);

  const notes = parseNotesBlock(value || '');

  const commitBlock = async (nextBlock: string) => {
    setSaving(true);
    setRawText(nextBlock);
    await onSave(nextBlock);
    setSaving(false);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const newEntry: ParsedNote = {
      id: 0,
      dateTime: formatNow(),
      body: draft.trim(),
      raw: '',
    };
    const nextBlock = serializeNotes([newEntry, ...notes]);
    setDraft('');
    await commitBlock(nextBlock);
  };

  const insertDateTime = () => {
    const stamp = `[${formatNow()}] `;
    setDraft((prev) => (prev ? `${prev} ${stamp}` : stamp));
  };

  const handleDelete = async (idx: number) => {
    if (!confirm('Delete this note?')) return;
    const next = notes.filter((_, i) => i !== idx);
    await commitBlock(serializeNotes(next));
  };

  const handleSaveEdit = async (idx: number) => {
    const next = notes.map((n, i) => (i === idx ? { ...n, body: editingBody.trim() } : n));
    setEditingIdx(null);
    await commitBlock(serializeNotes(next));
  };

  const handleSaveFullText = async () => {
    await commitBlock(rawText);
  };

  return (
    <div className="bg-white border border-[#D4A843]/60 rounded-xl shadow-sm overflow-hidden">
      {/* Soft Cream/Amber Header Strip */}
      <div className="bg-[#FFFBEB] border-b border-[#D4A843]/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-sm text-[#0F172A] flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C59326]" />
          <span>{heading}</span>
          {saving && <span className="text-[11px] font-medium text-[#A67919]">Saving...</span>}
        </div>
        <div className="flex items-center gap-1 bg-white border border-[#DDDBDA] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setView('CARDS')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition ${
              view === 'CARDS' ? 'bg-[#C59326] text-white' : 'text-slate-600 hover:bg-[#F8FAFC]'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" /> Cards Stream
          </button>
          <button
            type="button"
            onClick={() => {
              setRawText(value || '');
              setView('TEXT');
            }}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition ${
              view === 'TEXT' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:bg-[#F8FAFC]'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" /> Full Text / Edit
          </button>
        </div>
      </div>

      {view === 'CARDS' ? (
        <div className="p-4 space-y-4">
          {/* Always-visible big text box */}
          <div className="space-y-2">
            <textarea
              rows={3}
              data-nocaps="true"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a note... Tip: use [URGENT] or [FOLLOW-UP] for auto colored tags"
              className="w-full border border-[#DDDBDA] rounded-lg p-3 text-xs focus:outline-none focus:border-[#C59326]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddNote}
                disabled={saving || !draft.trim()}
                className="bg-[#C59326] hover:bg-[#A67919] text-white px-3.5 py-1.5 rounded-md text-xs font-semibold disabled:opacity-50"
              >
                Add Note
              </button>
              <button
                type="button"
                onClick={insertDateTime}
                className="bg-white border border-[#DDDBDA] hover:bg-[#FFFBEB] text-[#0F172A] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5 text-[#C59326]" />
                Insert Current Date &amp; Time
              </button>
            </div>
          </div>

          {/* Timeline Cards (newest at top, left vertical line + amber dot) */}
          {notes.length > 0 ? (
            <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#D4A843]/40">
              {notes.map((n, idx) => (
                <div key={idx} className="relative bg-[#F8FAFC] border border-[#DDDBDA] rounded-lg p-3 text-xs">
                  {/* Left Timeline Dot */}
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C59326] ring-4 ring-white absolute -left-[17px] top-3.5" />

                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] text-slate-400">
                      {n.dateTime || 'Note'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIdx(idx);
                          setEditingBody(n.body);
                        }}
                        title="Edit Note"
                        className="text-slate-500 hover:text-[#0F172A] p-1 rounded"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(idx)}
                        title="Delete Note"
                        className="text-slate-500 hover:text-red-600 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {editingIdx === idx ? (
                    <div className="space-y-2 mt-1">
                      <textarea
                        rows={3}
                        data-nocaps="true"
                        value={editingBody}
                        onChange={(e) => setEditingBody(e.target.value)}
                        className="w-full border border-[#C59326] rounded p-2 text-xs bg-white"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(idx)}
                          className="bg-[#2E844A] text-white px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingIdx(null)}
                          className="bg-white border border-[#DDDBDA] px-2.5 py-1 rounded text-[11px] flex items-center gap-1"
                        >
                          <X className="w-3 h-3" /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap text-[#181818] leading-relaxed">
                      {renderTextWithTags(n.body)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-400 py-2">No notes yet.</div>
          )}
        </div>
      ) : (
        /* Full Text / Edit View */
        <div className="p-4 space-y-3">
          <textarea
            rows={10}
            data-nocaps="true"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="All notes stored as a single text block separated by ---"
            className="w-full border border-[#DDDBDA] rounded-lg p-3 text-xs font-mono focus:outline-none focus:border-[#C59326]"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveFullText}
              className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-4 py-2 rounded-md text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save Full Text'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
