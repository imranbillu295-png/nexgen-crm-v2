import Anthropic from '@anthropic-ai/sdk';
import { CRM_AGENT_TOOLS, executeCrmTool } from '@/lib/aiTools';
import type { SessionUser } from '@/lib/rbac';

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

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export async function chatWithCRM(
  messages: ChatMessageInput[],
  user: SessionUser,
  contextSummary: string
): Promise<{ reply: string; provider: 'claude' | 'local-engine'; toolsUsed: string[] }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const toolsUsed: string[] = [];
  const lastUserPrompt = messages[messages.length - 1]?.content || '';

  if (apiKey) {
    try {
      const client = new Anthropic({ apiKey });
      const systemPrompt = `You are NexGen CRM Einstein AI Agent for an Australian Education & Migration Consultancy.
You have live read/write tools to query and act on the CRM database (scoped to the user's branch permissions).
Always use tools to fetch real data before answering questions about students, pending CoEs, enquiries, tasks, visas, ART, JRP, skills assessments, or appointments. Never guess or invent student details.
If the user asks in Hinglish/Hindi/Urdu/English, reply clearly in the same friendly language, using concise bullet points or tables.
Current User: ${user.name} (${user.role}, Branch: ${user.branchCode || 'ALL'}).
Live Snapshot: ${contextSummary}`;

      const conversation: Anthropic.MessageParam[] = messages
        .filter((m) => m.content.trim().length > 0)
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      for (let step = 0; step < 6; step++) {
        const msg = await client.messages.create({
          model: CLAUDE_MODEL,
          max_tokens: 1200,
          system: systemPrompt,
          tools: CRM_AGENT_TOOLS,
          messages: conversation,
        });

        const toolUses = msg.content.filter(
          (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
        );

        if (msg.stop_reason !== 'tool_use' || toolUses.length === 0) {
          const text = msg.content
            .filter((b): b is Anthropic.TextBlock => b.type === 'text')
            .map((b) => b.text)
            .join('\n')
            .trim();
          if (text) return { reply: text, provider: 'claude', toolsUsed };
          break;
        }

        conversation.push({ role: 'assistant', content: msg.content });

        const toolResults: Anthropic.ToolResultBlockParam[] = await Promise.all(
          toolUses.map(async (tu) => {
            if (!toolsUsed.includes(tu.name)) toolsUsed.push(tu.name);
            try {
              const result = await executeCrmTool(
                tu.name,
                (tu.input as Record<string, unknown>) || {},
                user
              );
              return {
                type: 'tool_result' as const,
                tool_use_id: tu.id,
                content: JSON.stringify(result),
              };
            } catch (err) {
              return {
                type: 'tool_result' as const,
                tool_use_id: tu.id,
                is_error: true,
                content: err instanceof Error ? err.message : 'Tool execution failed',
              };
            }
          })
        );

        conversation.push({ role: 'user', content: toolResults });
      }
    } catch (err) {
      console.warn('Claude AI agent fallback triggered:', err);
    }
  }

  // Local fallback when ANTHROPIC_API_KEY is not configured
  return {
    reply: `**NexGen AI Copilot (Local Engine)**\n\nBased on your live CRM snapshot:\n${contextSummary}\n\n**Response to:** "${lastUserPrompt}"\n- Add \`ANTHROPIC_API_KEY\` in \`.env\` to enable full **Einstein AI Agent** mode (live student search, pending CoE lists, visa expiry checks, and creating tasks/notes directly from chat).`,
    provider: 'local-engine',
    toolsUsed,
  };
}
