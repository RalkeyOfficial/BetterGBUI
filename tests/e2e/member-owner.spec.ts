import type { Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import { bareMember, fullMember } from '../fixtures/members.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const head = (page: Page) => view(page).locator('.member-head');
const open = (page: Page, path: string | number = ME) => page.goto(`/members/${path}`, { waitUntil: 'commit' });
const form = (key: string) => `${SITE}/members/settings/${key}/${ME}`;
const box = (page: Page) => view(page).locator('.part', { has: page.getByRole('heading', { name: 'Add to your profile' }) });
const PARTS = ['Identity', 'Bio', 'ContactInfo', 'PcSpecs', 'SoftwareKit', 'Communities', 'GamingDevices', 'DonationMethods', 'Gsa', 'StaffProfile', 'Medals', 'Buddies', 'SubFeed', 'PostsList'];
const nobody = (server: FakeSite, own = true) => {
  server.set(`Member/${ME}/ProfilePage`, { body: bareMember(ME, { _sName: 'Sam', _bAccessorIsSubmitter: own, _aProfileModules: PARTS }) });
  server.set(`Member/${ME}/SubFeed`, { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } });
};

test('"Edit profile" leads to every form', async ({ page }) => {
  await open(page);
  await head(page).getByRole('button', { name: 'Edit profile' }).click();
  const menu = head(page).getByRole('group', { name: 'Edit profile' });
  for (const [name, href] of [
    ['Name, email and avatar', form('identity')],
    ['About you', form('bio')],
    ['Announcement on your posts', form('gsa')],
    ['Arrange your profile', form('profilewysiwygeditor')],
    ['Custom profile style', form('uberstyle')],
    ['Everything about your profile', `${SITE}/?bgbui=settings/profile`],
  ] as const) await expect(menu.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
  await expect(menu.getByRole('link')).toHaveCount(6);
  await menu.getByRole('link', { name: 'About you', exact: true }).click();
  await expect(page).toHaveURL(form('bio'));
});

test('what is filled in has a pencil', async ({ page }) => {
  await open(page);
  for (const [name, key] of [['Announcement', 'gsa'], ['Staff bio', 'staffprofile'], ['Bio', 'bio'], ['Contact info', 'contactinfo'], ['Communities', 'communities'], ['Donate', 'donationmethods']] as const)
    await expect(view(page).getByRole('link', { name: `Edit ${name}`, exact: true })).toHaveAttribute('href', form(key));
  await expect(view(page).getByRole('link', { name: /^Edit / })).toHaveCount(6);
});

test('a text of the own layout has a pencil too', async ({ page, server }) => {
  server.set(`Member/${ME}/ProfilePage`, { body: fullMember(ME, { _bAccessorIsSubmitter: true, _aProfileModules: [], _sProfileTemplate: '<module><h2>My rules</h2><div class="Content"><p>Be nice</p></div></module>' }) });
  await open(page);
  await expect(view(page).getByRole('link', { name: 'Edit My rules' })).toHaveAttribute('href', form('profiletemplate'));
});

test('someone new sees what they can add, and no empty boxes', async ({ page, server }) => {
  nobody(server);
  await open(page);
  await expect(box(page).locator('li')).toHaveText(['Bio', 'Contact info', 'PC specs', 'Software kit', 'Communities', 'Gaming devices', 'Donate', 'Announcement']);
  await expect(box(page).getByRole('link', { name: 'PC specs' })).toHaveAttribute('href', form('pcspecs'));
  await expect(box(page).getByRole('link', { name: 'Software kit' })).toHaveAttribute('href', form('softwarekit'));
  await expect(box(page).getByRole('link', { name: 'Gaming devices' })).toHaveAttribute('href', form('gamingdevices'));
  await expect(box(page).getByRole('link', { name: 'Arrange your profile' })).toHaveAttribute('href', form('profilewysiwygeditor'));
  await expect(box(page)).toContainText('Only you see this.');
  await expect(box(page)).toHaveCSS('border-top-style', 'dashed');
  await expect(view(page).locator('.overview h2')).toHaveText(['Submissions', 'Comments', 'Add to your profile']);
  await expect(view(page).getByText('You have not posted anything yet.')).toBeVisible();
  await expect(view(page).getByRole('link', { name: 'Upload something' })).toHaveAttribute('href', `${SITE}/add`);
});

test('others see none of this', async ({ page, server }) => {
  nobody(server, false);
  await open(page);
  await expect(view(page).getByText('No submissions yet.')).toBeVisible();
  await expect(box(page)).toHaveCount(0);
  await expect(view(page).getByRole('link', { name: /^Edit |Upload something/ })).toHaveCount(0);
  await expect(head(page).getByRole('button', { name: 'Edit profile' })).toHaveCount(0);
  await open(page, 20);
  await expect(view(page).getByRole('heading', { name: 'Bio', exact: true })).toBeVisible();
  await expect(view(page).getByRole('link', { name: /^Edit / })).toHaveCount(0);
});

test('the owner has history among the other pages', async ({ page }) => {
  await open(page);
  const tabs = view(page).getByRole('navigation', { name: 'Your profile' });
  await tabs.getByRole('button', { name: 'More' }).click();
  await expect(tabs.getByRole('link', { name: 'History' })).toHaveAttribute('href', `${SITE}/members/admin/history/${ME}`);
  await expect(tabs.getByRole('link', { name: 'Support tickets' })).toHaveAttribute('href', `${SITE}/members/admin/tickets/${ME}`);
});

const banned = (server: FakeSite, info: object | undefined) =>
  server.set('Member/7/ProfilePage', { body: fullMember(7, { _sName: 'Maker 7', _bIsBanned: true, _aBanInfo: info }) });

for (const guest of [true, false]) {
  test(`a banned member has only the notice, for ${guest ? 'guests' : 'members'}`, async ({ page, server }) => {
    if (guest) asGuest(server);
    banned(server, { _tsDateBanned: Math.floor(Date.now() / 1000) - 9 * 86_400, length: '30 days', text: '<p>Uploading work of <b>others</b>.</p><script>document.title = "x"</script>' });
    await open(page, 7);
    await expect(view(page).getByRole('heading', { level: 1 })).toHaveText('Maker 7');
    await expect(head(page)).toContainText('Banned');
    const notice = view(page).locator('.notice');
    await expect(notice).toContainText("This member is banned for breaking GameBanana's rules");
    await expect(notice).toContainText('9 days ago');
    await expect(notice).toContainText('30 days');
    await expect(notice.locator('b')).toHaveText('others');
    await expect(view(page).getByRole('button')).toHaveCount(0);
    await expect(view(page).locator('.figures, .tabs, .looks, .overview')).toHaveCount(0);
    expect(server.hits.filter((h) => /^Member\/7\//.test(h.path) && h.path !== 'Member/7/ProfilePage')).toEqual([]);
  });
}

test('a ban without details, on the address of a list', async ({ page, server }) => {
  banned(server, undefined);
  await open(page, 'network/buddies/7');
  await expect(view(page).locator('.notice')).toHaveText("This member is banned for breaking GameBanana's rules");
  await expect(view(page).locator('.row-list, .tabs')).toHaveCount(0);
  await expect(page).toHaveTitle('Maker 7 - GameBanana');
});

for (const [place, links] of Object.entries({
  activity: [
    ['Subscriptions', 'Network', 'Subscriptions'],
    ['Liked', 'Lists', 'Liked'],
    ['Thanked', 'Lists', 'Thanked'],
    ['Featured', 'Featured', ''],
    ['Solved questions', 'Lists', 'Solved questions'],
    ['Polls', 'Lists', 'Voted polls'],
    ['Ideas', 'Lists', 'Rated ideas'],
    ['Bounties you added to', 'Lists', 'Contributed bounties'],
    ['Bounties you received', 'Lists', 'Awarded bounties'],
    ['Contests', 'Lists', 'Contests'],
    ['Medals', 'Medals', 'Medals'],
    ['Medal progress', 'Medals', 'Progress'],
  ],
  people: [
    ['Buddies', 'Network', 'Buddies'],
    ['Subscribers', 'Network', 'Subscribers'],
    ['Studios', 'Network', 'Studios'],
    ['Clubs', 'Network', 'Clubs'],
  ],
  uploads: [['All your submissions', 'Submissions', '']],
})) {
  test(`every link of "${place}" opens its tab`, async ({ page }) => {
    await page.goto(`/?bgbui=${place}`, { waitUntil: 'commit' });
    for (const [name, tab, list] of links as [string, string, string][]) {
      await view(page).locator('.rows a').filter({ has: page.locator('.name', { hasText: new RegExp(`^\\s*${name}\\s*(\\d|$)`) }) }).first().click();
      const tabs = view(page).getByRole('navigation', { name: 'Your profile' });
      await expect(tabs.locator('[aria-current]'), name).toContainText(tab);
      if (list) await expect(view(page).getByRole('navigation', { name: 'Lists' }).locator('[aria-current]'), name).toHaveText(list);
      await page.evaluate(() => history.back());
      await expect(view(page).locator('.rows').first()).toBeVisible();
    }
  });
}

test('the bar leads to your profile, the games you follow and your buddy requests', async ({ page }) => {
  await page.goto('/?bgbui=people', { waitUntil: 'commit' });
  const requests = view(page).getByRole('link', { name: /^Buddy requests/ });
  await expect(requests).toHaveAttribute('href', `${SITE}/members/network/buddies/${ME}?selectedTab=1`);
  await requests.click();
  await expect(view(page).getByRole('group', { name: 'Buddies' }).getByRole('button', { name: /^Requests to you/ })).toHaveAttribute('aria-pressed', 'true');
  const bar = page.locator('bgbui-bar');
  await bar.getByRole('button', { name: 'Your account' }).click();
  await bar.getByRole('link', { name: 'Your profile' }).click();
  await expect(page).toHaveURL(`${SITE}/members/${ME}`);
  await expect(view(page).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
});

test('what can be added stands above the other parts beside the text', async ({ page, server }) => {
  server.set(`Member/${ME}/ProfilePage`, { body: fullMember(ME, { _bAccessorIsSubmitter: true, _aContactInfo: [] }) });
  await open(page);
  await expect(view(page).locator('.side-parts h2').first()).toHaveText('Add to your profile');
});

test('a post that is only in the full list shows on the overview too', async ({ page, server }) => {
  nobody(server);
  server.set(`Member/${ME}/Submissions/Sublog`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [record('Mod', 1, { _bIsWithheld: true })] } });
  await open(page);
  await expect(view(page).getByRole('heading', { name: 'Submissions 1' })).toBeVisible();
  await expect(view(page).getByRole('article')).toContainText('Withheld');
  await expect(view(page).getByText('You have not posted anything yet.')).toHaveCount(0);
});

test('the box with what can be added has no line of the next part against it', async ({ page, server }) => {
  server.set(`Member/${ME}/ProfilePage`, { body: fullMember(ME, { _bAccessorIsSubmitter: true, _aContactInfo: [] }) });
  await open(page);
  await expect(view(page).locator('.side-parts > .to-add + .part')).toHaveCSS('border-top-width', '0px');
});
