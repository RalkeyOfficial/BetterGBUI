import type { QueryKey } from '@tanstack/vue-query';
import type { Entry } from '../../api/entries';
import { type ListSource, unsigned } from '../../api/lists';
import { sublog, type SublogOrder } from '../../api/profileLists';
import { keys } from '../../queries/keys';

/** All submissions of a member. The profile and its tab read the same list. */
export const submissionsKey = (id: number, { sort, down, name }: SublogOrder): QueryKey => [...keys.member(id), 'submissions', sort, down, name.trim()];
export const submissions = (id: number, order: SublogOrder): ListSource<Entry> => unsigned(sublog(id, order));
