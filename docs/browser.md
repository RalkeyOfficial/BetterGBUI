# Using GameBanana through the browser

The `browser` MCP server in `.mcp.json` gives Claude a hidden Chromium browser. It has its own profile in `.browser/profile`, separate from your normal browser, so a login there survives restarts.

## Setup, once per developer

1. Install the browser: `npx -y @playwright/mcp@0.0.88 install-browser chrome-for-testing`. Run it again when the version in `.mcp.json` changes.
2. Log in: run the command below from the repo root, log in to GameBanana in the window that opens, then close the window. Do this while Claude's browser is closed, because only one program can use the profile at a time.
3. Start Claude Code in this repo and approve the `browser` server when asked. `/mcp` shows whether it is connected.

```bash
npx -y playwright@1.67.0-alpha-2026-12-17 open --user-data-dir .browser/profile https://gamebanana.com/members/account/login
```

The version in that command is the Playwright version that `@playwright/mcp` depends on. Update both together. `scripts/live-browser.mjs` opens the same profile, so its `profileBrowser` has to follow along.

To remove the login from this machine, close the browser and delete `.browser/`.

`.browser/profile` holds your live session. It is gitignored; never share or commit it.

## Rules for Claude

- The developer types the login. Never ask for, type or store a password. If the session has expired, close the browser and ask the developer to run the login command.
- Never output cookies, tokens or the login request, which contains the password.
- Looking around is free: open pages, menus and forms, and read `apiv13` responses.
- Ask first before anything that changes the account or that others can see: saving settings, liking, subscribing, posting, messaging, uploading, editing, deleting. Opening a form is fine, submitting it is not.
- `.claude/browser-guard.ts` blocks every request to GameBanana that is not a read. Once the developer has approved a specific change, lift it with `page.context().unrouteAll()` in `browser_run_code_unsafe`, then close the browser afterwards to restore it.
- Never open the Scrubber page, which deletes the account, or the logout link. The guard always blocks both.
- Keep the developer's personal data, such as email, messages and private submissions, out of committed files. Replace it with made-up values in fixtures and screenshots.
- Check that you are logged in with `/apiv13/Member/UiConfig?_sUrl=%2F`, field `_bIsLoggedIn`.
