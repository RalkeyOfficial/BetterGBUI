import type { GuildModel } from '../mode';
import { gb, isGameBanana } from '../origin';
import { ApiError, apiGet } from './client';
import { count, text } from './entries';
import type { SettingsPortal } from './types';

export interface GuildSetting {
  title: string;
  about: string;
  url: string;
  /** Nothing is filled in there. */
  unset: boolean;
  count: number;
}
export interface GuildPortal {
  groups: { name: string; items: GuildSetting[] }[];
}

const addressOf = (value: unknown): string => {
  const url = typeof value === 'string' && value && URL.canParse(value, gb('/')) ? new URL(value, gb('/')).href : '';
  return isGameBanana(url) ? url : '';
};

function toSetting(record: any): GuildSetting[] {
  const title = text(record?._sTitle);
  const url = addressOf(record?._sUrl);
  return title && url ? [{ title, about: text(record._sDescription), url, unset: record._bIsBlank === true, count: count(record._nCount) }] : [];
}

/** What leaders can change, or why this visitor cannot. */
export async function loadGuildPortal(model: GuildModel, id: number, signal?: AbortSignal): Promise<GuildPortal | { refused: string }> {
  const path = `${model}/${id}/SettingsPortal`;
  try {
    const info = await apiGet<any>(`${path}?info`, { signal });
    if (info?._bAccessIsGranted !== true) return { refused: '' };
    const portal = await apiGet<Partial<SettingsPortal>>(path, { signal });
    const all = portal?._aCategories;
    if (!all || typeof all !== 'object') throw new ApiError('shape');
    const groups = Object.entries<unknown>(all)
      // A list has numbers for names.
      .map(([name, items]) => ({ name: /^\d+$/.test(name) ? '' : text(name), items: Object.values<any>(items && typeof items === 'object' ? items : {}).flatMap(toSetting) }))
      .filter(({ items }) => items.length);
    if (!groups.length) throw new ApiError('shape');
    return { groups };
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'http' && error.status! < 500 && error.reason) return { refused: error.reason };
    throw error;
  }
}
