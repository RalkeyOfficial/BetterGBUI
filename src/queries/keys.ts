import type { QueryKey } from '@tanstack/vue-query';

/** The names of what we load. What belongs to something starts with its key, such as `[...keys.member(5), 'likes']`. */
export const keys = {
  account: ['account'],
  staff: ['staff'],
  withheld: ['withheld'],
  portal: (member: number) => ['portal', member],
  menu: (name: string) => ['menu', name],
  post: (model: string, id: number) => ['post', model, id],
  /** Those below a post or on a profile. */
  comments: (model: string, id: number) => ['comments', model, id],
  replies: (comment: number) => ['replies', comment],
  member: (id: number) => ['member', id],
  game: (id: number) => ['game', id],
  /** Whatever this kind of thing is. */
  of: (model: string, id: number): QueryKey => (model === 'Member' ? keys.member(id) : model === 'Game' ? keys.game(id) : keys.post(model, id)),
  category: (model: string, id: number) => ['category', model, id],
  /** The orders and filters of a section. */
  config: (model: string) => ['config', model],
  /** Lists over all of GameBanana. */
  feed: (name: string) => ['feed', name],
  search: ['search'],
} as const;
