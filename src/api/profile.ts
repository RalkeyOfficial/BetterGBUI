import { apiGet } from './client';
import { type Member, toMember } from './people';

export interface Profile extends Member {}

export function toProfile(record: any): Profile {
  return toMember(record)!;
}

export const loadProfile = async (id: number): Promise<Profile> => toProfile(await apiGet(`Member/${id}/ProfilePage`));
