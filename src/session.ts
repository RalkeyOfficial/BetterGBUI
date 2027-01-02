import { ApiError, apiGet } from './api/client';
import { loadConfig } from './api/config';
import type { ApiGame, UiConfig } from './api/types';
import { queryClient } from './queries/client';
import { keys } from './queries/keys';

export interface Game {
  id: number;
  name: string;
  icon: string;
  url: string;
}
/** What a visitor wants to see, and what a member unlocked. */
export interface Preferences {
  /** The pictures some members have instead of their name. */
  namePictures: boolean;
  /** The font and colours some members chose for the titles of their posts. */
  titleLooks: boolean;
  /** The looks some members made for their profile. */
  memberStyles: boolean;
  language: string;
  /** The words on the button that translates a comment, and on the one that undoes it. */
  translate: [string, string];
  unlocks: string[];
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
  prefs: Preferences;
}

const ACCOUNT = 'bgbui:account';
const WITHHELD = 'bgbui:withheld';
const STAFF = 'bgbui:staff';
/** Who visited last. Unlike the account it stays after our own Log out, to notice that someone else is visiting. */
const LAST = 'bgbui:last';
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
    prefs: {
      namePictures: config._aNavOptions?._bEnableUpics !== false,
      titleLooks: config._aNavOptions?._bEnableSubjectShaper !== false,
      memberStyles: config._aNavOptions?._bEnableUbers !== false,
      language: config._sLangPref ?? '',
      translate: [config._aTranslationLabels?.[0] ?? 'Translate', config._aTranslationLabels?.[1] ?? 'Show Original'],
      unlocks: (config._aEnabledUnlocks ?? []).filter((name) => typeof name === 'string'),
    },
  };
}

/** What the tab last knew, to draw the bar before GameBanana answers. */
export function cachedAccount(): Account | null {
  const account = read<Account>(ACCOUNT);
  // An older version of the extension may have kept less.
  return account?.prefs ? account : null;
}

export async function loadAccount(path: string): Promise<Account> {
  const account = toAccount(await loadConfig(path));
  if (cachedAccount()?.id !== account.id) clearAccount();
  rememberAccount(account);
  return account;
}

/** Who is logged in right now, or null for a guest. Always a request of its own, because one that is on its way can still name someone else. Rejects when it does not say who. */
export async function whoNow(): Promise<number | null> {
  const { loggedIn, id } = toAccount(await apiGet<UiConfig>(`Member/UiConfig?_sUrl=${encodeURIComponent(location.pathname)}`));
  if (loggedIn && !id) throw new ApiError('shape');
  return id;
}

export function rememberAccount(account: Account): void {
  write(ACCOUNT, account);
  write(LAST, { id: account.id });
}
export const lastVisitor = () => read<Pick<Account, 'id'>>(LAST);

/** How many posts of the member GameBanana holds back. Good for five minutes, also after loading a new page. */
export function withheldQuery(member: number | null) {
  const cached = read<{ count: number; at: number }>(WITHHELD);
  return {
    queryKey: [...keys.withheld, member],
    queryFn: async () => {
      const count = (await apiGet<{ _nWithheldSubmissions?: number }>('Member/Reminders/Summary'))._nWithheldSubmissions ?? 0;
      write(WITHHELD, { count, at: Date.now() });
      return count;
    },
    staleTime: FIVE_MINUTES,
    ...(cached && { initialData: cached.count, initialDataUpdatedAt: cached.at }),
  };
}
export const withheldCount = (member: number | null): Promise<number> => queryClient.fetchQuery(withheldQuery(member));

/** GameBanana refuses these two menus to everyone who is not staff. Asked once per tab. */
export function staffQuery(member: number | null) {
  const cached = read<boolean>(STAFF);
  return {
    queryKey: [...keys.staff, member],
    queryFn: async () => {
      const allowed = (menu: string) => apiGet(`Member/Navigator/${menu}`).then(
        () => true,
        () => false,
      );
      const staff = (await Promise.all([allowed('Manage'), allowed('Admin')])).includes(true);
      write(STAFF, staff);
      return staff;
    },
    staleTime: 'static' as const,
    ...(cached !== null && { initialData: cached }),
  };
}
export const isStaff = (member: number | null): Promise<boolean> => queryClient.fetchQuery(staffQuery(member));

export function clearAccount(): void {
  try {
    for (const key of [ACCOUNT, WITHHELD, STAFF]) sessionStorage.removeItem(key);
  } catch {
    // Nothing was stored then.
  }
}
