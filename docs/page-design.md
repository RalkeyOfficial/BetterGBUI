# Designing a page

GameBanana's own page comes first. No mockup, design or code for a page before the steps under "Look" and "Understand" are done for that page. The data its requests return is not enough: it says nothing about which controls there are, what stands out or how the page behaves. This also counts for a page that joins a design later.

## Look

1. Run `node scripts/inspect-page.mjs` with the pages to look at. Write each page as the part of its address after `https://gamebanana.com`, and give as many as needed, with a space between them. For example, this looks at the page of a game and at the search results for "sonic":

   ```
   node scripts/inspect-page.mjs /games/6498 "/search?_sSearchString=sonic"
   ```

   Put quotes around an address that contains `?` or `&`. For every page the script saves screenshots at desktop and phone width, and a `notes.md` with the breadcrumbs, tabs, controls with their choices, blocks and data requests. They go to `.mockups/originals/`, which git ignores.
2. Look at every screenshot from top to bottom, not only the first.
3. The script visits as a guest. For what only members see, use the `browser` tools as described in `docs/browser.md`. Look at a page as its owner as well when it can have one, with a post of the developer: an owner gets other controls, notices and tabs than a member. What the developer's account cannot show is in GameBanana's scripts, where `_bAccessorIsSubmitter`, `isSelf`, `hasAccess` and `config` mark those parts.
4. Open what is closed: menus, dropdowns, advanced options, tabs and "show more". Use each control once and see what changes on the page and in the requests. Never submit anything that others can see or that changes the account.
5. Wait and watch for things that happen by themselves, such as a carousel that moves on, and measure their timing.
6. Follow every link and button to where it ends. One that ends at an error, or at something the visitor has to unlock or turn on first, needs a design for that state. Find out when it happens.
7. Look at more than one example when pages differ, such as a large and a small game, or a guest and a member.

## Understand

Before designing, write down for the page:

- what people come here to do, and what GameBanana shows first and largest;
- every block, tab, control and label, what it does and which request is behind it;
- what each state looks like: empty, loading, sensitive content, logged out, locked, turned off.

Turn that into a table with a row for everything on GameBanana's page and where it goes in the new design. When something is left out or moved to a less visible place, the row says so and why.

## Design

- Nothing disappears silently. Show the user the table's moved and left out rows together with the mockup.
- Keep it recognisable. Someone who knows GameBanana has to find a control without help, so keep its name, its place in the order and the kind of control, unless there is a clear reason to change it. Say so when it changes.
- Every page is reachable through something visible in the mockup. Tell the user how to get to each new page.
- Say which parts of a mockup are filled in and which are not.

## Check

Put the finished mockup next to GameBanana's screenshots and go through the table once more, row by row. Try each row in the mockup instead of assuming it is there. Only then show it to the user.

## After building

- Have someone who did not build it compare the mockup with the finished page: every block, control, state and tab, wide and on a phone, as a guest, as a member and as the owner. Tell a reviewer where the mockup is, because the design document does not hold every detail of it.
- What got lost by accident is put back. What came out different on purpose is told to the user.
- Look at what is on the screen and not only in the code. A style can be there and still lose to another one.
