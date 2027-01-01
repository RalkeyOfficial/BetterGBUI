import type { QueryKey } from '@tanstack/vue-query';

/** The names of what we load. What belongs to something starts with its key, such as `[...keys.member(5), 'likes']`. */
export const keys = {
  account: ['account'],
  config: (path: string) => ['config', path],
  staff: ['staff'],
  withheld: ['withheld'],
  portal: (member: number) => ['portal', member],
  menu: (name: string) => ['menu', name],
  post: (model: string, id: number) => ['post', model, id],
  /** Those below a post or on a profile. */
  comments: (model: string, id: number) => ['comments', model, id],
  replies: (comment: number) => ['replies', comment],
  member: (id: number) => ['member', id],
  /** A studio or club. */
  guild: (model: string, id: number) => ['guild', model, id],
  game: (id: number) => ['game', id],
  /** Whatever this kind of thing is. */
  of: (model: string, id: number): QueryKey => (model === 'Member' ? keys.member(id) : model === 'Game' ? keys.game(id) : model === 'Studio' || model === 'Club' ? keys.guild(model, id) : keys.post(model, id)),
  file: (id: number) => ['file', id],
  /** What hardly ever changes and is the same for everyone. It stays for as long as the page is open. */
  kept: (name: string, ...of: (string | number | boolean)[]) => ['kept', name, ...of],
  /** Lists over all of GameBanana. */
  feed: (name: string) => ['feed', name],
  search: ['search'],
} as const;
