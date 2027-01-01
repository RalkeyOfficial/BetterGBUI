import { afterEach, expect, test, vi } from 'vitest';
import * as acts from '../../src/api/acts';
import { ApiError } from '../../src/api/client';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

/** What was sent, as in `POST Mod/7/Like {"a":1}`. */
async function sent(answers: Record<string, unknown>, act: () => Promise<unknown>): Promise<[string[], unknown]> {
  const fetch = stubFetch(Object.fromEntries(Object.entries(answers).map(([path, answer]) => [path, json(answer)])));
  const result = await act();
  return [fetch.mock.calls.map(([url, init]) => [init?.method ?? 'GET', url.split('/apiv13/')[1], init?.body].filter(Boolean).join(' ')), result];
}

test('liking and back', async () => {
  const answer = { 'Mod/7/Like': { _nLikeCount: 5, _bAccessorHasLiked: true } };
  expect(await sent(answer, () => acts.setLike('Mod', 7, true))).toEqual([['POST Mod/7/Like'], 5]);
  expect((await sent(answer, () => acts.setLike('Mod', 7, false)))[0]).toEqual(['DELETE Mod/7/Like']);
});

test('thanking gives the points along', async () => {
  expect(await sent({ 'Mod/7/Thank/Add': { _nThanksCount: 6 } }, () => acts.thank('Mod', 7, 25))).toEqual([['POST Mod/7/Thank/Add {"_nPointsToDonate":25}'], 6]);
});

test('a buddy is asked, the question taken back, the friendship ended', async () => {
  const both = { 'Member/Buddy/9/Request': { _bBuddyRequestExistsWithAccessor: true }, 'Member/Buddy/9': {} };
  expect(await sent(both, () => acts.changeBuddy(9, { buddy: false, asked: false }))).toEqual([['POST Member/Buddy/9/Request'], { buddy: false, asked: true }]);
  expect(await sent(both, () => acts.changeBuddy(9, { buddy: false, asked: true }))).toEqual([['DELETE Member/Buddy/9/Request'], { buddy: false, asked: false }]);
  expect(await sent(both, () => acts.changeBuddy(9, { buddy: true, asked: false }))).toEqual([['DELETE Member/Buddy/9'], { buddy: false, asked: false }]);
});

test('collections say whether they have the post', async () => {
  const answer = { _aAllCollections: [{ _idRow: 1, _sName: 'A &amp; B' }, { _idRow: 2, _sName: 'Secret', _bIsPrivate: true }], _aCollectionInclusions: [2] };
  expect((await sent({ 'Mod/7/AccessorCollections': answer }, () => acts.loadCollections('Mod', 7)))[1]).toEqual([
    { id: 1, name: 'A & B', isPrivate: false, has: false },
    { id: 2, name: 'Secret', isPrivate: true, has: true },
  ]);
  expect((await sent({ 'Mod/7/AddToCollection': {} }, () => acts.collect('Mod', 7, 1, true)))[0]).toEqual(['POST Mod/7/AddToCollection {"_idCollectionRow":1}']);
  expect((await sent({ 'Mod/7/RemoveFromCollection': {} }, () => acts.collect('Mod', 7, 1, false)))[0]).toEqual(['DELETE Mod/7/RemoveFromCollection {"_idCollectionRow":1}']);
});

test('a new collection', async () => {
  const add = { 'Collection/Add': { _idRow: 8 } };
  expect(await sent(add, () => acts.addCollection('Best', false, ''))).toEqual([['POST Collection/Add {"_sName":"Best"}'], 8]);
  expect((await sent(add, () => acts.addCollection('Best', true, 'pw')))[0]).toEqual(['POST Collection/Add {"_sName":"Best","_bIsPrivate":true,"_sPassword":"pw"}']);
});

test('votes and ratings are placed, changed and taken back', async () => {
  const answers = { 'Poll/7/Vote': {}, 'Idea/7/Rating': {} };
  expect((await sent(answers, () => acts.castVote('Poll', 7, 1, true, false)))[0]).toEqual(['POST Poll/7/Vote {"_iChoice":1,"_bIsAnonymous":true}']);
  expect((await sent(answers, () => acts.castVote('Poll', 7, 0, false, true)))[0]).toEqual(['PATCH Poll/7/Vote {"_iChoice":0,"_bIsAnonymous":false}']);
  expect((await sent(answers, () => acts.castVote('Idea', 7, -2, false, false)))[0]).toEqual(['POST Idea/7/Rating {"_iRating":-2,"_bIsAnonymous":false}']);
  expect((await sent(answers, () => acts.takeVoteBack('Idea', 7)))[0]).toEqual(['DELETE Idea/7/Rating']);
});

