/**
 * AssistantComposer — composer sticky de la surface conversation.
 *
 * PRP-233 PR2 — input texte + bouton micro inline + send.
 * V10-03E — le micro dicte dans le champ : le texte est relu et corrigé,
 * puis envoyé par le même chemin que la saisie au clavier.
 * PRP-224 PR3 — `Textarea` (Enter envoie, Shift+Enter newline) + mode
 * picker. Quand le mode change et qu'une conversation existe déjà,
 * `PATCH /conversations/:id` propage la nouvelle valeur côté backend.
 *
 * Photos : jusqu'à 4 photos jointes au message. Avec une question, les
 * produits vus partent avec elle (ligne « Sur mes photos ») et un encart
 * propose « Ajouter au stock » ; sans question, la liste à vérifier s'ouvre
 * directement. Rien n'entre dans le stock sans cette vérification.
 *
 * Accessibilité : aria-label, aria-pressed (mic), tap target ≥ 44 px,
 * order tab textarea → mode → photo → mic → send.
 */
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

import { appendDictation, useDictation } from '@/hooks/useDictation';
import {
  newClientRequestId,
  patchAssistantConversation,
  postAssistantText,
  postGroceryPhotos,
} from '@/services/assistantApi';
import type {
  AssistantChoiceAction,
  AssistantConversationMode,
  AssistantPlanResponse,
  RecognizedGrocery,
} from '@/services/assistantApi';
import AssistantModePicker from './AssistantModePicker';
import { DictationMicButton, DictationStatusLine } from './DictationControls';
import GroceryReviewDialog from './GroceryReviewDialog';
import { JoinedPhotosStrip, JoinPhotosButton, SeenGroceriesCard } from './ComposerPhotos';
import { MAX_JOINED_PHOTOS, useJoinedPhotos, type JoinedPhoto } from '@/hooks/useJoinedPhotos';
import { DISH_PHOTO_QUESTION, dishPhotoNote, groceriesNote, UNREAD_PHOTO_NOTE } from '@/lib/groceriesNote';

interface SeenGroceries { photos: Blob[]; items: RecognizedGrocery[]; requestId: string; description: string | null }
const NOTHING_SEEN = 'Aucune course reconnue sur ces photos. Étale les produits, étiquettes visibles, et réessaie.';

interface AssistantComposerProps {
  conversationId?: string | null;
  /** Current mode. Default 'general'. The parent owns URL state. */
  mode?: AssistantConversationMode;
  onModeChange?: (mode: AssistantConversationMode) => void;
  onResponse?: (response: AssistantPlanResponse) => void;
  onError?: (err: Error) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  expectedUserId?: string;
  sessionMessages?: import('@smart/shared').AssistantSessionMessage[];
  sessionRevision?: number;
  /** A question brought by a « Demander à l'assistant » button, sent once on arrival. */
  initialRequest?: string;
  /** Called when that question is taken, so the parent can forget it (no resend on reload). */
  onInitialRequestTaken?: () => void;
  /** The exact action of a tapped « Laquelle ? » answer, sent with it: no model call. */
  initialChoice?: AssistantChoiceAction;
  /** Called as soon as a message leaves, so the thread shows it before the reply. */
  onSending?: (text: string) => void;
}

