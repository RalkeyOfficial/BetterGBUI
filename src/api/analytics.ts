import { ApiError, apiGet } from './client';

/** `empty` is on, but without numbers yet. */
export type Analytics = 'on' | 'off' | 'empty';

export async function analyticsOf(model: string, id: number): Promise<Analytics> {
  try {
    await apiGet(`${model}/${id}/AnalyticsPage?_akPeriod=last_7_days`);
    return 'on';
  } catch (error) {
    const code = error instanceof ApiError ? error.code : '';
    if (code === 'ANALYTICS_DISABLED') return 'off';
    if (code === 'ANALYTICS_NOT_RECORDED') return 'empty';
    throw error;
  }
}
