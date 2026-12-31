// Only the fields we use. GameBanana's feed is not a promised interface, so most of them can be missing.

export interface ApiGame {
  _idRow: number;
  _sName: string;
  _sIconUrl?: string;
  _sProfileUrl: string;
}

export interface UiConfig {
  _bIsLoggedIn?: boolean;
  _idMemberRow?: number;
  _sAvatarUrl?: string;
  _aSubscribedGames?: ApiGame[];
  _aTrendingGames?: ApiGame[];
  _aNavOptions?: { _aSubscribedGameRowIdsOrdering?: number[]; _bEnableUpics?: boolean; _bEnableSubjectShaper?: boolean; _bEnableUbers?: boolean };
  _sLangPref?: string;
  _aTranslationLabels?: string[];
  _aEnabledUnlocks?: unknown[];
  _aPointDetails?: { _nPoints?: number };
  _aLatestSystemUpdate?: { _sVersion?: string; _sProfileUrl?: string };
  /** What a member made their profile look like, on that page only. */
  _sUberstyleUrl?: string;
  /** On pages of a game only. */
  _aGame?: { _sBackgroundUrl?: string };
  _aNavigator?: { _bHasUnseenNotifications?: boolean; _bHasUnseenActivities?: boolean; _bHasUnseenDms?: boolean };
}

export interface PortalItem {
  _sTitle: string;
  _sDescription?: string;
  _sUrl: string;
  _nCount?: number;
}

export interface SettingsPortal {
  _aCategories: Record<string, PortalItem[]>;
}

export interface Notification {
  _aFocus: { _sName: string; _sProfileUrl: string; _sInitialVisibility?: string };
  _bIsSeen?: boolean;
  _aRowIds?: number[];
  /** The links are names by address, or an empty list. */
  _aNotifications?: { _sSentence?: string; _tsDate?: number; _iPoints?: number; _aLinks?: Record<string, string> | [] }[];
}

export interface Conversation {
  _idRow: number;
  _sSubject: string;
  _bIsSeen?: boolean;
  _aParticipants?: { _sName: string }[];
}

export interface Records<T> {
  _aMetadata?: { _bIsComplete?: boolean };
  _aRecords: T[];
}

export interface PersonalMenu {
  _sUsername: string;
  _sProfileUrl: string;
  _sShortcuts?: string;
}

export interface SubmissionLink {
  _sPluralTitle: string;
  _sUrl: string;
  _nSubmissionCount?: number;
}

export type SubmissionLinks = Record<string, SubmissionLink> | SubmissionLink[];

export interface SubmissionsMenu {
  _aSubmissionLinks?: SubmissionLinks;
  _aSubcontentSubmissionLinks?: SubmissionLinks;
  _aCategorySubmissionLinks?: SubmissionLinks;
  _nCollectionsCount?: number;
}

export interface InstallersMenu {
  _aModManagers: Record<string, { _sInstallerName: string; _sInstallerUrl: string }>;
}
