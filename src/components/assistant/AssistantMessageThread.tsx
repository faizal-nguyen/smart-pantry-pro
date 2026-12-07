/**
 * AssistantMessageThread — fil messages d'une conversation.
 *
 * PRP-233 PR2 — render user/assistant/tool messages avec leur audio
 * transcript optionnel. Layout : user à droite, assistant à gauche,
 * tool/system discrets. Cards d'actions inline si action_log_ids
 * remonte un mapping (déferré PR4+, V1 affiche juste les ids count).
 */
import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { MessageCircle, User as UserIcon, Cog, BookmarkPlus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { AssistantMessage } from '@/services/assistantApi';
import AssistantRecipeProposals from './AssistantRecipeProposals';
import AddChefIdeaDialog, { type ChefIdeaSlot } from './AddChefIdeaDialog';
import {AssistantText} from './AssistantText';
import { formatTime, planHeadings, planWeekdayOf, type PlanHeading } from '@smart/shared';

/**
 * PRP-239 PR4 §10.4 — split a chef synthesis text on the off-DB header.
 * Returns { db, offDb }. When the header isn't present, the whole text
 * lands in `db` and `offDb` is null. Detection is case-insensitive
 * + accent-insensitive, and matches the exact phrase the chef system
 * prompt instructs the LLM to use.
 */
function splitChefSections(text: string): { db: string; offDb: string | null } {
  // The title may come bold, with a French space before its colon (« … bibliothèque :** »).
  const headerRegex = /(?:^|\n)\s*[*#-]*\s*Id[eé]es?\s+chef\s+hors\s+biblioth[eè]que(?:[ \t]*[*:.])*[ \t]*\n?/i;
  const match = headerRegex.exec(text);
  if (!match) return { db: text, offDb: null };
  const db = text.slice(0, match.index).trimEnd();
  const offDb = text.slice(match.index + match[0].length).trim();
  if (!offDb) return { db: text, offDb: null };
  return { db, offDb };
}

/** The slots a week plan was asked for (VoiceAgentService, PRP V11-07): they date each idea. */
function weekPlanSlots(metadata: Record<string, unknown> | undefined): Array<{ date: string; meal_type: 'lunch' | 'dinner' }> {
  const slots = metadata?.week_plan_slots;
  if (!Array.isArray(slots)) return [];
  return slots.filter((slot): slot is { date: string; meal_type: 'lunch' | 'dinner' } =>
    !!slot && typeof slot.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(slot.date) && (slot.meal_type === 'lunch' || slot.meal_type === 'dinner'));
}

function slotOf(heading: PlanHeading, slots: ReturnType<typeof weekPlanSlots>): ChefIdeaSlot | undefined {
  const slot = slots.find(candidate => candidate.meal_type === heading.meal_type && planWeekdayOf(candidate.date) === heading.weekday);
  return slot && { ...slot, label: `${heading.weekday} ${heading.meal_type === 'lunch' ? 'midi' : 'soir'}` };
}

/**
 * PRP V11-07 — a week plan written by the chef: each idea outside the library gets its own
 * « Ajouter à mes recettes », prefilled from its block and, when its slot is known, offered for the menu.
 */
function WeekPlanContent({ content, ideas, slots, conversationId }: {
  content: string;
  ideas: PlanHeading[];
  slots: ReturnType<typeof weekPlanSlots>;
  conversationId?: string;
}): React.ReactElement {
  const [opened, setOpened] = useState<number | null>(null);
  const idea = opened === null ? null : ideas[opened];
  return (
    <>
      {ideas.map((heading, index) => {
        const before = content.slice(index === 0 ? 0 : ideas[index - 1].end, heading.end).trim();
        return (
          <div key={heading.start} className="space-y-2">
            {before && <p className="whitespace-pre-wrap text-sm"><AssistantText text={before}/></p>}
            <Button type="button" variant="outline" size="sm" className="min-h-11 text-sm" aria-label={`Ajouter « ${heading.dish} » à mes recettes`} onClick={() => setOpened(index)}>
              <BookmarkPlus className="h-3 w-3 mr-1" />
              Ajouter à mes recettes
            </Button>
          </div>
        );
      })}
      {content.slice(ideas[ideas.length - 1].end).trim() && (
        <p className="mt-2 whitespace-pre-wrap text-sm"><AssistantText text={content.slice(ideas[ideas.length - 1].end).trim()}/></p>
      )}
      <AddChefIdeaDialog
        open={idea !== null}
        onOpenChange={open => { if (!open) setOpened(null); }}
        ideaText={idea ? content.slice(idea.start, idea.end) : ''}
        conversationId={conversationId}
        slot={idea ? slotOf(idea, slots) : undefined}
      />
    </>
  );
}

/**
 * Inner component that renders the chef synthesis. Extracted so it can
 * own the AddChefIdeaDialog `open` state — keeping it close to the
 * off-DB section + button (PR-D wires the conversion CTA here).
 */
function ChefContent({
  content,
  conversationId,
  metadata,
}: {
  content: string;
  conversationId?: string;
  metadata?: Record<string, unknown>;
}): React.ReactElement {
  const ideas = planHeadings(content).filter(heading => heading.is_idea);
  if (ideas.length > 0) return <WeekPlanContent content={content} ideas={ideas} slots={weekPlanSlots(metadata)} conversationId={conversationId} />;
  return <ChefSections content={content} conversationId={conversationId} />;
}

function ChefSections({ content, conversationId }: { content: string; conversationId?: string }): React.ReactElement {
  const { db, offDb } = splitChefSections(content);
  const [dialogOpen, setDialogOpen] = useState(false);

  if (!offDb) {
    return <p className="whitespace-pre-wrap text-sm"><AssistantText text={content}/></p>;
  }
  return (
    <>
      <p className="whitespace-pre-wrap text-sm"><AssistantText text={db}/></p>
      <div className="mt-3 pt-3 border-t border-border/60 space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          Idées chef hors bibliothèque
        </p>
        <p className="whitespace-pre-wrap text-sm opacity-90"><AssistantText text={offDb}/></p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 text-sm"
          onClick={() => setDialogOpen(true)}
        >
          <BookmarkPlus className="h-3 w-3 mr-1" />
          Ajouter à mes recettes
        </Button>
      </div>
      <AddChefIdeaDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        ideaText={offDb}
        conversationId={conversationId}
      />
    </>
  );
}

interface AssistantMessageThreadProps {
  messages: AssistantMessage[];
  isLoading?: boolean;
  /** Shown after the last message and before the scroll marker, so it stays in view (actions to confirm). */
  footer?: React.ReactNode;
}

function MessageBubble({ msg }: { msg: AssistantMessage }) {
  const isUser = msg.role === 'user';
  const isAssistant = msg.role === 'assistant';
  const isTool = msg.role === 'tool';

  if (isTool || msg.role === 'system') {
    // Discrets pour les rôles non conversationnels.
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground my-1">
        <Cog className="h-3 w-3" aria-hidden="true" />
        <span className="italic">{msg.content}</span>
      </div>
    );
  }

  return (
    <div className="my-3">
      <div
        className={cn(
          'flex gap-2',
          isUser ? 'justify-end' : 'justify-start',
        )}
      >
        {isAssistant && (
          <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
            <MessageCircle className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
        )}
        <div
          className={cn(
            'min-w-0 max-w-[80%] break-words rounded-lg px-4 py-2',
            isUser
              ? 'bg-primary text-primary-foreground rounded-tr-sm'
              : 'bg-muted text-foreground rounded-tl-sm',
          )}
        >
          {msg.content_format === 'transcript' && (
            <p className="text-xs italic opacity-70 mb-1">Transcrit depuis l'audio</p>
          )}
          {/* PRP-239 PR4 §10.4 — visual separation of off-DB chef ideas.
              PR-D adds the "Ajouter à mes recettes" CTA on the off-DB
              section so users can convert chef suggestions into real
              library entries via RecipePolicySanitizer + RPC. */}
          {isAssistant && msg.content
            ? <ChefContent content={msg.content} conversationId={msg.conversation_id} metadata={msg.metadata} />
            : <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
          }
          <p
            className={cn(
              'text-[10px] mt-1 opacity-60',
              isUser ? 'text-right' : 'text-left',
            )}
          >
            {formatTime(msg.created_at)}
          </p>
        </div>
        {isUser && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center">
            <UserIcon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>
      {isAssistant && (
        <div className="min-w-0 sm:ml-10">
          <AssistantRecipeProposals metadata={msg.metadata} />
        </div>
      )}
    </div>
  );
}

export default function AssistantMessageThread({
  messages,
  isLoading,
  footer,
}: AssistantMessageThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastMessageId=messages[messages.length-1]?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [lastMessageId]);

  if (isLoading) {
    return (
      <div className="space-y-3 py-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-12 bg-muted animate-pulse rounded-2xl max-w-[60%]" />
        ))}
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p className="text-sm">Démarre la conversation ci-dessous.</p>
      </div>
    );
  }

  return (
    <div className="space-y-1" role="log" aria-live="polite" aria-relevant="additions">
      {messages.map(msg => (
        <MessageBubble key={msg.id} msg={msg} />
      ))}
      {footer}
      <div ref={bottomRef} />
    </div>
  );
}
