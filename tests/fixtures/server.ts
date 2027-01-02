import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { DETECTOR, GENERIC, mistakesIn, modForm, refusal, refusedForm, UPLOAD_TOKENS } from './forms.ts';
import { answerGuild, guildMenu } from './guilds.ts';
import { answer, artwork } from './lists.ts';
import { answerMember, memberMenu } from './members.ts';
import { answerPost, answerPosted, type Posted } from './posts.ts';

export const PORT = 17200;
export const SITE = `http://localhost:${PORT}`;

const API = join(import.meta.dirname, 'api');

export interface Reply {
  status?: number;
  /** An object is sent as JSON, a string as a web page. */
  body?: unknown;
  delayMs?: number;
  /** Takes the request as usual, and breaks the connection instead of answering. */
  drop?: boolean;
}
export interface Hit {
  method: string;
  /** `/apps/123` for a page, `Member/UiConfig` for data, `files.localhost/style-1.css` for a file server. */
  path: string;
  query: string;
  body: string;
  /** Whether the login cookie came along. */
  loggedIn: boolean;
  headers: IncomingHttpHeaders;
}
/** A picture or a file that arrived whole. */
export interface Arrived {
  kind: 'picture' | 'file';
  name: string;
  bytes: Buffer;
  /** What the form has to send for it: a ticket, or a row and a receipt. */
  given: string[];
}
export interface FakeSite {
  hits: Hit[];
  arrived: Arrived[];
  /** What was posted with the form, with everything that was sent for it. */
  posted: Posted[];
  count(path: string, method?: string): number;
  /** `/style-1.css` for a file on a file server. A function can answer by what is asked for, and gives nothing to leave it to the usual answer. */
  set(path: string, reply: Reply | ((query: URLSearchParams, method: string) => Reply | undefined)): void;
  reset(): void;
  close(): Promise<void>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STYLES = `
  * { box-sizing: content-box; }
  body { margin: 0; font: 20px serif; color: navy; }
  h1 { overflow-wrap: anywhere; }
  a, button { color: orange; text-transform: uppercase; }
  button { background: red; }
  #PrimaryNav { height: 60px; background: teal; }
  #SecondaryNav { position: fixed; top: 0; right: 0; height: 60px; }
  #MainContent { margin: 0 auto; padding: 16px; max-width: 1200px; }`;

const MEMBER_HEAD = `<link rel="stylesheet" href="http://webfiles.localhost:${PORT}/css/Profile.css?1">`;
const FORM = `<form method="post"><label>Name <input name="x7f3" value="Sam"></label><button>Save</button></form>`;

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="slategray"/></svg>';

/** Ten seconds of silence. */
const SOUND = (() => {
  const samples = 80_000;
  const file = Buffer.alloc(44 + samples, 128);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + samples, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(8000, 24);
  file.writeUInt32LE(8000, 28);
  file.writeUInt16LE(1, 32);
  file.writeUInt16LE(8, 34);
  file.write('data', 36);
  file.writeUInt32LE(samples, 40);
  return file;
})();

function page(path: string): [string, string] {
  if (path === '/challenge') return ['<!doctype html><title>Just a moment...</title><h1>Checking your browser</h1>', ''];
  const [, slug, number] = /^\/(members|studios|clubs)\/(\d+)$/.exec(path) ?? [];
  const id = Number(number);
  return [
    `<!doctype html><html><head><title>Original</title><style>${STYLES}</style>${id ? MEMBER_HEAD : ''}</head><body>
    <div id="BodyWrapper"><nav id="PrimaryNav"><a href="/">GameBanana</a><div id="SiteMenu">Menu</div></nav>
    <section id="MainContent"><h1>Original ${path}</h1>
    ${path.startsWith('/members/settings/') ? FORM : ''}${slug === 'members' ? memberMenu(id) : slug ? guildMenu(slug, id) : ''}</section>`,
    `<div id="PageFooter">Footer</div></div><aside id="SecondaryNav">Icons</aside><script src="/late.js"></script></body></html>`,
  ];
}

export async function startServer(port = PORT): Promise<FakeSite> {
  const replies = new Map<string, Parameters<FakeSite['set']>[1]>();
  const hits: Hit[] = [];
  /** The forms that are open. Each can be sent once. */
  const open = new Set<string>();
  const arrived: Arrived[] = [];
  const posted: Posted[] = [];
  /** The files of which not all pieces are there, by name. */
  const pieces = new Map<string, Buffer>();
  let resets = 0;

  // GameBanana lets browsers keep what it tells guests, and nothing it tells members.
  const send = (res: ServerResponse, status: number, type: string, body: string) =>
    res
      .writeHead(status, {
        'content-type': type,
        'cache-control': body.includes('"_bIsLoggedIn":false') ? 'public, max-age=600' : 'no-store',
      })
      .end(body);

  /** Gives the answer a test has set, and tells whether there was one. */
  async function sendSet(res: ServerResponse, path: string, query: URLSearchParams, method: string): Promise<boolean> {
    const set = replies.get(path);
    const reply = typeof set === 'function' ? set(query, method) : set;
    if (reply?.delayMs) await sleep(reply.delayMs);
    if (reply?.drop) res.writeHead = () => res.destroy();
    if (typeof reply?.body === 'string') send(res, reply.status ?? 200, 'text/html', reply.body);
    else if (reply?.body !== undefined) send(res, reply.status ?? 200, 'application/json', JSON.stringify(reply.body));
    else if (reply?.status && reply.status >= 400) send(res, reply.status, 'application/json', '{"_sErrorCode":"FAILED"}');
    else return false;
    return true;
  }

  async function data(res: ServerResponse, path: string, query: URLSearchParams, method: string) {
    if (await sendSet(res, path, query, method)) return;
    const made = answerPosted(path, query, posted) ?? answer(path, query, method) ?? answerMember(path, query, method) ?? answerGuild(path, query, method) ?? answerPost(path, query, method);
    if (made !== undefined) return send(res, 200, 'application/json', JSON.stringify(made));
    if (method !== 'GET') return send(res, 200, 'application/json', '{}');
    const file = join(API, `${path}.json`);
    if (existsSync(file)) {
      const saved = readFileSync(file, 'utf8');
      return send(res, 200, 'application/json', query.has('_sUrl') ? JSON.stringify({ ...JSON.parse(saved), ...artwork(query) }) : saved);
    }
    send(res, 404, 'application/json', '{"_sErrorCode":"NOT_FOUND"}');
  }

  /** The files of members are passed on to another server, and only that one lets pages read them. */
  async function file(res: ServerResponse, server: string, path: string, query: string) {
    if (path === '/js/Generic.js') return send(res, 200, 'text/javascript', GENERIC);
    if (path === '/js/Bab.js' && !replies.has(path)) return send(res, 200, 'text/javascript', DETECTOR);
    if (server === 'files.localhost') return void res.writeHead(302, { location: `http://cache1.localhost:${PORT}${path}${query}` }).end();
    const reply = replies.get(path);
    if (typeof reply !== 'object') return void res.writeHead(404).end();
    if (reply.delayMs) await sleep(reply.delayMs);
    const type = path.endsWith('.css') ? 'text/css' : 'font/woff2';
    res.writeHead(reply.status ?? 200, { 'content-type': type, 'access-control-allow-origin': '*' }).end(reply.body as string | Buffer);
  }

  /** Takes a picture, or a file that can come in pieces, and answers as GameBanana does. */
  async function upload(res: ServerResponse, kind: Arrived['kind'], headers: IncomingHttpHeaders, body: Buffer<ArrayBuffer>) {
    const say = (file: object) => send(res, 200, 'application/json', JSON.stringify({ files: [file] }));
    // GameBanana's own page sends this with jQuery.
    if (headers['x-requested-with'] !== 'XMLHttpRequest') return say({ error: 'Not from the page' });
    const form = await new Response(body, { headers: { 'content-type': headers['content-type'] ?? '' } }).formData();
    const field = kind === 'picture' ? 'd' : 'sdpid';
    const file = form.get('files[]');
    if (form.get(field) !== UPLOAD_TOKENS[field] || !(file instanceof File)) return say({ error: 'Upload was <b>invalid</b>' });
    const { name } = file;
    const _sFile = `${randomUUID().slice(0, 13)}${/\.\w+$/.exec(name)?.[0] ?? ''}`;
    let bytes = Buffer.from(await file.arrayBuffer());
    const [, start, end, whole] = (/^bytes (\d+)-(\d+)\/(\d+)$/.exec(headers['content-range'] ?? '') ?? []).map(Number);
    if (whole) {
      const before = start ? (pieces.get(name) ?? Buffer.alloc(0)) : Buffer.alloc(0);
      const isNext = before.length === start && end! - start! + 1 === bytes.length && headers['content-disposition'] === `attachment; filename="${encodeURI(name)}"`;
      if (!isNext) return say({ error: 'A piece does not fit' });
      bytes = Buffer.concat([before, bytes]);
      pieces.set(name, bytes);
      if (bytes.length < whole) return say({ _sFile, _nFilesize: bytes.length });
      pieces.delete(name);
    }
    if (kind === 'picture') {
      const _sTicketId = randomUUID();
      arrived.push({ kind, name, bytes, given: [_sTicketId] });
      return say({ _sFile, _sTicketId, _sCaption: '' });
    }
    const [_idFileRow, _sUploadReceiptId] = [1_700_001 + arrived.length, randomUUID()];
    arrived.push({ kind, name, bytes, given: [String(_idFileRow), _sUploadReceiptId] });
    say({ _sFile, _idFileRow, _sUploadReceiptId, _nFilesize: bytes.length, _tsDateAdded: Math.floor(Date.now() / 1000) });
  }

  /** Gives the form for a mod, or takes it once and goes to the new post. With a mistake the form comes back. */
  function modPage(res: ServerResponse, method: string, game: number, type: string | undefined, body: string) {
    const token = randomUUID();
    const give = (html: string) => {
      open.add(token);
      send(res, 200, 'text/html; charset=utf-8', html);
    };
    if (method !== 'POST') return give(modForm(game, token));
    const entries = type === 'application/x-www-form-urlencoded' ? [...new URLSearchParams(body)] : [];
    const isOpen = open.delete(entries.find(([name]) => name === 'FormName')?.[1] ?? '');
    const mistakes = mistakesIn(entries);
    if (!isOpen || Object.keys(mistakes).length) return give(refusedForm(game, token, mistakes));
    const id = 900_001 + posted.length;
    posted.push({ id, game, at: Math.floor(Date.now() / 1000), entries });
    res.writeHead(302, { location: `/mods/${id}` }).end();
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, SITE);
    const chunks: Buffer[] = [];
    try {
      for await (const chunk of req) chunks.push(chunk);
    } catch {
      // The page was left halfway an upload.
      return;
    }
    const bytes = Buffer.concat(chunks);
    const body = bytes.toString();
    const isData = url.pathname.startsWith('/apiv13/');
    const [, server] = /^(\w+\.localhost)(?=:|$)/.exec(req.headers.host ?? '') ?? [];
    const path = isData ? url.pathname.slice('/apiv13/'.length) : (server ?? '') + url.pathname;
    const method = req.method!;
    if (path === '/favicon.ico') return void res.writeHead(204).end();
    if (path === '/late.js') return send(res, 200, 'text/javascript', 'document.documentElement.dataset.late = "1"');
    hits.push({ method, path, query: url.search, body, loggedIn: /\blogin=yes\b/.test(req.headers.cookie ?? ''), headers: req.headers });
    if (server) return file(res, server, url.pathname, url.search);
    if (isData) return data(res, path, url.searchParams, method);
    if (path.startsWith('/pictures/')) return send(res, 200, 'image/svg+xml', PICTURE);
    if (/^\/sounds\/.+\.wav$/.test(path)) return void res.writeHead(200, { 'content-type': 'audio/wav' }).end(SOUND);
    const uploaded = method === 'POST' && ({ '/responders/jfu': 'picture', '/responders/jfuare': 'file' } as const)[path];
    if (uploaded) {
      const round = resets;
      const isSent = await sendSet(res, path, url.searchParams, method);
      // A slow one of the test before this one does not arrive in this one.
      if (isSent) return;
      if (round !== resets) return void res.destroy();
      return upload(res, uploaded, req.headers, bytes);
    }
    // Set for the extension, which reads some pages. The visitor still gets one.
    if (req.headers['sec-fetch-dest'] !== 'document' && (await sendSet(res, path, url.searchParams, method))) return;
    if (path === '/mods/add') return modPage(res, method, Number(url.searchParams.get('gameid')), req.headers['content-type'], body);
    if (path === '/requests/add') return send(res, 200, 'text/html; charset=utf-8', refusal('Add Request', "You don't have enough points (50) to make a Request!"));
    // The end comes later than the start, as on the real site, so a stopped page can be told apart.
    const [start, end] = page(path);
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'set-cookie': 'login=yes; Path=/; HttpOnly; SameSite=Strict',
    });
    res.write(start);
    await sleep(150);
    res.end(end);
  });
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(port, resolve));

  return {
    hits,
    arrived,
    posted,
    count: (path, method = 'GET') => hits.filter((h) => h.path === path && h.method === method).length,
    set: (path, reply) => void replies.set(path, reply),
    reset() {
      resets++;
      replies.clear();
      open.clear();
      pieces.clear();
      hits.length = 0;
      arrived.length = 0;
      posted.length = 0;
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
