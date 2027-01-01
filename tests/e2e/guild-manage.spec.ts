import type { Page } from '@playwright/test';
import { asLeader, fullGuild, bareGuild } from '../fixtures/guilds.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: /^This (studio|club)$/ });
const manage = (page: Page) => view(page).locator('.guild-manage');
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const portal = {
  _aCategories: {
    Guild: [
      { _sTitle: 'Identity', _sDescription: 'Name &amp; banner', _sUrl: '/studios/settings/identity/20' },
      { _sTitle: 'Motto', _sDescription: 'One line', _sUrl: '/studios/settings/motto/20', _bIsBlank: true },
    ],
    Members: [{ _sTitle: 'Join requests', _sDescription: 'Who wants in', _sUrl: `${SITE}/studios/settings/joins/20`, _nCount: 3 }, { _sTitle: 'Bad', _sUrl: 'https://evil.example/' }],
  },
};
function lead(server: FakeSite, list: unknown = portal): void {
  server.set('Studio/20/ProfilePage', { body: fullGuild('Studio', 20, asLeader) });
  server.set('Club/20/ProfilePage', { body: fullGuild('Club', 20, asLeader) });
  const answer = (query: URLSearchParams) => ({ body: query.has('info') ? { _bAccessIsGranted: true } : list });
  server.set('Studio/20/SettingsPortal', answer);
  server.set('Club/20/SettingsPortal', answer);
}

test("leaders get GameBanana's list, with its marks and numbers", async ({ page, server }) => {
  lead(server);
  await open(page, '/studios/20');
  await tabs(page).getByRole('link', { name: 'Manage' }).click();
  await expect(page).toHaveURL(`${SITE}/studios/settings/20`);
  await expect(page).toHaveTitle('Manage - Studio 20 - GameBanana');
  await expect(manage(page).getByRole('heading', { level: 3 })).toHaveText(['Guild', 'Members', 'More']);
  await expect(manage(page).getByRole('link')).toHaveText([/Identity\s+Name & banner/, /Motto\s+One line\s+Not set/, /Join requests\s*3\s+Who wants in/, /^\s*Ownership requests/, /^\s*Tickets/, /^\s*Withhold/]);
  await expect(manage(page).getByRole('link', { name: 'Identity' })).toHaveAttribute('href', `${SITE}/studios/settings/identity/20`);
  await expect(manage(page).getByRole('link', { name: 'Tickets' })).toHaveAttribute('href', `${SITE}/studios/admin/tickets/20`);
  await expect(manage(page).getByRole('link', { name: 'Ownership' })).toHaveAttribute('href', `${SITE}/studios/admin/ownershipreqs/20`);
  await open(page, '/clubs/settings/20');
  await expect(manage(page).getByRole('link', { name: /^\s*(Ownership|Tickets|Withhold)/ })).toHaveText([/Tickets/, /Withhold/]);
});

test('who is no leader sees nothing of it, and nothing is asked', async ({ page, server }) => {
  await open(page, '/studios/20');
  await expect(tabs(page).getByRole('link', { name: /^Rules/ })).toBeVisible();
  await expect(view(page).getByRole('link', { name: /Manage/ })).toHaveCount(0);
  expect(server.count('Studio/20/SettingsPortal')).toBe(0);
});

test('who may not open it reads why', async ({ page, server }) => {
  server.set('Studio/20/SettingsPortal', { status: 400, body: { _sErrorCode: 'ACCESS_DENIED', _sErrorMessage: 'You are not a leader' } });
  await open(page, '/studios/settings/20');
  await expect(manage(page)).toContainText('You are not a leader');
  await expect(manage(page).getByRole('link')).toHaveAttribute('href', `${SITE}/studios/settings/20?bgbui=original`);
  await expect(manage(page).getByRole('button', { name: 'Try again' })).toBeVisible();
});

for (const [what, list] of [['fails', undefined], ['has another form', { _aSections: [] }], ['is empty', { _aCategories: [] }]] as const)
  test(`a list that ${what} leaves the way to GameBanana's own page`, async ({ page, server }) => {
    lead(server, list);
    if (!list) server.set('Studio/20/SettingsPortal', { status: 500 });
    await open(page, '/studios/settings/20');
    await expect(manage(page)).toContainText('The list of settings could not be loaded.');
    await expect(manage(page).getByRole('link', { name: 'open it on GameBanana' })).toHaveAttribute('href', `${SITE}/studios/settings/20?bgbui=original`);
    lead(server);
    await manage(page).getByRole('button', { name: 'Try again' }).click();
    await expect(manage(page)).toContainText('Identity');
  });

test('what is still empty and every pencil lead to it', async ({ page, server }) => {
  lead(server);
  await open(page, '/studios/20');
  await expect(view(page).getByRole('link', { name: 'Edit About' })).toHaveAttribute('href', `${SITE}/studios/settings/20`);
  await expect(view(page)).not.toContainText('Add to your studio');
  server.set('Club/20/ProfilePage', { body: bareGuild('Club', 20, asLeader) });
  await open(page, '/clubs/20');
  const add = view(page).locator('.to-add');
  await expect(add).toContainText('Add to your club');
  await expect(add.getByRole('link')).toHaveText(['Motto', 'About', 'Social links']);
  await expect(add.getByRole('link').first()).toHaveAttribute('href', `${SITE}/clubs/settings/20`);
});
