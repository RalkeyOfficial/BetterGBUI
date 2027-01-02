import { onScopeDispose, shallowReactive, watch } from 'vue';
import type { UploadLimits } from '../../form/copy';
import { sendFile, sendPicture } from '../../form/upload';
import type { Uploaded } from '../../form/write';

type Kind = 'picture' | 'file';
/** `part` goes from 0 to 1. */
export type UploadState = { at: 'waiting' } | { at: 'busy'; part: number } | { at: 'done' } | { at: 'failed'; why: string };

interface Upload {
  kind: Kind;
  file: File;
  control: AbortController;
  /** Writes what GameBanana gave for it under an id. */
  put?: (done: Uploaded, id: string) => void;
  /** When the form was opened that it was uploaded with. */
  opened?: number;
}

const HALF_HOUR = 30 * 60_000;
/** Whether GameBanana can have forgotten what it gave with a form that was opened then. */
export const isStale = (opened: number): boolean => Date.now() - opened > HALF_HOUR;

/**
 * Uploads in the background, pictures and files each one at a time and in the order they were added.
 * They wait until `limits` gives those of GameBanana's form. Leaving the page stops them.
 * `freshen` opens that form anew when it is stale. It gives when the one that is there was opened, or rejects with a sentence.
 */
export function useUploads(limits: () => { pictures: UploadLimits; files: UploadLimits } | null, freshen: () => Promise<number>): {
  /** Another file with the same id takes the place of the one before it. */
  add(kind: Kind, id: string, file: File): void;
  remove(id: string): void;
  again(id: string): void;
  /** Uploads those that are done once more when their form is stale. */
  renew(kind: Kind): void;
  stateOf(id: string): UploadState;
  /** Resolves when all of these are done, and rejects when one failed or is not there. */
  settle(ids: string[]): Promise<Uploaded>;
} {
  const uploads = new Map<string, Upload>();
  const states = shallowReactive(new Map<string, UploadState>());
  const running: Partial<Record<Kind, Upload>> = {};
  const waiting = new Set<() => void>();

  function set(id: string, state: UploadState) {
    states.set(id, state);
    waiting.forEach((check) => check());
  }

  async function send({ kind, file, control }: Upload, token: string, on: (part: number) => void): Promise<Upload['put']> {
    if (kind === 'picture') {
      const { ticket } = await sendPicture(file, token, control.signal);
      return (done, id) => done.pictures.set(id, { ticket });
    }
    const { row, receipt } = await sendFile(file, token, control.signal, on);
    return (done, id) => done.files.set(id, { row, receipt });
  }

  async function next(kind: Kind) {
    if (!limits() || running[kind]) return;
    const [id, upload] = [...uploads].find(([one, { kind: its }]) => its === kind && states.get(one)!.at === 'waiting') ?? [];
    if (!id || !upload) return;
    running[kind] = upload;
    set(id, { at: 'busy', part: 0 });
    const isLeft = () => running[kind] !== upload;
    const fail = (error: Error): UploadState => ({ at: 'failed', why: error.message });
    const opened = await freshen().catch((error: Error) => {
      if (isLeft()) return;
      // The others wait for the form, or until someone tries this one again.
      delete running[kind];
      set(id, fail(error));
    });
    if (!opened || isLeft()) return;
    const given = limits()!;
    let state: UploadState;
    try {
      upload.put = await send(upload, (kind === 'picture' ? given.pictures : given.files).token, (part) => isLeft() || set(id, { at: 'busy', part }));
      upload.opened = opened;
      state = { at: 'done' };
    } catch (error) {
      state = fail(error as Error);
    }
    if (isLeft()) return;
    delete running[kind];
    set(id, state);
    void next(kind);
  }

  function remove(id: string) {
    const upload = uploads.get(id);
    if (!upload) return;
    uploads.delete(id);
    states.delete(id);
    waiting.forEach((check) => check());
    if (running[upload.kind] === upload) {
      delete running[upload.kind];
      upload.control.abort();
    }
    void next(upload.kind);
  }

  function add(kind: Kind, id: string, file: File) {
    remove(id);
    uploads.set(id, { kind, file, control: new AbortController() });
    set(id, { at: 'waiting' });
    void next(kind);
  }

  function again(id: string) {
    if (states.get(id)?.at !== 'failed') return;
    set(id, { at: 'waiting' });
    void next(uploads.get(id)!.kind);
  }

  function renew(kind: Kind) {
    for (const [id, one] of uploads) if (one.kind === kind && states.get(id)!.at === 'done' && isStale(one.opened!)) set(id, { at: 'waiting' });
    void next(kind);
  }

  const settle = (ids: string[]) =>
    new Promise<Uploaded>((resolve, reject) => {
      function check() {
        for (const id of ids) {
          const state = states.get(id);
          if (!state) return end(() => reject(new Error('Something to upload was removed.')));
          if (state.at === 'failed') return end(() => reject(new Error(`${uploads.get(id)!.file.name} was not uploaded. ${state.why}`)));
        }
        if (ids.some((id) => states.get(id)!.at !== 'done')) return;
        const done: Uploaded = { pictures: new Map(), files: new Map() };
        ids.forEach((id) => uploads.get(id)!.put!(done, id));
        end(() => resolve(done));
      }
      function end(tell: () => void) {
        waiting.delete(check);
        tell();
      }
      waiting.add(check);
      check();
    });

  watch(limits, () => {
    void next('picture');
    void next('file');
  });
  onScopeDispose(() => {
    limits = () => null;
    [...uploads.keys()].forEach(remove);
  });

  return {
    add,
    remove,
    again,
    renew,
    stateOf: (id) => states.get(id) ?? { at: 'waiting' },
    settle,
  };
}
