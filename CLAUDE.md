# BetterGBUI

A browser extension for Firefox and Chrome that replaces GameBanana's interface with a simpler, modern one without losing features.

- Before using the `browser` tools or a logged-in GameBanana session, read `docs/browser.md`.
- The stages, what is next and what was left for later are in `docs/roadmap.md`. Keep it up to date when a stage is done.
- GameBanana's settings and account pages are listed in `docs/gamebanana-settings.md`.
- GameBanana's own menus, their new places and the data requests behind them are in `docs/gamebanana-navigation.md`.
- GameBanana's forms for making and changing a post, with their parts, values and answers, are in `docs/gamebanana-forms.md`.
- Before designing or mocking up a page, see and understand GameBanana's own version first, as described in `docs/page-design.md`.
- Before loading something from GameBanana or changing something there, read `docs/loading.md`.
- npm is the package manager.
- TypeScript stays on 5.9, because `vue-tsc` does not work with 7.
- Before running tests, looking at our own pages on the real site or adding styles, read `docs/testing.md`.
- Run `npm run build:test` before the browser tests, they use that build and not the source.

## Commits

commits end with a `Co-Authored-By:` trailer naming the assistant. That trailer is the whole attribution: no `AI attribution:` line or other mention in the message body.