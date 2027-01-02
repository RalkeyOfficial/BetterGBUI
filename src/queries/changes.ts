import type { Query, QueryKey } from '@tanstack/vue-query';
import { queryClient } from './client';
import { keys } from './keys';
import { tellTabs } from './tabs';

/** Has these asked for again the next time they are opened. What is on screen stays as it is, so nothing jumps. */
export async function madeOld(all: QueryKey[]): Promise<void> {
  for (const queryKey of all) {
    await queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
    // An answer that is on its way can be from before the change, and would count as fresh.
    for (const query of queryClient.getQueryCache().findAll({ queryKey, fetchStatus: 'fetching' })) {
      const again = () => query.invalidate();
      query.promise?.then(again, again);
    }
  }
}

/** Asks at once for what is on screen, and marks the rest old. Done when all of it has answered or failed. */
export async function askAgain(all: QueryKey[]): Promise<void> {
  await Promise.all(all.map((queryKey) => queryClient.invalidateQueries({ queryKey, refetchType: 'active' }).catch(() => {})));
}

const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Before someone changes something: asks how it is now, because others can have changed it since, and waits three seconds at most. Tells whether GameBanana answered. */
export async function askFirst(queryKey: QueryKey): Promise<boolean> {
  const answered = await Promise.race([askAgain([queryKey]).then(() => true), later(3_000).then(() => false)]);
  // What is on screen follows a moment later.
  await later(0);
  return answered && !queryClient.getQueryState(queryKey)?.error;
}

/** Asks for this as long as what is known is old, also when nothing shows it. Leaving what shows it cuts a request off, and then it is asked again. Done when it has answered or failed. */
export async function askWhileOld(queryKey: QueryKey): Promise<void> {
  const state = () => queryClient.getQueryState(queryKey);
  while (state()?.isInvalidated && state()!.status === 'success') {
    await queryClient.refetchQueries({ queryKey, exact: true }, { cancelRefetch: false });
    await later(0);
  }
}

/** For when someone else turns out to be visiting. Nothing of the previous one is left for the next page. */
export async function forgetOthers(): Promise<void> {
  const personal = (query: Query) => query.queryKey[0] !== 'kept' && query.queryKey[0] !== keys.account[0];
  queryClient.removeQueries({ type: 'inactive', predicate: personal });
  await madeOld(queryClient.getQueryCache().findAll({ predicate: personal }).map((query) => query.queryKey));
}

/** Puts this in the place of what was loaded. Only a part of it changed, so the rest does not count as newer. */
export function put<T>(query: Query<T>, data: T): void {
  const { dataUpdatedAt, isInvalidated } = query.state;
  queryClient.setQueryData(query.queryKey, data, { updatedAt: dataUpdatedAt });
  if (isInvalidated) query.invalidate();
}

/** Changes what was loaded, if it was. A refresh from before the change may not undo it. */
export async function write<T>(queryKey: QueryKey, change: (old: T) => T): Promise<void> {
  const query = queryClient.getQueryCache().find<T>({ queryKey });
  if (query?.state.data === undefined) return;
  await queryClient.cancelQueries({ queryKey, exact: true });
  if (query.state.data === undefined) return;
  put(query, change(query.state.data));
  tellTabs([queryKey]);
}

const part = (of: QueryKey, ...names: string[]): QueryKey[] => names.map((name) => [...of, name]);

/** A post also says how the visitor stands with its author. */
const POSTS: QueryKey = ['post'];

/** What else shows something that a visitor (`me`) just changed. */
export const after = {
  like: (model: string, id: number, me: number) => [...part(keys.post(model, id), 'likes'), ...part(keys.member(me), 'likes')],
  follow: (model: string, id: number, me: number): QueryKey[] => [
    ...part(keys.of(model, id), 'subscribers'),
    ...part(keys.member(me), 'subscriptions'),
    ...(model === 'Game' ? [keys.account, keys.feed('home')] : []),
    ...(model === 'Member' ? [...part(keys.member(id), 'profile'), POSTS] : []),
  ],
  buddy: (them: number, me: number): QueryKey[] => [...[them, me].flatMap((id) => part(keys.member(id), 'profile', 'buddies', 'requests')), POSTS],
  points: (them: number, me: number): QueryKey[] => [keys.account, ...part(keys.member(them), 'profile'), ...part(keys.member(me), 'profile')],
  thank: (model: string, id: number, by: number, me: number): QueryKey[] => [...part(keys.post(model, id), 'thankers'), ...part(keys.member(me), 'thankedsubs'), ...after.points(by, me)],
  comment: (model: string, id: number): QueryKey[] => [keys.comments(model, id), ['replies'], keys.feed('replies')],
  part: (model: string, id: number, name: string) => part(keys.post(model, id), name),
  vote: (model: string, id: number, me: number) => [...part(keys.post(model, id), 'votes'), ...part(keys.member(me), model === 'Poll' ? 'votedpolls' : 'ratedideas')],
  /** A new post. Every list of its game counts, because one can hold all kinds. */
  posted: (model: string, game: number | null, member: number): QueryKey[] => [
    [...keys.feed('section'), { model }],
    keys.member(member),
    ...(game === null ? [] : [[...keys.feed('section'), { game }], keys.game(game)]),
  ],
  subscriber: (them: number, me: number): QueryKey[] => [...part(keys.member(me), 'profile', 'subscribers'), keys.member(them)],
  guild: (model: string, id: number, me: number) => [...part(keys.guild(model, id), 'profile', 'members'), ...part(keys.member(me), 'profile', 'studios', 'clubs')],
};
