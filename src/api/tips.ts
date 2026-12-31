import { apiGet, apiSend } from './client';
import { count, nameFrom } from './entries';

/** Advice from a moderator, which only the owner of a post gets to see. */
export interface Tip {
  id: number;
  /** HTML. */
  text: string;
  done: boolean;
  by: string;
}

/** The kinds of posts that can get tips. */
export const WITH_TIPS = ['Mod', 'Wip', 'Question', 'Tutorial'];

export async function loadTips(model: string, id: number, signal?: AbortSignal): Promise<Tip[]> {
  const records = (await apiGet<any>(`${model}/${id}/Tips`, { signal }))?._aRecords;
  return (Array.isArray(records) ? records : [])
    .filter((tip) => tip?._idRow && typeof tip._sText === 'string')
    .map((tip) => ({ id: count(tip._idRow), text: tip._sText, done: tip._bIsComplete === true, by: nameFrom(tip._aSuggestor?._sName) }));
}

/** Tells whether it is done now, if GameBanana says so. */
export async function toggleTip(id: number): Promise<boolean | null> {
  return (await apiSend<any>('PATCH', `Tip/${id}/Toggle`))?._bIsComplete ?? null;
}

export const removeTip = (id: number): Promise<unknown> => apiSend('DELETE', `Tip/${id}`);
