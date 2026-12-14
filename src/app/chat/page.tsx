'use client';

import { LightningShell } from '@/components/LightningShell';
import { useState } from 'react';
import { Bot, Send } from 'lucide-react';

export default function AiChatPage() {
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    {
      role: 'ai',
      text: 'Hello! I am NexGen Einstein AI Copilot (powered by Claude). Ask me about your leads, pending CoEs, ART deadlines, or follow-up drafts.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const prompt = input.trim();
    setMessages((m) => [...m, { role: 'user', text: prompt }]);
    setInput('');
    setLoading(true);
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    const data = await res.json();
    setMessages((m) => [...m, { role: 'ai', text: data.reply || 'No response.' }]);
    setLoading(false);
  };

  return (
    <LightningShell>
      <div className="max-w-3xl mx-auto bg-white border border-[#DDDBDA] rounded-xl shadow-sm flex flex-col h-[calc(100vh-8rem)]">
        <div className="p-4 border-b border-[#DDDBDA] flex items-center gap-2 font-bold text-[#032D60]">
          <Bot className="w-5 h-5 text-[#0176D3]" />
          <span>NexGen AI Assistant (/api/ai/chat)</span>
        </div>
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#F8FAFC]">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`max-w-[85%] rounded-lg p-3 text-xs whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-auto bg-[#0176D3] text-white'
                  : 'bg-white border border-[#DDDBDA] text-[#181818]'
              }`}
            >
              {m.text}
            </div>
          ))}
          {loading && <div className="text-xs text-slate-400">Thinking...</div>}
        </div>
        <form onSubmit={send} className="p-3 border-t border-[#DDDBDA] flex gap-2">
          <input
            data-nocaps="true"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI about pending CoEs, visa expiries, or draft a WhatsApp follow-up..."
            className="flex-1 border border-[#DDDBDA] rounded-lg px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-[#0176D3] text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </LightningShell>
  );
}
