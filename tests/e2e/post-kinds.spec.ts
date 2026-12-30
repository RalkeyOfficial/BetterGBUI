import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bare, entriesOf, giversOf, prizesOf, votesOf } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const part = (page: Page, name: string) => view(page).locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
const give = (server: FakeSite, model: string, more: object) => server.set(`${model}/50/ProfilePage`, { body: bare(50, more) });
const open = (page: Page, slug: string) => page.goto(`/${slug}/50`, { waitUntil: 'commit' });

test('a sound plays on its own page', async ({ page, server }) => {
  give(server, 'Sound', { _aPreviewContent: { audio: { _sUrl: `${SITE}/sounds/50.wav` } } });
  await open(page, 'sounds');
  const listen = part(page, 'Listen');
  await expect(listen.getByText('0:00 / 0:10')).toBeVisible();
  await expect(listen.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  await listen.getByRole('button', { name: 'Play' }).click();
  await expect(listen.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(listen.getByText('/ 0:10')).toBeVisible();
  await expect(listen.getByRole('slider', { name: 'Position' })).toBeVisible();
});

test('a long script opens closed and can be read, copied and saved', async ({ page, server, browserWithExtension }) => {
  await browserWithExtension.grantPermissions(['clipboard-read', 'clipboard-write']);
  const code = Array.from({ length: 900 }, (_, i) => `bind "key${i + 1}" "<b>say</b> ${i + 1}"`).join('\n');
  give(server, 'Script', { _sName: 'My: script', _sRawCode: code, _sLanguage: 'cfg', _nScriptSize: 20_000 });
  await open(page, 'scripts');
  const block = part(page, 'Code');
  await expect(block).toContainText('cfg, 900 lines, 20 KB');
  const box = block.getByRole('region', { name: 'Code' });
  expect((await box.boundingBox())!.height).toBeLessThan(600);
  await expect(block).toContainText('<b>say</b> 900');
  await block.getByRole('button', { name: 'Show all 900 lines' }).click();
  await expect.poll(async () => (await box.boundingBox())!.height).toBeGreaterThan(10_000);
  await block.getByRole('button', { name: 'Make it smaller again' }).click();
  await block.getByRole('button', { name: 'Copy' }).click();
  await expect(view(page).getByRole('status')).toHaveText('The script is copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  const saving = page.waitForEvent('download');
  await block.getByRole('button', { name: 'Download' }).click();
  const saved = await saving;
  expect(saved.suggestedFilename()).toBe('My_ script.cfg');
  expect(readFileSync(await saved.path(), 'utf8')).toBe(code);
  await expect(block.getByRole('link', { name: 'Raw' })).toHaveAttribute('href', `${SITE}/scripts/raw/50`);
  await block.getByRole('button', { name: 'Full screen' }).click();
  await expect(view(page).getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(view(page).getByRole('dialog')).toHaveCount(0);
});

test('a short script has nothing to open', async ({ page, server }) => {
  give(server, 'Script', { _sRawCode: 'one\ntwo', _sLanguage: 'cfg', _nScriptSize: 7 });
  await open(page, 'scripts');
  await expect(part(page, 'Code')).toContainText('cfg, 2 lines');
  await expect(part(page, 'Code').getByRole('button', { name: /^Show all/ })).toHaveCount(0);
});

test('a review gives its scores and points', async ({ page, server }) => {
  give(server, 'Review', { _aScores: { _fOverall: 9, _aCriteria: { Graphics: '8.7', Music: '8.9' } }, _aPros: ['Looks great\r'], _aCons: ['Too short'] });
  await open(page, 'reviews');
  await expect(part(page, 'Score')).toContainText('9 out of 10');
  await expect(part(page, 'Score').getByRole('listitem')).toHaveText(['Graphics8.7', 'Music8.9']);
  await expect(view(page).getByRole('listitem').filter({ hasText: 'Looks great' })).toBeVisible();
  await expect(view(page).getByRole('listitem').filter({ hasText: 'Too short' })).toBeVisible();
});

test('a poll shows its results and who voted', async ({ page, server }) => {
  give(server, 'Poll', {
    _nVoteCount: 40,
    _aResults: [
      { _iChoice: 0, _sChoice: 'Yes', _nVotes: 30 },
      { _iChoice: 1, _sChoice: 'No', _nVotes: 10 },
    ],
  });
  server.set('Poll/50/Votes', votesOf(23));
  await open(page, 'polls');
  const poll = part(page, 'Vote');
  await poll.getByRole('button', { name: 'Results' }).click();
  await expect(poll.getByRole('listitem')).toHaveText([/Yes\s*30\s*75%/, /No\s*10\s*25%/]);
  expect(server.count('Poll/50/Votes')).toBe(0);
  await poll.getByRole('button', { name: 'Votes', exact: true }).click();
  await expect(poll.getByRole('listitem')).toHaveCount(10);
  await expect(poll.getByRole('listitem').first()).toContainText(/Maker 1\s*No/);
  await expect(poll.getByRole('listitem').nth(1)).toContainText(/Anonymous\s*Yes/);
  await poll.getByRole('button', { name: 'Show more' }).click();
  await expect(poll.getByRole('listitem')).toHaveCount(20);
});

test('an idea shows how members rate it', async ({ page, server }) => {
  give(server, 'Idea', { _aRatingsSummary: { _aRatingsBreakdown: { 2: { _sTitle: 'Love it', _nCount: 3 }, '-2': { _sTitle: 'Greatly dislike it', _nCount: 1 } } } });
  await open(page, 'ideas');
  const idea = part(page, 'Rate this idea');
  await idea.getByRole('button', { name: 'Results' }).click();
  await expect(idea.getByRole('listitem')).toHaveText([/Love it\s*3\s*75%/, /^Like it/, /Undecided/, /^Dislike it/, /Greatly dislike it\s*1\s*25%/]);
});

test('a jam shows its winners, entries and points', async ({ page, server }) => {
  give(server, 'Jam', { _sState: 'Ended', _sStateMessage: 'Thanks to all', _nTotalPointBounty: 5000, _nTotalPointBountyAwarded: 4000, _nBounty: 1000, _nBountyContributions: 6, _nBountyAwards: 19, _nEntryCount: 20, _sEntryMedalUrl: `${SITE}/pictures/in.png`, _sBountyMedalUrl: `${SITE}/pictures/won.png`, _sText: '<p>All about it</p>' });
  server.set('Jam/50/Bounty/Recipients', prizesOf(19));
  server.set('Jam/50/Bounty/Contributors', giversOf(6));
  server.set('Jam/50/Entries', entriesOf(20));
  await open(page, 'jams');
  await expect(part(page, 'This jam has ended')).toContainText('Thanks to all');
  const winners = part(page, 'Winners');
  await expect(winners.getByRole('row')).toHaveCount(6);
  await expect(winners.getByRole('row').nth(1)).toContainText('Maker 1');
  await expect(winners.getByRole('row').nth(1).getByRole('link', { name: 'Mod 1' })).toHaveAttribute('href', `${SITE}/mods/1`);
  await winners.getByRole('button', { name: 'Show all 19' }).click();
  await expect(winners.getByRole('row')).toHaveCount(20);
  const entries = part(page, 'Entries 20');
  await expect(entries.getByRole('article')).toHaveCount(6);
  await entries.getByRole('button', { name: 'Show all 20' }).click();
  await expect(entries.getByRole('article')).toHaveCount(20);
  const points = part(page, 'Points to win');
  await expect(points).toContainText('1,000 still to give out');
  await expect(points).toContainText('Medals for taking part and for winning');
  await expect(winners.getByRole('columnheader')).toHaveText(['Winner', 'Entry', 'Points']);
  await page.setViewportSize({ width: 390, height: 800 });
  expect((await entries.boundingBox())!.y).toBeLessThan((await part(page, 'Description').boundingBox())!.y);
  await expect(points.getByRole('listitem')).toHaveText([/Maker 1\s*100/, /Anonymous\s*200/, /Maker 3\s*300/, /Maker 4\s*400/]);
});

test('a request names its wishes', async ({ page, server }) => {
  give(server, 'Request', { _sState: 'expired', _aRequirements: ['Blue fur', 'No shoes'] });
  await open(page, 'requests');
  await expect(part(page, 'This request has expired')).toBeVisible();
  await expect(part(page, 'What the requester wants').getByRole('listitem')).toHaveText(['Blue fur', 'No shoes']);
});

test('a project shows what came out of it', async ({ page, server }) => {
  give(server, 'Project', {});
  server.set('Project/50/Wips', entriesOf(2));
  server.set('Project/50/FinishedWorks', entriesOf(3));
  await open(page, 'projects');
  await expect(part(page, 'Finished works').getByRole('article')).toHaveCount(3);
  await expect(part(page, 'WiPs').getByRole('article')).toHaveCount(2);
  await expect(part(page, 'Finished works').getByRole('button', { name: /^Show/ })).toHaveCount(0);
});

test('a question says whether it is solved', async ({ page, server }) => {
  give(server, 'Question', { _sState: 'Solved' });
  await open(page, 'questions');
  await expect(part(page, 'Solved')).toBeVisible();
});
