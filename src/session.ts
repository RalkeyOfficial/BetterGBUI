import { ApiError, apiGet } from './api/client';
import type { ApiGame, UiConfig } from './api/types';

export interface Game {
  id: number;
  name: string;
  icon: string;
  url: string;
}
export interface Account {
  loggedIn: boolean;
  id: number | null;
  avatar: string | null;
  points: number;
  games: Game[];
  trending: Game[];
  version: { name: string; url: string } | null;
  unseen: { notifications: boolean; activity: boolean; messages: boolean };
}

const ACCOUNT = 'bgbui:account';
const WITHHELD = 'bgbui:withheld';
const STAFF = 'bgbui:staff';
const FIVE_MINUTES = 300_000;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage everything still works, only slower.
  }
}

const toGame = (game: ApiGame): Game => ({
  id: game._idRow,
  name: game._sName,
  icon: game._sIconUrl ?? '',
  url: game._sProfileUrl,
});

function toAccount(config: UiConfig): Account {
  if (typeof config?._bIsLoggedIn !== 'boolean') throw new ApiError('shape');
  const order = config._aNavOptions?._aSubscribedGameRowIdsOrdering ?? [];
  const place = (game: Game) => (order.includes(game.id) ? order.indexOf(game.id) : order.length);
  const update = config._aLatestSystemUpdate;
  return {
    loggedIn: config._bIsLoggedIn,
    id: (config._bIsLoggedIn && config._idMemberRow) || null,
    avatar: config._sAvatarUrl ?? null,
    points: config._aPointDetails?._nPoints ?? 0,
    games: (config._aSubscribedGames ?? []).map(toGame).sort((a, b) => place(a) - place(b)),
    trending: (config._aTrendingGames ?? []).map(toGame),
    version: update?._sVersion && update._sProfileUrl ? { name: update._sVersion, url: update._sProfileUrl } : null,
    unseen: {
      notifications: config._aNavigator?._bHasUnseenNotifications ?? false,
      activity: config._aNavigator?._bHasUnseenActivities ?? false,
      messages: config._aNavigator?._bHasUnseenDms ?? false,
    },
  };
}

/** What the tab last knew, to draw the bar before GameBanana answers. */
export const cachedAccount = (): Account | null => read<Account>(ACCOUNT);

export async function loadAccount(path: string): Promise<Account> {
  const account = toAccount(await apiGet<UiConfig>(`Member/UiConfig?_sUrl=${encodeURIComponent(path)}`));
  if (cachedAccount()?.id !== account.id) clearAccount();
  rememberAccount(account);
  return account;
}

export const rememberAccount = (account: Account): void => write(ACCOUNT, account);

export async function withheldCount(): Promise<number> {
  const cached = read<{ count: number; at: number }>(WITHHELD);
  if (cached && Date.now() - cached.at < FIVE_MINUTES) return cached.count;
  const summary = await apiGet<{ _nWithheldSubmissions?: number }>('Member/Reminders/Summary');
  const count = summary._nWithheldSubmissions ?? 0;
  write(WITHHELD, { count, at: Date.now() });
  return count;
}

/** GameBanana refuses these two menus to everyone who is not staff. Asked once per tab. */
export async function isStaff(): Promise<boolean> {
  const cached = read<boolean>(STAFF);
  if (cached !== null) return cached;
  const allowed = (menu: string) => apiGet(`Member/Navigator/${menu}`).then(
    () => true,
    () => false,
  );
  const staff = (await Promise.all([allowed('Manage'), allowed('Admin')])).includes(true);
  write(STAFF, staff);
  return staff;
}

export function clearAccount(): void {
  try {
    for (const key of [ACCOUNT, WITHHELD, STAFF]) sessionStorage.removeItem(key);
  } catch {
    // Nothing was stored then.
  }
}
