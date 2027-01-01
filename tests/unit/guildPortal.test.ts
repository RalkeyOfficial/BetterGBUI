import { afterEach, expect, test, vi } from 'vitest';
import { loadGuildPortal } from '../../src/api/guildPortal';
import { stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
/** The first answer is for whether someone may, the second is the list. */
function answers(...all: Response[]) {
  return stubFetch({ 'Studio/7/SettingsPortal': () => all.shift()! });
}
const granted = () => reply({ _bAccessIsGranted: true });
const identity = { _sTitle: 'Identity', _sDescription: 'Name &amp; banner', _sUrl: '/studios/settings/identity/7', _bIsBlank: true, _nCount: '2' };

test('the list, with names for its groups', async () => {
  const fetch = answers(granted(), reply({ _aCategories: { 'You &amp; us': [identity, { _sTitle: '', _sUrl: '/x' }, { _sTitle: 'Away', _sUrl: 'https://evil.example/' }, { _sTitle: 'Code', _sUrl: 'javascript:alert(1)' }, { _sTitle: 'None' }], Empty: [] } }));
  expect(await loadGuildPortal('Studio', 7)).toEqual({ groups: [{ name: 'You & us', items: [{ title: 'Identity', about: 'Name & banner', url: 'https://gamebanana.com/studios/settings/identity/7', unset: true, count: 2 }] }] });
  expect(fetch.mock.calls.map(([url]) => new URL(url).search)).toEqual(['?info', '']);
});

test('groups in a list, with items by number', async () => {
  answers(granted(), reply({ _aCategories: [{ 3: identity }] }));
  expect(await loadGuildPortal('Studio', 7)).toMatchObject({ groups: [{ name: '', items: [{ title: 'Identity' }] }] });
});

test('a refusal is not a failure, and asks no further', async () => {
  const fetch = answers(reply({ _sErrorCode: 'ACCESS_DENIED', _sErrorMessage: 'You are not a leader' }, 400));
  expect(await loadGuildPortal('Studio', 7)).toEqual({ refused: 'You are not a leader' });
  expect(fetch).toHaveBeenCalledTimes(1);
  answers(reply({ _bAccessIsGranted: false }));
  expect(await loadGuildPortal('Studio', 7)).toEqual({ refused: '' });
});

test.each([{}, { _aCategories: null }, { _aCategories: [] }, { _aCategories: { A: 'text' } }])('%j is not a list', async (list) => {
  answers(granted(), reply(list));
  await expect(loadGuildPortal('Studio', 7)).rejects.toMatchObject({ kind: 'shape' });
});

test('a server that fails is a failure', async () => {
  answers(reply({ _sErrorMessage: 'Oops' }, 503));
  await expect(loadGuildPortal('Studio', 7)).rejects.toMatchObject({ status: 503 });
});
