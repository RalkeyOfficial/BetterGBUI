import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { sendFile, sendPicture, versionIn } from '../../src/form/upload';
import { json } from './fetch';

interface Sent { path: string; fields: string[]; token: unknown; name: string; bytes: Uint8Array; range: string | null; disposition: string | null; asked: string | null }
let sent: Sent[] = [];
/** What GameBanana answers, one after the other. The last one stays. */
let answers: (() => Response | Promise<Response>)[] = [];

const file = (size: number, name = 'mod.zip') => new File([Uint8Array.from({ length: size }, (_, i) => (i * 7 + (i >> 8)) % 256)], name);
const bytesOf = async (one: Blob) => new Uint8Array(await one.arrayBuffer());
const inFiles = (one: object) => json({ files: [one] });
const signal = () => new AbortController().signal;

const PICTURE = { _sFile: '6571a.png', _sTicketId: 'ticket-1', _sCaption: '' };
const FILE = { _sFile: 'mod_a1b2.zip', _idFileRow: 1700001, _sUploadReceiptId: 'receipt-1', _tsDateAdded: 1767300000 };

beforeEach(() => {
  sent = [];
  answers = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const body = init.body as FormData;
    const given = body.get('files[]') as File;
    const headers = new Headers(init.headers);
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' });
    sent.push({
      path: new URL(url).pathname,
      fields: [...body.keys()],
      token: body.get('d') ?? body.get('sdpid'),
      name: given.name,
      bytes: await bytesOf(given),
      range: headers.get('content-range'),
      disposition: headers.get('content-disposition'),
      asked: headers.get('x-requested-with'),
    });
    init.signal!.throwIfAborted();
    return (answers.length > 1 ? answers.shift()! : answers[0]!)();
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('a picture goes with its token, and gives its ticket', async () => {
  answers = [inFiles(PICTURE)];
  const picture = file(3000, 'my "best" 試作.png');
  expect(await sendPicture(picture, 'token-d', signal())).toEqual({ ticket: 'ticket-1' });
  expect(sent).toEqual([{ path: '/responders/jfu', fields: ['d', 'files[]'], token: 'token-d', name: 'my "best" 試作.png', bytes: await bytesOf(picture), range: null, disposition: null, asked: 'XMLHttpRequest' }]);
});

test('a file up to the size of a piece goes in one', async () => {
  answers = [inFiles(FILE)];
  const parts: number[] = [];
  expect(await sendFile(file(1_048_576), 'token-s', signal(), (part) => parts.push(part))).toEqual({ row: '1700001', receipt: 'receipt-1' });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ path: '/responders/jfuare', fields: ['sdpid', 'files[]'], token: 'token-s', range: null, disposition: null });
  expect(parts).toEqual([1]);
});

test('a larger file goes in pieces, in order, of which the last one counts', async () => {
  answers = [inFiles({ _sFile: 'x' }), inFiles({ _sFile: 'x' }), inFiles({ ...FILE, _nFilesize: 3_000_000 })];
  const whole = file(3_000_000, '試作 "v2".zip');
  const parts: number[] = [];
  expect(await sendFile(whole, 'token-s', signal(), (part) => parts.push(part))).toMatchObject({ row: '1700001' });
  expect(sent.map((one) => one.range)).toEqual(['bytes 0-1048575/3000000', 'bytes 1048576-2097151/3000000', 'bytes 2097152-2999999/3000000']);
  expect(new Set(sent.map((one) => one.disposition))).toEqual(new Set(['attachment; filename="%E8%A9%A6%E4%BD%9C%20%22v2%22.zip"']));
  expect(sent.every((one) => one.name === whole.name && one.token === 'token-s')).toBe(true);
  expect(Buffer.concat(sent.map((one) => one.bytes)).equals(Buffer.from(await bytesOf(whole)))).toBe(true);
  expect(parts).toEqual([1_048_576 / 3_000_000, 2_097_152 / 3_000_000, 1]);
});

test('half a letter in a name does not stop the file', async () => {
  answers = [inFiles(FILE)];
  await sendFile(file(1_048_577, 'a\ud800b.zip'), 't', signal(), () => {});
  expect(sent[0]!.disposition).toBe('attachment; filename="a_b.zip"');
});

test('a refusal in the middle ends it, with the words of GameBanana as plain text', async () => {
  answers = [inFiles({ _sFile: 'x' }), inFiles({ error: 'Not <b>allowed</b> &amp; gone' })];
  await expect(sendFile(file(3_000_000), 't', signal(), () => {})).rejects.toThrow(/^GameBanana did not take it: Not allowed & gone$/);
  expect(sent).toHaveLength(2);
  answers = [inFiles({ error: 'Too wide' })];
  await expect(sendPicture(file(10), 't', signal())).rejects.toThrow(/^GameBanana did not take it: Too wide$/);
});

test('an answer without a ticket, a row or a receipt is no success', async () => {
  for (const answer of [{ ...FILE, _idFileRow: undefined }, { ...FILE, _idFileRow: 0 }, { ...FILE, _sUploadReceiptId: '' }]) {
    answers = [inFiles(answer)];
    await expect(sendFile(file(10), 't', signal(), () => {})).rejects.toThrow('GameBanana gave no receipt for it. Try again.');
  }
  for (const answer of [inFiles({ ...PICTURE, _sTicketId: null }), json({ files: [] }), json({}), json(null)]) {
    answers = [answer];
    await expect(sendPicture(file(10), 't', signal())).rejects.toThrow('GameBanana gave no receipt for it. Try again.');
  }
});

