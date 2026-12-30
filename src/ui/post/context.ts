import { computed, type ComputedRef, inject, type InjectionKey, type Ref } from 'vue';
import type { Post, Rights } from '../../api/post';
import { sectionOf } from '../../nav/sections';
import { account } from '../account';

export interface PostContext {
  /** Changes when the visitor does something with it. */
  post: Post;
  /** What the visitor may do. Null until it is known, and for guests. */
  rights: Ref<Rights | null>;
}
export const POST: InjectionKey<PostContext> = Symbol('post');
export const usePost = (): PostContext => inject(POST)!;

/** What this kind of post is called in a sentence, as in "this mod". */
export const kindOf = (model: string): string => {
  const { one } = sectionOf(model);
  return one === 'WiP' ? one : model === 'News' ? 'news' : one.toLowerCase();
};

/** Whether to offer something. GameBanana has the last word, so what is not known yet is offered. */
export const may = (rights: Rights | null, right: string): boolean => !isMember.value || !rights || rights[right] === true;

/** Whether GameBanana says that one of these is allowed. */
export const has = (rights: Rights | null, ...any: string[]): boolean => any.some((right) => rights?.[right] === true);

export const isMember: ComputedRef<boolean> = computed(() => account.value?.loggedIn === true);

/** These have votes or scores instead. */
export const WITHOUT_LIKES = ['Poll', 'Idea', 'Review'];

const AUTHORS: Record<string, string> = { Question: 'Asker', Request: 'Requester', Jam: 'Jam boss', Review: 'Reviewer', News: 'Reporter' };
export const authorWord = (model: string): string => AUTHORS[model] ?? 'Author';
