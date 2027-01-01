import { shallowReactive } from 'vue';
import type { Said } from '../../api/writing';

const PREFIX = 'bgbui.draft.';

/** The drafts that are being sent. They stay until GameBanana has answered, also when their editor is gone. */
export const sending = shallowReactive(new Set<string>());

/** With `sent`, the text that went to GameBanana without an answer, and when. */
export type Draft = Said & { sent?: { text: string; at: number } | null };

/** What someone was writing, kept until the tab closes. */
export function readDraft(key: string): Draft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? 'null');
    return typeof draft?.text === 'string' && Array.isArray(draft.pictures) ? draft : null;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: Draft | null): void {
  try {
    if (draft?.text || draft?.pictures.length) sessionStorage.setItem(PREFIX + key, JSON.stringify(draft));
    else sessionStorage.removeItem(PREFIX + key);
  } catch {
    // Without room for it, the text is still on screen.
  }
}