test('a file that did not arrive whole is no success', async () => {
  answers = [inFiles({ ...FILE, _nFilesize: 9 })];
  await expect(sendFile(file(10), 't', signal(), () => {})).rejects.toThrow('GameBanana did not get all of it. Try again.');
});

test('a piece that fails on the network is sent once more', async () => {
  const offline = () => Promise.reject(new TypeError('Failed to fetch'));
  answers = [inFiles({}), offline, inFiles({}), inFiles({ ...FILE, _nFilesize: 3_000_000 })];
  await sendFile(file(3_000_000), 't', signal(), () => {});
  expect(sent.map((one) => one.range?.split('-')[0])).toEqual(['bytes 0', 'bytes 1048576', 'bytes 1048576', 'bytes 2097152']);
  sent = [];
  answers = [offline];
  await expect(sendPicture(file(10), 't', signal())).rejects.toThrow('GameBanana gave no answer. Try again in a moment.');
  expect(sent).toHaveLength(2);
});

test('a piece that was sent twice only counts when GameBanana says how much it got', async () => {
  const offline = () => Promise.reject(new TypeError('Failed to fetch'));
  for (const said of [{}, { _nFilesize: 3_000_001 }]) {
    answers = [offline, inFiles({}), inFiles({}), inFiles({ ...FILE, ...said })];
    await expect(sendFile(file(3_000_000), 't', signal(), () => {})).rejects.toThrow('GameBanana did not get all of it. Try again.');
  }
});

test('a connection that breaks halfway the answer counts as one that fails', async () => {
  const broken = () => ({ ok: true, status: 200, json: () => Promise.reject(new TypeError('network error')) }) as unknown as Response;
  answers = [broken, inFiles(PICTURE)];
  expect(await sendPicture(file(10), 't', signal())).toMatchObject({ ticket: 'ticket-1' });
  expect(sent).toHaveLength(2);
});

test('what GameBanana refuses is not sent again', async () => {
  answers = [json({}, 403)];
  await expect(sendPicture(file(10), 't', signal())).rejects.toThrow('GameBanana did not take it. Try again in a moment.');
  answers = [json({ _sErrorCode: 'X', _sErrorMessage: 'Log in first' }, 403)];
  await expect(sendPicture(file(10), 't', signal())).rejects.toThrow('GameBanana did not take it: Log in first');
  answers = [() => new Response('<html>')];
  await expect(sendPicture(file(10), 't', signal())).rejects.toThrow('GameBanana gave no answer. Try again in a moment.');
  expect(sent).toHaveLength(3);
});

test('a piece has a minute, and a picture as much as its pieces would have', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  answers = [inFiles({ ...FILE, ...PICTURE })];
  await sendFile(file(1_048_577), 't', signal(), () => {});
  expect(timeout.mock.calls).toEqual([[60_000], [60_000]]);
  timeout.mockClear();
  await sendPicture(file(3_000_000), 't', signal());
  expect(timeout.mock.calls).toEqual([[180_000]]);
});

test('stopping it is not a failure, and nothing more is sent', async () => {
  const control = new AbortController();
  answers = [() => (control.abort(), Promise.reject(control.signal.reason))];
  await expect(sendFile(file(3_000_000), 't', control.signal, () => {})).rejects.toMatchObject({ name: 'AbortError' });
  expect(sent).toHaveLength(1);
});

test('an empty file and one that cannot be read are never sent', async () => {
  await expect(sendFile(file(0), 't', signal(), () => {})).rejects.toThrow('This file is empty.');
  await expect(sendPicture(file(0), 't', signal())).rejects.toThrow('This file is empty.');
  // As with a folder, or a file that was moved after it was chosen.
  const gone = file(10);
  gone.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException('gone', 'NotFoundError')) }) as unknown as Blob;
  await expect(sendFile(gone, 't', signal(), () => {})).rejects.toThrow('This file cannot be read. Choose it again.');
  expect(sent).toEqual([]);
});

test('the version is read from the name of a file', () => {
  const versions = { 'compact-numbers-1.2.zip': '1.2', 'mod_v2.0.1.7z': '2.0.1', 'skin_v3.rar': '3', 'ellen-4k.zip': '', 'skin-2024.zip': '', mod: '',
    'mod-v1.2.0-beta3.zip': '1.2.0-beta3', 'mod 1.2 beta.zip': '1.2 beta', 'mod-1.2.0-rc.1-hd.zip': '1.2.0-rc.1', 'mod_2.0rc1.7z': '2.0rc1', 'mod-1.0b2.zip': '1.0b2', 'mod_1.3a_small.zip': '1.3a', 'skin_v3-beta.rar': '3-beta', 'mod-1.2.zip': '1.2',
    // Too long for the field of GameBanana, so without it.
    'mod-10.20.30.40-beta12.zip': '10.20.30.40',
    // Other words belong to the name.
    'mod-1.2-black.zip': '1.2', 'mod-1.2-a-new-coat.zip': '1.2', 'mod-1.2-alphabet.zip': '1.2',
    // Sizes.
    'ellen-1.5x.zip': '', 'ellen 1.25 x wider.zip': '', 'ellen_1.5×.zip': '', 'ellen-1.5x-v2.1.zip': '2.1', 'mod 1.5 xmas.zip': '1.5' };
  expect(Object.fromEntries(Object.keys(versions).map((name) => [name, versionIn(name)]))).toEqual(versions);
});
