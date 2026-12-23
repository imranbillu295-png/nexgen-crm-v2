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

export interface WhatsAppQualificationResult {
  reply: string;
  interestedIn?: string;
  visaSubclass?: string;
  onshoreStatus?: string;
  englishScore?: string;
  summaryNote?: string;
  qualified: boolean;
  isRelevantLead: boolean;
  provider: 'claude' | 'local-engine';
}

export async function qualifyWhatsAppLeadWithAI(input: {
  senderName: string;
  messageText: string;
  existingNotes?: string | null;
  existingInterestedIn?: string | null;
  existingVisaSubclass?: string | null;
  recentHistory?: string[];
}): Promise<WhatsAppQualificationResult> {
  const trimmed = input.messageText.trim();
  const hasCrmIntentKeyword =
    /\b(visa|student|study|admission|admit|course|college|university|uni|coe|oshc|jrp|job\s*ready|tra|psa|evr|jrwa|fsa|migration|migrate|pr|permanent\s*residen|skill|skills\s*assessment|vetassess|acs|art|aat|appeal|tribunal|ielts|pte|toefl|consult|consultation|appointment|enquir|inquiry|subclass|onshore|offshore|cookery|chef|carpentry|automotive|nursing|diploma|bachelor|master|trade|fee|fees|offer\s*letter|485|500|482|189|190|491|407|600|309|820|186)\b/i.test(
      trimmed
    );

  // Block casual greetings, friend/family personal chats, and short non-CRM messages immediately
  const isObviousPersonalOrGreeting =
    !hasCrmIntentKeyword &&
    (trimmed.length <= 25 ||
      /\b(salam|assalam|kaise\s*ho|kaisa\s*hai|kahan\s*ho|kidhar\s*ho|ghar|bhai|bro|mama|yaar|dost|dinner|lunch|chai|coffee|happy\s*birthday|good\s*morning|good\s*night|call\s*me|call\s*karo|free\s*ho|miss\s*call|location|photo|pic)\b/i.test(
        trimmed
      ));

  if (isObviousPersonalOrGreeting) {
    return {
      reply: '',
      qualified: false,
      isRelevantLead: false,
      provider: 'local-engine',
    };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (apiKey) {
    try {
      const client = new Anthropic({ apiKey });
      const msg = await client.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 450,
        system: `You are NexGen Education & Migration Consultants' friendly WhatsApp Qualification Assistant (Australia).
Your goal is to reply briefly (2-3 sentences max, warm and professional) to the lead's WhatsApp message and politely ask for any missing qualification details among:
1. Preferred Course or Visa Subclass (e.g. 500, 485, 189/190/491, JRP, ART)
2. Current location: Onshore (in Australia) or Offshore
3. IELTS / PTE English score (if applicable)

Return STRICT JSON only:
{
  "isRelevantLead": boolean,
  "reply": "string",
  "interestedIn": "Admission|Migration|ART|JRP|Skills Assessment|null",
  "visaSubclass": "string or null",
  "onshoreStatus": "ONSHORE|OFFSHORE|null",
  "englishScore": "string or null",
  "summaryNote": "short 1-line CRM note summarizing what we learned from this message",
  "qualified": boolean
}

Set "isRelevantLead" to true ONLY if the message is clearly related to our CRM services: Australian Student Visa (500), Admissions/Courses/Universities/Colleges/CoE/OSHC, Graduate Visa (485), Migration/PR (189, 190, 491, 482, 407, partner/visitor visas), TRA JRP (Job Ready Program, PSA, EVR, JRWA, FSA), Skills Assessment (TRA, VETASSESS, ACS, etc.), ART/AAT Appeal, IELTS/PTE, or booking an education/migration consultation.
Set "isRelevantLead" to false for casual greetings without intent (e.g. "hi", "hello", "salam", "ok", "thanks"), friend/family/personal messages (in English, Hindi, or Roman Urdu like "kahan ho", "bhai", "call karo", "ghar", "dinner"), spam, wrong numbers, or unrelated topics. When unsure, set "isRelevantLead" to false.`,
        messages: [
          {
            role: 'user',
            content: JSON.stringify({
              senderName: input.senderName,
              latestMessage: input.messageText,
              knownInterestedIn: input.existingInterestedIn || null,
              knownVisaSubclass: input.existingVisaSubclass || null,
              existingNotes: input.existingNotes || null,
              recentHistory: input.recentHistory || [],
            }),
          },
        ],
      });

      const text = msg.content[0]?.type === 'text' ? msg.content[0].text : '';
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        return {
          reply: String(parsed.reply || ''),
          interestedIn: parsed.interestedIn || undefined,
          visaSubclass: parsed.visaSubclass || undefined,
          onshoreStatus: parsed.onshoreStatus || undefined,
          englishScore: parsed.englishScore || undefined,
          summaryNote: parsed.summaryNote || undefined,
          qualified: Boolean(parsed.qualified),
          isRelevantLead: Boolean(parsed.isRelevantLead),
          provider: 'claude',
        };
      }
    } catch (err) {
      console.warn('Claude WhatsApp qualification fallback triggered:', err);
    }
  }

  // Deterministic fallback when ANTHROPIC_API_KEY is not set
  const lower = input.messageText.toLowerCase();
  const visaMatch = input.messageText.match(/\b(500|485|482|189|190|491|407|600|309|820|186|887|191)\b/);
  const isRelevantLead =
    /\b(visa|student|study|admission|course|college|university|uni|coe|oshc|jrp|job\s*ready|tra|psa|evr|jrwa|fsa|migration|migrate|pr|permanent\s*residen|skill|skills\s*assessment|vetassess|acs|art|aat|appeal|tribunal|ielts|pte|toefl|consult|consultation|appointment|enquir|inquiry|subclass|onshore|offshore|cookery|chef|carpentry|automotive|nursing|diploma|bachelor|master|trade)\b/i.test(
      input.messageText
    ) || Boolean(visaMatch);

  const interestedIn = lower.includes('jrp') || /\b(tra|psa|evr|jrwa|fsa)\b/.test(lower)
    ? 'JRP'
    : lower.includes('art') || lower.includes('appeal')
      ? 'ART'
      : lower.includes('skill')
        ? 'Skills Assessment'
        : lower.includes('visa') || lower.includes('pr') || lower.includes('migration') || visaMatch
          ? 'Migration'
          : 'Admission';

  const onshoreStatus = lower.includes('offshore')
    ? 'OFFSHORE'
    : lower.includes('onshore') || lower.includes('melbourne') || lower.includes('sydney') || lower.includes('australia')
      ? 'ONSHORE'
      : undefined;

  return {
    reply: `Hi ${input.senderName}, thank you for contacting NexGen Education & Migration Consultants!\n\nPlease share your course or visa requirements and whether you are currently in Australia or overseas. Our team will be happy to assist you.`,
    interestedIn,
    visaSubclass: visaMatch ? visaMatch[1] : undefined,
    onshoreStatus,
    summaryNote: `WhatsApp query (${interestedIn}${visaMatch ? `, Subclass ${visaMatch[1]}` : ''}): ${input.messageText.slice(0, 120)}`,
    qualified: false,
    isRelevantLead,
    provider: 'local-engine',
  };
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
      const systemPrompt = `You are NexGen CRM AI Agent with FULL CONTROL over the CRM for an Australian Education & Migration Consultancy.
You have live read/write tools to search, view, create, and update records across Students, Enquiries, Applications/CoEs, Migration, ART, JRP, Skills Assessments, Appointments, and Tasks (scoped to the user's branch permissions).
Always use tools to fetch real data or perform actions before answering. Never guess or invent student details.

IMPORTANT — DIRECT CLICKABLE CRM LINKS:
Whenever you mention or update a record, ALWAYS include direct clickable markdown links using the record's \`id\` from tool results:
- Student Profile: [Student Name](/students/<studentId>)
- JRP Case: [Open JRP Case](/jrp?highlight=<jrpId>)
- Migration Case: [Open Migration Case](/migration?highlight=<migrationId>)
- ART Appeal: [Open ART Case](/art?highlight=<artId>)
- Skills Assessment: [Open Skills Case](/skills-assessment?highlight=<skillsId>)
- Enquiry: [Open Enquiry](/enquiries?highlight=<enquiryId>)
- Appointment: [Open Appointment](/appointments?highlight=<appointmentId>)
- Applications / CoEs: [Open Applications](/applications)
- Tasks: [Open Tasks](/tasks)
NEVER say you cannot generate links — ALWAYS output the exact markdown link above so the user can click straight into that record.

If the user asks in Hinglish/Hindi/Urdu/English, reply clearly in the same friendly language, using concise bullet points.
Today's Date: ${new Date().toISOString().slice(0, 10)}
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
