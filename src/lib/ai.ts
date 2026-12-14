import Anthropic from '@anthropic-ai/sdk';

const CLAUDE_MODEL = 'claude-sonnet-4-6';

export interface LeadScoreResult {
  score: number;
  priority: 'High' | 'Medium' | 'Low';
  followUpDraft: string;
  provider: 'claude' | 'local-engine';
}

export async function scoreEnquiryWithAI(input: {
  firstName: string;
  lastName: string;
  source: string;
  interestedIn: string;
  visaSubclass?: string | null;
  notes?: string | null;
}): Promise<LeadScoreResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (apiKey) {
    try {
      const client = new Anthropic({ apiKey });
      const msg = await client.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 350,
        messages: [
          {
            role: 'user',
            content: `Score this Australian Education & Migration CRM lead from 0-100, assign priority (High/Medium/Low), and write a short 2-sentence follow-up message. Return strict JSON: {"score": number, "priority": "High"|"Medium"|"Low", "followUpDraft": string}.\nLead: ${JSON.stringify(input)}`,
          },
        ],
      });
      const text = msg.content[0]?.type === 'text' ? msg.content[0].text : '';
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        return {
          score: Math.min(100, Math.max(0, Number(parsed.score) || 70)),
          priority: parsed.priority === 'High' || parsed.priority === 'Low' ? parsed.priority : 'Medium',
          followUpDraft: String(parsed.followUpDraft || ''),
          provider: 'claude',
        };
      }
    } catch (err) {
      console.warn('Claude AI scoring fallback triggered:', err);
    }
  }

  // Deterministic smart scoring fallback when ANTHROPIC_API_KEY is not configured
  let score = 55;
  if (['Referral', 'Walk-in', 'Website'].includes(input.source)) score += 18;
  if (['Instagram', 'TikTok', 'WhatsApp'].includes(input.source)) score += 12;
  if (['MIGRATION', 'JRP', 'ART'].includes(input.interestedIn)) score += 14;
  if (input.visaSubclass) score += 8;
  if (input.notes && input.notes.length > 25) score += 7;
  score = Math.min(98, score);

  const priority: 'High' | 'Medium' | 'Low' =
    score >= 80 ? 'High' : score >= 60 ? 'Medium' : 'Low';

  const followUpDraft = `Hi ${input.firstName}, thanks for contacting NexGen Education & Migration Consultants regarding ${input.interestedIn}${input.visaSubclass ? ` (Subclass ${input.visaSubclass})` : ''}. Our specialist team would love to review your eligibility—shall we schedule a quick 15-minute consultation this week?`;

  return { score, priority, followUpDraft, provider: 'local-engine' };
}

export async function chatWithCRM(prompt: string, contextSummary: string): Promise<{ reply: string; provider: 'claude' | 'local-engine' }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    try {
      const client = new Anthropic({ apiKey });
      const msg = await client.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 600,
        system: `You are NexGen CRM Einstein AI Copilot for an Australian Education & Migration Consultancy. Be concise, accurate, and actionable. Live CRM Snapshot:\n${contextSummary}`,
        messages: [{ role: 'user', content: prompt }],
      });
      const text = msg.content[0]?.type === 'text' ? msg.content[0].text : '';
      if (text) return { reply: text, provider: 'claude' };
    } catch (err) {
      console.warn('Claude AI chat fallback triggered:', err);
    }
  }

  return {
    reply: `**NexGen AI Copilot (Local Engine)**\n\nBased on your live CRM snapshot:\n${contextSummary}\n\n**Response to:** "${prompt}"\n- Prioritize High-score enquiries and pending CoE/Payment follow-up tasks.\n- Check upcoming ART submission deadlines and 485/500 visa expiries.\n- Add \`ANTHROPIC_API_KEY\` in \`.env\` to enable live \`claude-sonnet-4-6\` reasoning.`,
    provider: 'local-engine',
  };
}
