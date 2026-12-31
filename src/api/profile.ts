import { isGameBanana } from '../origin';
import { apiGet, pageGet } from './client';
import { type Member, toMember } from './people';

export interface Profile extends Member {}

export function toProfile(record: any): Profile {
  return toMember(record)!;
}

export const loadProfile = async (id: number): Promise<Profile> => toProfile(await apiGet(`Member/${id}/ProfilePage`));

/** The address of the style a member made for their profile, or nothing. */
export async function loadStyleAddress(id: number): Promise<string> {
  const address = (await apiGet<any>(`Member/UiConfig?_sUrl=${encodeURIComponent(`/members/${id}`)}`))?._sUberstyleUrl;
  return isGameBanana(address) ? address : '';
}

/** What only GameBanana's own page of a member says. */
export interface MemberPage {
  /** GameBanana's own style files, which the styles of members build on. */
  css: string[];
}

export async function loadMemberPage(id: number): Promise<MemberPage> {
  const page = new DOMParser().parseFromString(await pageGet(`members/${id}`), 'text/html');
  const css = [...page.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.getAttribute('href') ?? '');
  return { css: css.filter(isGameBanana) };
}
