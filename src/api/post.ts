import { count, type EntryGame, link, nameFrom, picture, text, toEntryGame } from './entries';
import { type Look, toLook } from './look';
import { type Member, toMember } from './people';
import { sectionOf } from '../nav/sections';
import { gb } from '../origin';
import { ApiError, apiGet } from './client';

export interface Named {
  id: number;
  name: string;
  url: string;
}
export interface InstallWay {
  alias: string;
  name: string;
  icon: string;
  /** Opens the mod manager, so it starts with a word of its own instead of https. */
  url: string;
  remote: boolean;
  /** Why it does not work for this file. */
  off: string;
}
export interface PostFile {
  id: number;
  name: string;
  about: string;
  version: string;
  size: number;
  added: number;
  downloads: number;
  md5: string;
  clean: boolean;
  /** The result of GameBanana's check in words. */
  checked: string;
  warnings: { text: string; files: string[] }[];
  url: string;
  hasContents: boolean;
  installers: InstallWay[];
}
export interface Media {
  kind: 'picture' | 'youtube' | 'giphy' | 'link';
  large: string;
  small: string;
  caption: string;
  /** What a click on play loads, or where it leads. */
  play: string;
}
export interface Need {
  name: string;
  url: string;
  note: string;
  kind: string;
}
export interface Credit extends Member {
  role: string;
}
export interface Vote {
  choices: { value: number; name: string; votes: number }[];
  ended: boolean;
  mine: { choice: number; anonymous: boolean } | null;
}

/** Fields that say so hold HTML, which is only to be shown through `postHtml`. */
export interface Post {
  key: string;
  id: number;
  model: string;
  name: string;
  url: string;
  look: Look | null;
  game: EntryGame | null;
  /** The widest one first. */
  categories: Named[];
  oldCategory: boolean;

  added: number;
  updated: number;
  modified: number;
  version: string;
  state: string;
  /** HTML. What the author says about the state. */
  stateText: string;
  difficulty: string;
  featured: { name: string; at: number }[];
  downloads: number;
  views: number;
  comments: number;
  votes: number;
  likes: number;
  subscribers: number;
  thanks: number;
  updates: number;
  todos: number;
  /** Not known until the list of issues is there. */
  issues: number;

  own: boolean;
  liked: boolean;
  thanked: boolean;
  /** The number of the visitor's subscription, which is what ends it. */
  subscription: number | null;

  complete: boolean;
  isPrivate: boolean;
  trashed: { reason: string } | null;
  withheld: {
    at: number;
    /** Hidden from others, and not only harder to find. */
    hard: boolean;
    by: Member | null;
    /** HTML. */
    notes: string;
    review: 'waiting' | 'failed' | null;
    rules: { name: string; text: string; fix: string; fixed: boolean }[];
  } | null;
  visibility: 'show' | 'warn' | 'hide';
  ratings: string[];
  /** HTML. */
  moderators: string;
  /** HTML, or empty when the author did not say why. */
  obsolete: string | null;
  paid: boolean;
  contest: { name: string; url: string; place: string; said: string } | null;
  /** HTML. What the author wants to say on all of their posts. */
  announcement: string;

  by: (Member & { subscribers: number; subscription: number | null; buddy: boolean; asked: boolean }) | null;
  /** Whether the author made it. Unknown for most kinds of posts. */
  made: boolean | null;
  donate: { name: string; url: string; value: string }[];
  studio: (Named & { banner: string }) | null;
  studios: Named[];
  credits: { name: string; people: Credit[] }[];

  tags: { name: string; term: string }[];
  /** What it was before, belongs to or was made for. */
  relations: { what: 'Started as' | 'Project' | 'Made for'; name: string; url: string }[];
  progress: number | null;
  lastVote: string;
  deadline: number;
  ported: boolean;
  /** Null when the author did not say. Undefined for posts that are not asked. */
  ai: string[] | null | undefined;
  /** HTML. */
  license: string;
  terms: { yes: string[]; ask: string[]; no: string[] };
  /** HTML. */
  notes: string;

  about: string;
  /** HTML. */
  text: string;
  contents: boolean;
  media: Media[];
  /** Null for posts that cannot have files. */
  files: PostFile[] | null;
  archived: PostFile[];
  mirrors: { name: string; url: string; about: string }[];
  needs: Need[];
  /** What someone asks for, or the rules of a jam. */
  wishes: string[];
  embeds: string;

