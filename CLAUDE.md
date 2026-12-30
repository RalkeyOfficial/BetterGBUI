# BetterGBUI

A browser extension for Firefox and Chrome that replaces GameBanana's interface with a simpler, modern one without losing features.

- Before using the `browser` tools or a logged-in GameBanana session, read `docs/browser.md`.
- GameBanana's settings and account pages are listed in `docs/gamebanana-settings.md`.
- GameBanana's own menus, their new places and the data requests behind them are in `docs/gamebanana-navigation.md`.
- npm is the package manager.
- TypeScript stays on 5.9, because `vue-tsc` does not work with 7.
- Run `npm run build:test` before the browser tests, they use that build and not the source.
