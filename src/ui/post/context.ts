import { computed, type ComputedRef, inject, type InjectionKey, type Ref } from 'vue';
import type { Member } from '../../api/people';
import type { Post, Rights } from '../../api/post';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { account } from '../account';

export interface PostContext {
  /** Follows what is remembered of it, so also a refresh. */
  post: Readonly<Post>;
  /** For when the visitor did something with it. */
  change(patch: Partial<Post>): void;
  /** What the visitor may do. Null until it is known, and for guests. */
  rights: Ref<Rights | null>;
}
export const POST: InjectionKey<PostContext> = Symbol('post');
export const usePost = (): PostContext => inject(POST)!;

/** What comments are about: a post, or a page of a member, studio or club. */
export interface Talk {
  model: string;
  id: number;
  /** How many there are. For what is not a post the list of comments tells it. */
  comments: number;
  commentsMode: Post['commentsMode'];
  asks: string;
  by: Member | null;
}
export interface TalkContext {
  talk: Readonly<Talk>;
  change(patch: { comments: number }): void;
  rights: Ref<Rights | null>;
}
export const TALK: InjectionKey<TalkContext> = Symbol('talk');
export function useTalk(): TalkContext {
  const own = inject(TALK, null);
  if (own) return own;
  const { post, change, rights } = usePost();
  return { talk: post, change, rights };
}

/** Whether these are the comments of a member, studio or club, where less is known than of a post. */
export const isPage = (model: string): boolean => ['Member', 'Studio', 'Club'].includes(model);

/** What this kind of post is called in a sentence, as in "this mod". */
export const kindOf = (model: string): string => {
  const { one } = sectionOf(model);
  return one === 'WiP' ? one : model === 'News' ? 'news' : one.toLowerCase();
};

/** GameBanana's own page to edit a post. */
export const editPage = ({ model, id }: { model: string; id: number }): string => gb(`/${sectionOf(model).slug}/edit/${id}`);

/** Whether to offer something. GameBanana has the last word, so what is not known yet is offered. */
export const may = (rights: Rights | null, right: string): boolean => !isMember.value || !rights || rights[right] === true;

/** Whether GameBanana says that one of these is allowed. */
export const has = (rights: Rights | null, ...any: string[]): boolean => any.some((right) => rights?.[right] === true);

export const isMember: ComputedRef<boolean> = computed(() => account.value?.loggedIn === true);

/** These have votes or scores instead. */
export const WITHOUT_LIKES = ['Poll', 'Idea', 'Review'];

const AUTHORS: Record<string, string> = { Question: 'Asker', Request: 'Requester', Jam: 'Jam boss', Review: 'Reviewer', News: 'Reporter', Member: 'This member', Studio: 'Owner', Club: 'Owner' };
export const authorWord = (model: string): string => AUTHORS[model] ?? 'Author';
