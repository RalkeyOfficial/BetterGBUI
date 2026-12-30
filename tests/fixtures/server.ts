import { existsSync, readFileSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { join } from 'node:path';

export const PORT = 47200;
export const SITE = `http://localhost:${PORT}`;

const API = join(import.meta.dirname, 'api');

export interface Reply {
  status?: number;
  /** An object is sent as JSON, a string as a web page. */
  body?: unknown;
  delayMs?: number;
}
export interface Hit {
  method: string;
  /** `/mods/123` for a page, `Member/UiConfig` for data. */
  path: string;
  query: string;
  body: string;
  /** Whether the login cookie came along. */
  loggedIn: boolean;
}
export interface FakeSite {
  hits: Hit[];
  count(path: string, method?: string): number;
  set(path: string, reply: Reply): void;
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

const FORM = `<form method="post"><label>Name <input name="x7f3" value="Sam"></label><button>Save</button></form>`;

function page(path: string): [string, string] {
  if (path === '/challenge') return ['<!doctype html><title>Just a moment...</title><h1>Checking your browser</h1>', ''];
  return [
    `<!doctype html><html><head><title>Original</title><style>${STYLES}</style></head><body>
    <div id="BodyWrapper"><nav id="PrimaryNav"><a href="/">GameBanana</a><div id="SiteMenu">Menu</div></nav>
    <section id="MainContent"><h1>Original ${path}</h1>
    ${path.startsWith('/members/settings/') ? FORM : ''}</section>`,
    `<div id="PageFooter">Footer</div></div><aside id="SecondaryNav">Icons</aside><script src="/late.js"></script></body></html>`,
  ];
}

export async function startServer(port = PORT): Promise<FakeSite> {
  const replies = new Map<string, Reply>();
  const hits: Hit[] = [];

  // GameBanana lets browsers keep what it tells guests, and nothing it tells members.
  const send = (res: ServerResponse, status: number, type: string, body: string) =>
    res
      .writeHead(status, {
        'content-type': type,
        'cache-control': body.includes('"_bIsLoggedIn":false') ? 'public, max-age=600' : 'no-store',
      })
      .end(body);

  async function data(res: ServerResponse, path: string, method: string) {
    const reply = replies.get(path);
    if (reply?.delayMs) await sleep(reply.delayMs);
    if (typeof reply?.body === 'string') return send(res, reply.status ?? 200, 'text/html', reply.body);
    if (reply?.body !== undefined) return send(res, reply.status ?? 200, 'application/json', JSON.stringify(reply.body));
    if (reply?.status && reply.status >= 400) return send(res, reply.status, 'application/json', '{"_sErrorCode":"FAILED"}');
    if (method !== 'GET') return send(res, 200, 'application/json', '{}');
    const file = join(API, `${path}.json`);
    if (existsSync(file)) return send(res, 200, 'application/json', readFileSync(file, 'utf8'));
    send(res, 404, 'application/json', '{"_sErrorCode":"NOT_FOUND"}');
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, SITE);
    let body = '';
    for await (const chunk of req) body += chunk;
    const isData = url.pathname.startsWith('/apiv13/');
    const path = isData ? url.pathname.slice('/apiv13/'.length) : url.pathname;
    const method = req.method!;
    if (path === '/favicon.ico') return void res.writeHead(204).end();
    if (path === '/late.js') return send(res, 200, 'text/javascript', 'document.documentElement.dataset.late = "1"');
    hits.push({ method, path, query: url.search, body, loggedIn: /\blogin=yes\b/.test(req.headers.cookie ?? '') });
    if (isData) return data(res, path, method);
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
    count: (path, method = 'GET') => hits.filter((h) => h.path === path && h.method === method).length,
    set: (path, reply) => void replies.set(path, reply),
    reset() {
      replies.clear();
      hits.length = 0;
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
