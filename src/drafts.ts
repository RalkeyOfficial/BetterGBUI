/** What someone was filling in, kept in the browser until it is sent. */
export interface Draft<T> {
  /** In seconds. */
  at: number;
  /** It was on its way to GameBanana, and no answer came. */
  sent: boolean;
  value: T;
}

const STORE = 'drafts';
/** One for the whole page, so what is kept later is also written later. */
let opening: Promise<IDBDatabase> | null = null;

function openStore(): Promise<IDBDatabase> {
  return (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('bgbui', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => (opening = null);
      db.onclose = forget;
      // Another tab wants to change or remove it, which waits for this one.
      db.onversionchange = () => {
        db.close();
        forget();
      };
      resolve(db);
    };
  }).catch((error) => {
    opening = null;
    throw error;
  }));
}

async function use<T = unknown>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const work = db.transaction(STORE, mode);
    const request = act(work.objectStore(STORE));
    work.oncomplete = () => resolve(request.result);
    work.onabort = () => reject(work.error);
    // At once, because the tab can close any moment.
    work.commit();
  });
}

/** Each account only gets its own. Never rejects. */
export async function readDraftOf<T>(account: number, place: string): Promise<Draft<T> | null> {
  try {
    return (await use<Draft<T> | undefined>('readonly', (store) => store.get([account, place]))) ?? null;
  } catch {
    return null;
  }
}

/** All places that start with this. The last character is not \uffff, because Chrome refuses a script with that in it. */
const below = (account: number, start: string): IDBKeyRange => IDBKeyRange.bound([account, start], [account, `${start}\ufffd`]);

/** All of an account of which the place starts with this. Rejects when the browser does not give them. */
export async function readDrafts<T>(account: number, start: string): Promise<{ place: string; draft: Draft<T> }[]> {
  let drafts!: IDBRequest<Draft<T>[]>;
  const keys = await use<[account: number, place: string][]>('readonly', (store) => {
    const range = below(account, start);
    drafts = store.getAll(range);
    return store.getAllKeys(range);
  });
  return keys.map(([, place], i) => ({ place, draft: drafts.result[i]! }));
}

/** The same, but nothing when the browser does not give them. Never rejects. */
export const draftsOf = <T>(account: number, start: string): Promise<{ place: string; draft: Draft<T> }[]> => readDrafts<T>(account, start).catch(() => []);

/** Removes the draft of this place and all below it, or nothing at all. False when that failed. */
export async function dropDraft(account: number, place: string): Promise<boolean> {
  try {
    await use('readwrite', (store) => {
      store.delete([account, place]);
      return store.delete(below(account, `${place}/`));
    });
    return true;
  } catch {
    return false;
  }
}

/** Null removes it. False when the browser keeps nothing. */
export async function keepDraft(account: number, place: string, draft: Draft<unknown> | null): Promise<boolean> {
  try {
    await use('readwrite', (store) => (draft ? store.put(draft, [account, place]) : store.delete([account, place])));
    return true;
  } catch {
    return false;
  }
}
