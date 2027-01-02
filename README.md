# BetterGBUI

A browser extension for Firefox and Chrome that gives GameBanana a simpler, modern interface without taking features away.

It is built in stages, see [docs/roadmap.md](docs/roadmap.md). So far it has:

- A new top bar on every page, with clearly named menus that open on click.
- New pages for finding things: home, games, a game with all its sections and categories, every list, search and the community.
- New pages for mods and every other kind of post, with downloads, updates, issues, comments, stamps and everything else a member can do there. You add and change the updates and todos of your own posts there too. Comments have an editor with formatting, a source view and keyboard shortcuts.
- A new form for posting a mod, in eight steps with an explanation at everything. It keeps your files and pictures in your own order, fills in the license you choose, and shows the post before it goes out. What you did not finish stays on your computer.
- New pages for members, with everything they posted, their network, medals and lists. A member's own style is taken over in the new look, and can be turned off.
- New pages for studios and clubs, with their posts, members and rules.
- One Settings page where you can search every setting by its new or its old name.
- My activity, My uploads, People and Account status, instead of two separate Control Centers.
- All pages, a searchable list of everything in GameBanana's menu and footer.

The forms for other kinds of posts and for editing a post, and the settings forms, still have GameBanana's own look below the new bar. "View original page" in the account menu brings the untouched site back for the current tab.

BetterGBUI only sends your data to GameBanana. The one thing it gets elsewhere are the pictures and fonts that a member's own style uses from other sites, as GameBanana itself does. It has no analytics, and your GameBanana data stays in the tab you are using. What you are writing is kept on your computer, so you can finish it later.

## Installing it

It is not in the browser stores yet, so you have to build it. You need Node.js with npm.

```bash
npm install
npm run build
```

In Chrome, Helium and other Chromium browsers:

1. Open `chrome://extensions` and turn on "Developer mode".
2. Choose "Load unpacked" and pick the `.output/chrome-mv3` folder.

In Firefox:

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose "Load Temporary Add-on" and pick `.output/firefox-mv2/manifest.json`.

Firefox forgets a temporary add-on when it restarts, so you have to load it again each time.

After a new build, reload the extension on the same page and then reload GameBanana.

## Development

`npm run dev` opens your default browser on GameBanana with the extension loaded, and updates it when you change the code. `npm run dev:firefox` does the same in Firefox. If your default browser does not fit, WXT looks for one that does.

This browser has its own profile, so you have to log in on GameBanana once. The login stays in `.wxt/`, which git ignores. To choose another browser, make a `web-ext.config.ts`:

```ts
import { defineWebExtConfig } from 'wxt';

export default defineWebExtConfig({ binaries: { chrome: '/usr/bin/brave' } });
```

The checks:

```bash
npm run check         # types
npm test              # unit tests
npm run build:test    # builds the extension for the browser tests
npm run test:e2e      # browser tests in Chromium
npm run test:firefox  # browser tests in Firefox
npm run test:all      # all of the above, in this order
```

The browser tests use a made-up GameBanana on your own computer, so they need no account. Run `npx playwright install chromium` once before the Chromium tests, and `npm run build:test` again after every change to the extension.

`node scripts/check-live.mjs` checks that the real site still works the way the extension expects. It uses the normal build, so run `npm run build` first. It only reads, and it blocks anything that would change something. `node scripts/look.mjs /games/6498` takes pictures of our own pages there, see [docs/testing.md](docs/testing.md).

The designs are in [docs/superpowers/specs](docs/superpowers/specs). To let Claude Code use GameBanana with your account, see [docs/browser.md](docs/browser.md).
