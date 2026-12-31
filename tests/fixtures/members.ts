// Made-up members, in the shape of GameBanana's `ProfilePage`.
import { maker } from './posts.ts';

const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;

/** The least GameBanana gives of a member. */
export const bareMember = (id: number, more: object = {}): any => ({
  ...maker(id),
  _tsJoinDate: NOW - 400 * DAY,
  _bIsOnline: false,
  _bIsBanned: false,
  _nPoints: 0,
  _aProfileModules: [],
  ...more,
});

/** The usual answers about members. */
export function answerMember(path: string, _query: URLSearchParams, method: string): unknown {
  const [, id, part] = /^Member\/(\d+)\/(.+)$/.exec(path) ?? [];
  if (!id || method !== 'GET') return undefined;
  if (part === 'ProfilePage') return Number(id) === 404 ? undefined : bareMember(Number(id));
  return undefined;
}