test('issues are added, closed and opened again with all GameBanana wants back', async () => {
  expect((await sent({ 'Mod/7/Issue/Add': {} }, () => acts.addIssue('Mod', 7, 'It breaks')))[0]).toEqual(['POST Mod/7/Issue/Add {"_sText":"It breaks"}']);
  expect((await sent({ 'Issue/3': {} }, () => acts.setIssueOpen({ _idRow: 3, _sText: 'x', _sState: 'open' }, false)))[0]).toEqual(['PATCH Issue/3 {"_idRow":3,"_sText":"x","_sState":"closed"}']);
});

test('ownership is asked for with a reason that stays text', async () => {
  expect((await sent({ 'Mod/7/OwnershipRequest': {} }, () => acts.requestOwnership('Mod', 7, 'I <made> it\nreally')))[0]).toEqual([
    'POST Mod/7/OwnershipRequest {"_sReason":"I &lt;made&gt; it<br>really"}',
  ]);
});

test('installing from afar', async () => {
  expect((await sent({ 'RemoteInstall/4/Hedge': {} }, () => acts.sendToManager(4, 'Hedge')))[0]).toEqual(['POST RemoteInstall/4/Hedge']);
  expect(await sent({ 'RemoteInstall/Enroll/Hedge': { _sPairingCommand: 'hedge:pair:1' } }, () => acts.pairManager('Hedge'))).toEqual([['POST RemoteInstall/Enroll/Hedge'], 'hedge:pair:1']);
});

test('a refusal comes with GameBanana\'s own words', async () => {
  const refuse = async (status: number, body: object) => {
    stubFetch({ 'Mod/7/Like': json(body, status) });
    return acts.setLike('Mod', 7, true).catch((error: ApiError) => error.reason);
  };
  expect(await refuse(403, { _sErrorCode: 'NO', _sErrorMessage: 'You can&#039;t do <b>that</b>' })).toBe("You can't do that");
  expect(await refuse(400, { _sErrorCode: 'INPUT_ERRORS', _aErrorData: { _sText: { _sErrorCode: 'EMPTY', _sErrorMessage: 'Too short' } } })).toBe('Too short');
  expect(await refuse(200, { _sErrorCode: 'NO', _sErrorMessage: 'Not today' })).toBe('Not today');
  expect(await refuse(500, {})).toBe('');
});

test('points go to a member with a message', async () => {
  const answer = { 'Member/2/DonatePoints': { _sSuccessMessage: 'You donated <b>50</b> points.' } };
  expect(await sent(answer, () => acts.donate(2, 50, 'Thanks'))).toEqual([['POST Member/2/DonatePoints {"_nAmount":50,"_sMessage":"Thanks"}'], 'You donated 50 points.']);
});

test('requests, subscribers, subscriptions and memberships change with one request each', async () => {
  const calls: [string, () => Promise<unknown>][] = [
    ['PATCH Member/Buddy/9/Accept', () => acts.answerBuddy(9, true)],
    ['PATCH Member/Buddy/9/Decline', () => acts.answerBuddy(9, false)],
    ['DELETE Subscription/5/Revoke', () => acts.revokeSubscriber(5)],
    ['DELETE Subscription/6', () => acts.unsubscribe(6)],
    ['POST Studio/7/Join {"_sJoinPitch":"I &lt;3 maps<br>&amp; more","_bAcceptedTheRules":true}', () => acts.joinGuild('Studio', 7, { reason: 'I <3 maps\n& more', accepted: true })],
    ['POST Club/7/Join {"_sJoinPitch":""}', () => acts.joinGuild('Club', 7, { reason: '' })],
    ['POST Club/7/Join {}', () => acts.joinGuild('Club', 7, {})],
    ['DELETE Club/7/JoinRequest', () => acts.cancelJoin('Club', 7)],
    ['PATCH Member/1/LeaveGuild {"_sGuildType":"Club","_idGuildRow":7}', () => acts.leaveGuild(1, 'Club', 7)],
  ];
  for (const [request, act] of calls) expect((await sent({ [request.split(' ')[1]!]: {} }, act))[0]).toEqual([request]);
});

test('who asked whom is in the own lists of requests', async () => {
  const lists = (inside: number[], out: number[]) => {
    const list = (ids: number[], as: string) => ({ _aMetadata: { _nRecordCount: ids.length, _nPerpage: 15, _bIsComplete: true }, _aRecords: ids.map((id) => ({ [as]: { _idRow: id, _sName: `M${id}`, _sProfileUrl: `https://gamebanana.com/members/${id}` } })) });
    return { 'Member/1/IncomingBuddyRequests': list(inside, '_aSender'), 'Member/1/OutgoingBuddyRequests': list(out, '_aRecipient') };
  };
  expect((await sent(lists([9], [8]), () => acts.whoAsked(9, 1)))[1]).toBe('them');
  expect((await sent(lists([8], [9]), () => acts.whoAsked(9, 1)))[1]).toBe('me');
  expect((await sent(lists([], []), () => acts.whoAsked(9, 1)))[1]).toBeNull();
});
