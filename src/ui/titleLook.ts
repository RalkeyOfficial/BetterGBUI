import type { Look } from '../api/look';
import { readable } from './readable';

/** The borders members can choose, as GameBanana draws them. */
const EDGES: Record<string, (color: string) => string> = {
  Stroke: (c) => ['-1px -1px', '1px -1px', '-1px 1px', '1px 1px'].map((at) => `${at} 0 ${c}`).join(', '),
  'Drop Shadow': (c) => `1px 1px ${c}`,
  Glow: (c) => `0 0 3px ${c}`,
  'Drop Glow': (c) => `1px 1px 1px ${c}`,
};

/** The style of a title, for the class `made`. `ground` is what it stands on, when that is not our own background. */
export function titleStyle(look: Look | null, ground?: string): Record<string, string> | undefined {
  if (!look) return;
  const edge = (color: string) => (color && EDGES[look.border]?.(color)) || '';
  const color = look.color && readable(look.color, ground);
  const all = {
    // Only fonts that are on the computer already.
    fontFamily: look.font && `"${look.font}", Geist, system-ui, sans-serif`,
    '--title': color,
    '--title-hover': look.hover ? readable(look.hover, ground) : color,
    '--edge': edge(look.borderColor),
    '--edge-hover': edge(look.borderHover || look.borderColor),
  };
  return Object.fromEntries(Object.entries(all).filter(([, value]) => value));
}
