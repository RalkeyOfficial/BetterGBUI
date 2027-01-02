# Testing

`npm run test:all` runs every check in the right order: types, unit tests, the test build, then the browser tests in Chromium and Firefox. Do that before a commit.

- Vitest and Playwright do not check types, so a misspelled option in a test makes it pass without testing anything. Run `npm run check` after changing a test too.
- See a new test fail before it passes. For a fix in the styling, take the style away once and see the test catch it.
- Each build has its own folder in `.output`: `-dev` for `npm run dev`, `-test` for the browser tests, and no ending for `npm run build`. They do not get in each other's way, so leave a running `npm run dev` alone. It restarts when `wxt.config.ts` changes, which opens a browser window on the developer's screen, so say so before changing that file.

## On the real site

These use the normal build, so run `npm run build` first. Both only read. With `--account`, close the `browser` tools first, because only one program can use the profile at a time.

- `node scripts/check-live.mjs` checks that GameBanana still answers the way the extension expects. Add `lists`, `posts`, `members`, `guilds` or `cache` to check only that part. `forms --account` compares GameBanana's forms for a new post with `tests/fixtures/forms.ts` and the table in `docs/gamebanana-forms.md`. `cache` counts what our pages ask, and fails when that is more than before or when something known is asked again.
- `node scripts/look.mjs` takes pictures of our pages, wide and on a phone, and reports errors and sideways scrolling. The pictures go to `.mockups/ours/`, which git ignores. Look at every one of them.

  ```
  node scripts/look.mjs /games/6498 /mods/440088
  node scripts/look.mjs /tools/123 --account --click Admin
  ```

## In Firefox

A content script's `fetch` cannot go to sites the extension has no permission for, not even to those that allow every page. `content.fetch` can. The tests do not see this, because they only use one site, so look at a change that reads something from another site in Firefox on the real one.

Selenium begins and ends real dragging, but tells only our `bgbui-view` what the mouse is over, and never that something was dropped. `tests/firefox/credits.test.mjs` shows how a test does that part itself.

## Styling

All styles end up in one file, also those in a component. A class name with a common word, such as `about`, can hit a part of another page, so search for the name before using it.