  commentsMode: 'open' | 'locked' | 'hidden';
  /** HTML. What the author asks of those who comment. */
  asks: string;

  sound: string;
  script: { code: string; language: string; size: number } | null;
  review: { overall: number; scores: { name: string; score: number }[]; good: string[]; bad: string[] } | null;
  vote: Vote | null;
  bounty: { total: number; left: number; contributions: number; awards: number; entryMedal: string; winnerMedal: string } | null;
  entries: number;
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
/** GameBanana gives an empty list where there would be named values. */
const pairs = (value: unknown): [string, any][] => (value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : []);
const html = (value: unknown): string => (typeof value === 'string' ? value : '');
const lines = (value: unknown): string[] => list(value).map(text).filter(Boolean);
const named = (record: any): Named | null => {
  const name = nameFrom(record?._sName);
  return name ? { id: Number(record._idRow) || 0, name, url: link(record._sProfileUrl) } : null;
};
const some = <T>(items: (T | null | undefined | false)[]): T[] => items.filter((item): item is T => !!item);
const subscriptionOf = (record: any): number | null => (record?._bAccessorIsSubscribed === true && Number(record._idAccessorSubscriptionRow)) || null;

const WARNINGS: Record<string, string> = {
  is_exe: 'This file is a program',
  contains_exe: 'May contain programs',
  nested_archive: 'Contains other archives',
  json_invalid: 'Its JSON is not valid',
};

/** The address of a mod manager, such as `r2:https://…`. Browsers run or show some addresses themselves, which are left out. */
export function appLink(value: unknown): string {
  const url = typeof value === 'string' ? value.trim() : '';
  return /^[a-z][a-z\d+.-]*:/i.test(url) && !/^(javascript|data|vbscript|blob|file|filesystem|about|view-source):/i.test(url) ? url : '';
}

const toFile = (file: any): PostFile => ({
  id: Number(file?._idRow) || 0,
  name: text(file?._sFile) || 'File',
  about: text(file?._sDescription),
  version: text(file?._sVersion),
  size: count(file?._nFilesize),
  added: count(file?._tsDateAdded),
  downloads: count(file?._nDownloadCount),
  md5: text(file?._sMd5Checksum),
  clean: file?._sAvResult === 'clean',
  checked: text(file?._sAnalysisResultVerbose),
  warnings: pairs(file?._aAnalysisWarnings).flatMap(([kind, files]) => (WARNINGS[kind] ? [{ text: WARNINGS[kind], files: lines(files) }] : [])),
  url: link(file?._sDownloadUrl),
  hasContents: file?._bHasContents === true,
  installers: list(file?._aModManagerIntegrations).flatMap((way): InstallWay[] => {
    const url = appLink(way?._sDownloadUrl);
    const alias = text(way?._sModManagerAlias);
    if (!url || !alias) return [];
    const off = way._bIsDisabled ? text(way._sDisableReason) || 'Not possible for this file' : '';
    return [{ alias, name: text(way._sInstallerName) || alias, icon: picture(way._sIconUrl), url, remote: way._bSupportsRemoteInstall === true, off }];
  }),
});

function toVideo(address: unknown): Media | null {
  const url = link(address);
  if (!url) return null;
  const youtube = /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([\w-]{11})(?![\w-])/.exec(url)?.[1];
  if (youtube && /^https?:\/\/([\w-]+\.)?youtu(be\.com|\.be|be-nocookie\.com)\//.test(url)) {
    const still = (size: string) => `https://i.ytimg.com/vi/${youtube}/${size}.jpg`;
    return { kind: 'youtube', large: still('hqdefault'), small: still('default'), caption: 'Video on YouTube', play: `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1` };
  }
  const giphy = /^https?:\/\/([\w-]+\.)?giphy\.com\/(?:[\w-]+\/)*(?:[\w-]+-)?([a-z\d]{8,})/i.exec(url)?.[2];
  if (giphy) return { kind: 'giphy', large: '', small: '', caption: 'Animation on Giphy', play: `https://giphy.com/embed/${giphy}` };
  return { kind: 'link', large: '', small: '', caption: new URL(url).hostname.replace(/^www\./, ''), play: url };
}

const toShot = (shot: any): Media | null => {
  const base = picture(shot?._sBaseUrl);
  const at = (...names: string[]) => {
    const name = names.map((key) => shot?.[key]).find((value) => typeof value === 'string' && value);
    return name && base ? `${base}/${name}` : '';
  };
  const large = at('_sFile', '_sFile530', '_sFile220');
  return large ? { kind: 'picture', large, small: at('_sFile220', '_sFile100', '_sFile530', '_sFile'), caption: text(shot._sCaption), play: '' } : null;
};

function toNeed(value: any): Need | null {
  if (!Array.isArray(value)) return null;
  const [name, url, note, , kind] = value;
  const address = link(url);
  const said = text(name) || address;
  return said ? { name: said, url: address, note: text(note), kind: text(kind) } : null;
}

/** GameBanana's words for how someone rates an idea, from best to worst. */
const RATINGS: [number, string][] = [[2, 'Love it'], [1, 'Like it'], [0, 'Undecided'], [-1, 'Dislike it'], [-2, 'Greatly dislike it']];

function toVote(post: any, model: string): Vote | null {
  if (model === 'Poll') {
    const mine = post._bAccessorHasVoted === true ? post._aAccessorVote : null;
    return {
      choices: list(post._aResults).map((r) => ({ value: count(r?._iChoice), name: text(r?._sChoice) || nameFrom(r?._aGbSubmission?._sName), votes: count(r?._nVotes) })),
      ended: post._bVotingPeriodHasEnded === true,
      mine: mine ? { choice: count(mine._iChoice), anonymous: mine._bIsAnonymous === true } : null,
    };
  }
  if (model !== 'Idea') return null;
  const given = post._aRatingsSummary?._aRatingsBreakdown;
  const mine = post._bAccessorHasRated === true ? post._aAccessorRating : null;
  return {
    choices: RATINGS.map(([value, name]) => ({ value, name, votes: count(given?.[value]?._nCount) })),
    ended: false,
    mine: mine ? { choice: count(mine._iRating), anonymous: mine._bIsAnonymous === true } : null,
  };
}

function toReview(post: any): Post['review'] {
  if (!post._aScores || typeof post._aScores !== 'object') return null;
  return {
    overall: count(post._aScores._fOverall),
    scores: pairs(post._aScores._aCriteria).map(([name, score]) => ({ name: text(name), score: count(score) })),
    good: lines(post._aPros),
    bad: lines(post._aCons),
  };
}

function toAi(post: any): Post['ai'] {
  const words = post._aMetadata?._aConfig?._aAiUsage;
  if (!words) return undefined;
  if (!post._aAiUsage || typeof post._aAiUsage !== 'object') return null;
  return pairs(post._aAiUsage)
    .filter(([, level]) => !['no', 'na'].includes(level))
    .map(([area, level]) => `${text(words._aAreas?.[area]) || area}: ${(text(words._aLevels?.[level]) || String(level)).toLowerCase()}`);
}

const visibility = (mark: unknown): Post['visibility'] => (mark == null || mark === 'show' ? 'show' : mark === 'hide' ? 'hide' : 'warn');
const LOCKS = ['locked', 'hidden'] as const;

export function toPost(post: any, model: string): Post {
  const id = Number(post?._idRow);
  if (!id || !nameFrom(post._sName)) throw new ApiError('shape');
  const { _aSubmitter: by, _aWithholdNotice: hold, _aStudio: studio, _aContest: contest } = post;
  const own = post._bAccessorIsSubmitter === true;
  const seen = visibility(post._sInitialVisibility);
  const author = toMember(by);
  const total = count(post._nTotalPointBounty);
  const relation = (what: Post['relations'][number]['what'], record: any) => {
    const to = named(record);
    return to && { what, name: to.name, url: to.url };
  };
  return {
    key: model + id,
    id,
    model,
    name: nameFrom(post._sName),
    url: link(post._sProfileUrl) || gb(`/${sectionOf(model).slug}/${id}`),
    look: toLook(by?._aSubjectShaper),
    game: toEntryGame(post._aGame),
    categories: some([named(post._aSuperCategory), named(post._aCategory)]),
    oldCategory: post._aCategory?._bIsObsolete === true,

    added: count(post._tsDateAdded),
    updated: count(post._tsDateUpdated),
    modified: count(post._tsDateModified),
    version: text(post._sVersion),
    state: text(post._sState) || text(post._sResolution) || text(post._sDevelopmentState),
    stateText: html(post._sStateMessage) || html(post._sResolutionMessage),
    difficulty: text(post._sDifficultyLevel),
    featured: pairs(post._aFeaturings).map(([, f]) => ({ name: text(f?._sTitle), at: count(f?._tsDate) })).filter((f) => f.name),
    downloads: count(post._nDownloadCount),
    views: count(post._nViewCount),
    comments: count(post._nPostCount),
    votes: count(post._nVoteCount) || count(post._aRatingsSummary?._nRatingsCount),
    likes: count(post._nLikeCount),
    subscribers: count(post._nSubscriberCount),
    thanks: count(post._nThanksCount),
    updates: count(post._nUpdatesCount),
    todos: count(post._nAllTodosCount),
    issues: 0,

    own,
    liked: post._bAccessorHasLiked === true,
    thanked: post._bAccessorHasThanked === true,
    subscription: subscriptionOf(post),

    complete: own || count(post._tsDateAdded) > 0,
    isPrivate: post._bIsPrivate === true,
    trashed: post._bIsTrashed === true ? { reason: text(post._aTrashNotice?._sReason) } : null,
    withheld:
      post._bIsWithheld === true
        ? {
            at: count(hold?._tsDateWithheld),
            hard: hold?._sType === 'hardhold',
            by: toMember(hold?._aWithholder),
            notes: html(hold?._sNotes),
            review: hold?._bIsInReview === true ? 'waiting' : hold?._bHasFailedReview === true ? 'failed' : null,
            rules: list(hold?._aRulesViolated).map((r) => ({ name: text(r?._sCode) || nameFrom(r?._sName), text: html(r?._sText), fix: html(r?._sFixInstructions), fixed: r?._bIsAddressed === true })),
          }
        : null,
    visibility: seen,
    ratings: pairs(post._aContentRatings).map(([, name]) => text(name)).filter(Boolean),
    moderators: html(post._sModeratorNotice),
    obsolete: post._bIsObsolete === true ? html(post._sObsolescenceNotice) : null,
    paid: ['freemium', 'paid'].includes(post._sPayType),
    contest: contest?._aResult ? { name: nameFrom(contest._sName), url: link(contest._sProfileUrl), place: text(contest._aResult._sPlace), said: text(contest._aResult._sCritique) } : null,
    announcement: author ? html(by._sGlobalSubmissionAnnouncement) : '',

    by: author && {
      ...author,
      subscribers: count(by._nSubscriberCount),
      subscription: subscriptionOf(by),
      buddy: by._bAccessorIsBuddy === true,
      asked: by._bBuddyRequestExistsWithAccessor === true,
    },
    made: typeof post._bCreatedBySubmitter === 'boolean' ? post._bCreatedBySubmitter : null,
    donate: list(by?._aDonationMethods).map((d) => ({ name: text(d?._sTitle), url: d?._bIsUrl === false ? '' : link(d?._sValue), value: text(d?._sValue) })).filter((d) => d.name && d.value),
    studio: named(studio) && { ...named(studio)!, banner: picture(studio._sBannerUrl) },
    studios: some(list(post._aContributingStudios).map(named)),
    credits: list(post._aCredits)
      .map((group) => ({
        name: text(group?._sGroupName),
        people: list(group?._aAuthors).flatMap((a): Credit[] => {
          const member = toMember(a);
          return member ? [{ ...member, role: text(a._sRole) }] : [];
        }),
      }))
      .filter((group) => group.people.length),

    tags: list(post._aTags).flatMap((tag) => {
      const term = text(tag?._sValue ?? tag);
      const what = text(tag?._sTitle);
      return term ? [{ term, name: what && what !== 'Software Used' ? `${what}: ${term}` : term }] : [];
    }),
    relations: some([relation('Started as', post._aWip), relation('Project', post._aProject), relation('Made for', post._aJam ?? post._aContest)]),
    progress: post._iCompletionPercentage == null || post._iCompletionPercentage === '' ? null : Math.min(100, count(post._iCompletionPercentage)),
    lastVote: text(post._dsLastDayOfVoting),
    deadline: count(post._tsDeadline),
    ported: post._bIsPorted === true,
    ai: toAi(post),
    license: html(post._sLicense),
    terms: { yes: lines(post._aLicenseChecklist?.yes), ask: lines(post._aLicenseChecklist?.ask), no: lines(post._aLicenseChecklist?.no) },
    notes: html(post._sDevNotes),

    about: text(post._sDescription),
    text: html(post._sText),
    contents: post._bGenerateTableOfContents === true,
    // Nothing can show what is not even in here.
    media: seen === 'hide' && !own ? [] : some([...list(post._aEmbeddedMedia).map(toVideo), ...list(post._aPreviewContent?.screenshots).map(toShot)]),
    files: Array.isArray(post._aFiles) ? post._aFiles.map(toFile) : null,
    archived: list(post._aArchivedFiles).map(toFile),
    mirrors: list(post._aAlternateFileSources).flatMap((m) => {
      const url = link(m?.url);
      return url ? [{ url, name: new URL(url).hostname.replace(/^www\./, ''), about: text(m.description) }] : [];
    }),
    needs: some(list(post._aRequirements).map(toNeed)),
    wishes: lines(list(post._aRequirements).filter((r) => typeof r === 'string')),
    embeds: link(post._aEmbeddables?._sEmbeddableImageBaseUrl),

    commentsMode: LOCKS.find((mode) => mode === post._sCommentsMode) ?? 'open',
    asks: html(post._sFeedbackInstructions),

    sound: link(post._aPreviewContent?.audio?._sUrl),
    script: typeof post._sRawCode === 'string' && model === 'Script' ? { code: post._sRawCode, language: text(post._sLanguage), size: count(post._nScriptSize) } : null,
    review: toReview(post),
    vote: toVote(post, model),
    bounty: total
      ? {
          total,
          left: Math.max(0, total - count(post._nTotalPointBountyAwarded)),
          contributions: count(post._nBountyContributions),
          awards: count(post._nBountyAwards),
          entryMedal: picture(post._sEntryMedalUrl),
          winnerMedal: picture(post._sBountyMedalUrl),
        }
      : null,
    entries: count(post._nEntryCount),
  };
}

export type Gate = 'trashed' | 'withheld' | 'private' | 'hidden' | 'warned' | null;

/** Why a post does not open at once, checked in GameBanana's own order. */
export function gateOf(post: Post): Gate {
  if (post.trashed && !post.complete) return 'trashed';
  if (post.withheld?.hard && !post.own) return 'withheld';
  if (post.isPrivate && !post.complete) return 'private';
  if (post.own || post.visibility === 'show') return null;
  return post.visibility === 'hide' ? 'hidden' : 'warned';
}

export const loadPost = async (model: string, id: number, signal?: AbortSignal): Promise<Post> => toPost(await apiGet(`${model}/${id}/ProfilePage`, { signal }), model);

export type Rights = Record<string, boolean>;

/** What the visitor may do with a post. */
export async function loadRights(model: string, id: number, signal?: AbortSignal): Promise<Rights> {
  const answer = await apiGet<any>(`${model}/${id}/Config`, { signal });
  return Object.fromEntries(pairs(answer?._aAccess).map(([right, given]) => [right, given === true]));
}

export interface Install {
  /** HTML. */
  text: string;
  managers: { name: string; url: string }[];
}

export async function loadInstall(model: string, id: number, signal?: AbortSignal): Promise<Install> {
  const answer = await apiGet<any>(`${model}/${id}/DownloadPage`, { signal });
  return {
    text: html(answer?._sSubmitterInstructions),
    managers: pairs(answer?._aSupportedModManagers)
      .map(([, m]) => ({ name: text(m?._sInstallerName), url: link(m?._sInstallerUrl) }))
      .filter((m) => m.name && m.url),
  };
}

export interface Folder {
  files: string[];
  folders: (Folder & { name: string })[];
}

/** GameBanana mixes both in one object, in which files have a number for a name. */
function toFolder(tree: unknown): Folder {
  const inside = tree && typeof tree === 'object' ? Object.entries(tree) : [];
  return {
    files: inside.filter(([, value]) => typeof value !== 'object').map(([, name]) => String(name)),
    folders: inside.filter(([, value]) => value && typeof value === 'object').map(([name, value]) => ({ name, ...toFolder(value) })),
  };
}

export const loadContents = async (file: number, signal?: AbortSignal): Promise<Folder> => toFolder((await apiGet<any>(`File/${file}`, { signal }))?._aArchiveFileTree);