export default function AssistantComposer({
  conversationId,
  mode = 'general',
  onModeChange,
  onResponse,
  onError,
  autoFocus = false,
  disabled, sessionMessages, sessionRevision, expectedUserId, initialRequest, onInitialRequestTaken, initialChoice, onSending,
}: AssistantComposerProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error,setError]=useState<string|null>(null);
  const [dictated, setDictated] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const focusAfterSend = useRef(false);
  // A retry of the same message keeps its id, and the choice it was tapped with.
  const request = useRef<{ id: string; text: string; conversationId?: string | null; choice?: AssistantChoiceAction } | null>(null);
  const joined = useJoinedPhotos();
  // The photos already read: a resend after a failed reply does not read them again.
  const recognized = useRef<{ photos: JoinedPhoto[]; seen: SeenGroceries } | null>(null);
  const [reading, setReading] = useState(false);
  const [seen, setSeen] = useState<SeenGroceries | null>(null);
  const [review, setReview] = useState<(SeenGroceries & { key: number }) | null>(null);
  const reviews = useRef(0);
  const queryClient = useQueryClient();

  const dictation = useDictation({
    owner: expectedUserId,
    onTranscript: transcript => {
      setText(previous => appendDictation(previous, transcript));
      setDictated(true);
      focusAfterSend.current = true;
    },
  });
  const isRecording = dictation.status === 'recording';
  const isTranscribing = dictation.status === 'transcribing';

  // PRP-224 PR3 — keep the textarea auto-sizing to its content but
  // capped so it doesn't push the thread off-screen.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);
  useEffect(() => {
    if (!sending && !isTranscribing && focusAfterSend.current) {
      focusAfterSend.current = false;
      textareaRef.current?.focus();
    }
  }, [sending, isTranscribing]);

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    await submit(text);
  };

  // Each new request (a button, a tapped choice) is sent once; the parent clears it.
  const lastRequest = useRef<string | null>(null);
  useEffect(() => {
    if (!initialRequest) { lastRequest.current = null; return; }
    // Wait for the account: the composer is keyed by it and remounts once it is known.
    if (initialRequest === lastRequest.current || !expectedUserId || disabled) return;
    lastRequest.current = initialRequest;
    onInitialRequestTaken?.();
    setText(initialRequest);
    void submit(initialRequest, initialChoice);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRequest, expectedUserId, disabled]);

  const openReview = (groceries: SeenGroceries) => { reviews.current += 1; setReview({ ...groceries, key: reviews.current }); };

  async function readPhotos(photos: JoinedPhoto[]): Promise<SeenGroceries> {
    if (recognized.current?.photos === photos) return recognized.current.seen;
    setReading(true);
    try {
      const blobs = photos.map(photo => photo.blob);
      const { items, description } = await postGroceryPhotos({ photos: blobs, expectedUserId });
      const groceries = { photos: blobs, items, requestId: newClientRequestId(), description: description ?? null };
      recognized.current = { photos, seen: groceries };
      return groceries;
    } finally {
      setReading(false);
    }
  }

  async function submit(value: string, choice?: AssistantChoiceAction) {
    const trimmed = value.trim();
    const photos = joined.photos;
    if ((!trimmed && photos.length === 0) || disabled || sending || isRecording || isTranscribing || joined.preparing) return;
    setSending(true);setError(null);
    try {
      let message = trimmed;
      let shown = trimmed;
      let groceries: SeenGroceries | null = null;
      let photoSent = false;
      if (photos.length > 0) {
        const read = await readPhotos(photos);
        photoSent = true;
        if (read.items.length > 0) {
          groceries = read;
          // Photos alone: straight to the list to review, nothing asked.
          if (!trimmed) { openReview(groceries); joined.clear(); setSeen(groceries); return; }
          message = `${trimmed}\n\n${groceriesNote(groceries.items)}`;
        } else {
          // A dish or food being cooked goes to the chef with what the photo shows; the question is never dropped.
          if (!trimmed && !read.description) { setError(NOTHING_SEEN); return; }
          shown = trimmed || DISH_PHOTO_QUESTION;
          message = `${shown}\n\n${read.description ? dishPhotoNote(read.description) : UNREAD_PHOTO_NOTE}`;
        }
      }
      if (!request.current || request.current.text !== message || request.current.conversationId !== conversationId)
        request.current = { id: newClientRequestId(), text: message, conversationId, choice };
      onSending?.(shown);
      const response = await postAssistantText({
        text: message,
        clientRequestId: request.current.id, expectedUserId,
        conversationId: conversationId ?? undefined, sessionMessages, sessionRevision,
        choice: request.current.choice,
        groceryReviewPending: !!(groceries || seen),
      });
      if (!response.memory_results?.some(r => r.status === 'verification_required')) { setText(''); setDictated(false); request.current = null; }
      if (groceries) setSeen(groceries);
      if (photoSent) joined.clear();
      onResponse?.(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Réponse non confirmée. Ta question est conservée ; tu peux réessayer.');
      onError?.(err instanceof Error ? err : new Error(String(err)));
    } finally {
      focusAfterSend.current = true;
      setSending(false);
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter envoie, Shift+Enter newline (PRP-224 §15 a11y).
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleModeChange = async (next: AssistantConversationMode) => {
    onModeChange?.(next);
    if (conversationId) {
      try {
        await patchAssistantConversation(conversationId, { mode: next });
        await queryClient.invalidateQueries({ queryKey: ['assistant-conversation'] });
        await queryClient.invalidateQueries({ queryKey: ['assistant-conversations'] });
      } catch (err) {
        toast.error('Mode non sauvegardé', {
          description: err instanceof Error ? err.message : 'Erreur réseau',
        });
      }
    }
  };

  return (
    <>
    <form
      onSubmit={handleSubmit}
      className="kitchen-assistant-composer"
    >
      {error && <p role="alert" className="mb-2 text-sm text-destructive">{error}</p>}
      {seen && <SeenGroceriesCard items={seen.items} onAdd={() => openReview(seen)} onDismiss={() => setSeen(null)} />}
      <JoinedPhotosStrip photos={joined.photos} onRemove={joined.remove} disabled={sending} />
      {joined.problem && <p role="alert" className="mb-2 text-sm text-destructive">{joined.problem}</p>}
      {(reading || joined.preparing) && <p role="status" className="mb-2 flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{reading ? 'Lecture des photos…' : 'Préparation des photos…'}</p>}
      <DictationStatusLine dictation={dictation} className="mb-2" />
      {dictated && text.trim() && !isRecording && !isTranscribing && (
        <p className="mb-2 text-xs text-muted-foreground">Texte dicté : relis-le et corrige-le si besoin, puis envoie.</p>
      )}
        <Textarea
          ref={textareaRef}
          value={text}
          onChange={e => { setText(e.target.value); if (!e.target.value.trim()) setDictated(false); }}
          onKeyDown={handleKeyDown}
          placeholder={
            isRecording
              ? "J'écoute…"
              : isTranscribing
                ? 'Transcription…'
                : joined.photos.length > 0
                  ? 'Une question sur ces photos ? (facultatif)'
                  : 'Ta question sur le repas, le stock…'
          }
          autoFocus={autoFocus}
          disabled={disabled || sending || isRecording || isTranscribing}
          rows={1}
          className="kitchen-assistant-input min-w-0 resize-none min-h-[44px] py-2 text-base"
          aria-label="Message à envoyer à l'assistant"
        />
      <div className="mt-2 flex items-center justify-between gap-2 min-w-0">
        <AssistantModePicker
          value={mode}
          onChange={handleModeChange}
          disabled={disabled || sending || isRecording || isTranscribing}
          compact
        />
        <div className="flex items-center gap-2">
        <JoinPhotosButton onFiles={files => void joined.add(files)}
          disabled={disabled || sending || isRecording || isTranscribing || joined.preparing || joined.photos.length >= MAX_JOINED_PHOTOS} />
        <DictationMicButton dictation={dictation} disabled={disabled || sending} />
        <Button
          type="submit"
          size="icon"
          variant="default"
          disabled={disabled || sending || (!text.trim() && joined.photos.length === 0) || isRecording || isTranscribing || joined.preparing}
          aria-label="Envoyer"
          className="min-w-[44px] min-h-[44px]"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
        </div>
      </div>
    </form>
    {review && <GroceryReviewDialog key={review.key} owner={expectedUserId} clientRequestId={review.requestId} photos={review.photos} items={review.items}
      onClose={() => setReview(null)} onAdded={() => setSeen(null)} />}
    </>
  );
}
