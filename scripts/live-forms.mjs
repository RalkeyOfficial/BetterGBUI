// Part of check-live.mjs: whether GameBanana's forms for a new post still are as we know them. It reads them the way our page does, and never sends one.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { GENERIC, modForm } from '../tests/fixtures/forms.ts';
import { root } from './live-browser.mjs';

/** A game without mod managers, like the one of the made-up form. */
const GAME = 6498;
/** Each form is a page of a few MB. */
const AT_ONCE = 4;
const SLUGS = {
  Mod: 'mods', Tool: 'tools', Sound: 'sounds', Script: 'scripts', Spray: 'sprays', Model: 'models', WiP: 'wips', Concept: 'concepts', Project: 'projects', Tutorial: 'tuts', Contest: 'contests', Jam: 'jams',
  Event: 'events', Ware: 'wares', App: 'apps', Review: 'reviews', Wiki: 'wikis', Bug: 'bugs', Game: 'games', Question: 'questions', Thread: 'threads', Idea: 'ideas', 'Status update': 'statusupdates',
};
/** Lists of which the choices belong to the game, the member or the moment. */
const CHANGING = ['Studio', 'ContributingStudios', 'Contest', 'Jam', 'Wip', 'Project'];

/** Our own code for reading a form, to run inside a page. */
async function ourCode() {
  const entry = 'bgbui-forms';
  const files = ['frame', 'write'].map((name) => `export * from ${JSON.stringify(join(root, 'src/form', `${name}.ts`))};`).join('\n');
  const built = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [{ name: entry, resolveId: (id) => (id.endsWith(entry) ? entry : null), load: (id) => (id === entry ? files : null) }],
    build: { write: false, minify: false, lib: { entry, name: 'bgbuiForms', formats: ['iife'], fileName: entry } },
  });
  return [built].flat()[0].output[0].code;
}

/** The ids of the parts of each kind, from the table in docs/gamebanana-forms.md. */
function partsInDocs() {
  const kinds = Object.keys(SLUGS);
  const parts = Object.fromEntries(kinds.map((kind) => [kind, []]));
  const table = readFileSync(join(root, 'docs/gamebanana-forms.md'), 'utf8').split('## The parts')[1].split('\n## ')[0];
  for (const [, id, said] of table.matchAll(/^\| `(\w+)` \| ([^|]+) \|/gm)) {
    const [, allBut, names] = /^(All but |All$)?(.*)$/.exec(said.trim());
    const named = names.split(', ').filter(Boolean);
    const strange = named.filter((name) => !kinds.includes(name));
    if (strange.length) throw new Error(`docs/gamebanana-forms.md names an unknown kind: ${strange.join(', ')}`);
    for (const kind of kinds) if (allBut ? !named.includes(kind) : named.includes(kind)) parts[kind].push(id);
  }
  return parts;
}

/** What a form looks like, without anything that is typed, secret or about the member. With `html` that page is read and nothing is loaded. */
const shapeOf = (page, slug, game, html = null) =>
  page.evaluate(
    async ([slug, game, html, changing]) => {
      const { openForm, strange } = globalThis.bgbuiForms;
      const load = globalThis.fetch;
      if (html) globalThis.fetch = async () => new Response(html);
      const started = performance.now();
      try {
        const copy = await openForm(slug, game, new AbortController().signal);
        const parts = copy.parts.map(({ id, name, required, locked, fields }) => ({
          id,
          required,
          locked,
          fields: fields.map((one) => [one.name.slice(name.length), one.kind, one.max, ...(changing.includes(id) ? [] : one.options.map(([value]) => value))].join(' ')),
        }));
        const limits = (one) => one && { ...one, token: Boolean(one.token) };
        return { parts, limits: [limits(copy.pictures), limits(copy.files)], strange: strange(copy), ms: Math.round(performance.now() - started) };
      } catch (error) {
        return { failed: error.said ?? error.message };
      } finally {
        globalThis.fetch = load;
      }
    },
    [slug, game, html, CHANGING],
  );

const without = (some, others) => some.filter((one) => !others.includes(one));

export async function checkForms(page, check) {
  await page.evaluate(`${await ourCode()}; globalThis.bgbuiForms = bgbuiForms;`);
  const known = partsInDocs();

  // The made-up form stands for the real one in every test.
  const made = await shapeOf(page, 'mods', 0, modForm().replace(/<script src="[^"]+Generic\.js[^"]*"><\/script>/, () => `<script>${GENERIC}</script>`));
  const real = await shapeOf(page, 'mods', GAME);
  check('the made-up form of the tests can be read', !made.failed, made.failed);
  check('the form for a mod can be read', !real.failed, real.failed);
  if (made.failed || real.failed) return;
  console.log(`      it took ${real.ms} ms`);
  check('our page can use the form for a mod', real.strange.length === 0, real.strange.join(', '));
  check('the uploads of a mod have the known limits', JSON.stringify(real.limits) === JSON.stringify(made.limits), JSON.stringify(real.limits));
  for (const part of real.parts) {
    const ours = made.parts.find(({ id }) => id === part.id);
    check(`${part.id} of a mod is as known`, JSON.stringify(part) === JSON.stringify(ours), ours ? `${JSON.stringify(part)} and not ${JSON.stringify(ours)}` : 'this part is new');
  }
  const gone = without(made.parts.map(({ id }) => id), real.parts.map(({ id }) => id));
  check('no part of a mod is gone', gone.length === 0, gone.join(', '));

  const others = Object.entries(SLUGS).filter(([kind]) => kind !== 'Mod');
  const found = { Mod: real };
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next = others.shift(); next; next = others.shift()) found[next[0]] = await shapeOf(page, next[1], GAME);
  }));
  for (const kind of Object.keys(SLUGS)) {
    const { failed, parts } = found[kind];
    if (failed) {
      check(`the form for a ${kind} can be read`, false, failed);
      continue;
    }
    const ids = parts.map(({ id }) => id);
    const wrong = [...without(ids, known[kind]).map((id) => `${id} is new`), ...without(known[kind], ids).map((id) => `${id} is gone`)];
    check(`${kind}: has the parts of the document`, wrong.length === 0, wrong.join(', '));
  }
}
