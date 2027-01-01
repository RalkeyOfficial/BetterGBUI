# Loading from GameBanana

Everything we ask GameBanana goes through TanStack Query, so what is known shows at once and a change shows everywhere. Known data counts as fresh for one minute and is forgotten 10 minutes after the last use. Both numbers stand in `src/queries/client.ts`.

## Loading something new

| For | Use |
| --- | --- |
| One part of a page | `useLoad(load, key)` in `src/ui/browse/useLoad.ts`. It gives `data`, `failed` and `retry` |
| A list that grows page by page | `useList(key, source)` in `src/ui/browse/useList.ts` |
| Only the first page of a list, or its number | `useFirstPage(key, source)`, with the same key as the list, so both share one request |
| What a whole page is about, such as a post or a member | `useLoad` with `useShown` in `src/ui/views/useShown.ts` |
| `Member/UiConfig` of a page, with its style or artwork | `loadConfig(path, FRESH)` in `src/api/config.ts`, so it shares the request of the account |
| Something in a plain function that hardly changes, such as categories | `kept(key, load)` in `src/queries/client.ts`. It stays for as long as the page is open |

- Give the `signal` on to `apiGet`, so leaving the page cancels the request.
- Give the key as a function that reads what it depends on. Another key loads anew by itself.
- A third argument of `useLoad` says when to load, for what waits for something else or for a member who is logged in.
- With `always` it asks again each time it opens, as the menus in the bar do. What is known shows meanwhile.

## Keys

The names stand in `src/queries/keys.ts`. What belongs to something starts with its key, as in `[...keys.member(5), 'likes']`, because marking `keys.member(5)` as old then marks all of that too. Everything the answer depends on belongs in the key: the order, the filters, and the id of the visitor when each visitor gets something else.

## After a change

1. Do it with `useAct(act, changes)`. `changes` gives the keys of everything else that shows it, from `after` in `src/queries/changes.ts`. Add a line there for a new kind of change.
2. Change what is on screen with `change(…)` of `usePost`, `useMember` or `useTalk`, with `add`, `change` and `drop` of a list, or with `write(key, …)`. Never write to a loaded object itself, because the change is then lost on the next visit.

What is marked old is not asked again while it is on screen, so nothing jumps. It is asked the next time it opens. Without a clear answer from GameBanana everything is marked old, because the change may have worked.

`useAct` does this with `madeOld`. When the screen has to show how it is on GameBanana now, such as a list after a new entry, call `askAgain`. It asks at once for what is on screen, marks the rest old, and is done when all of it has answered or failed, so something can wait for it. Leaving what shows it cuts the request off. When one answer has to be waited for even then, follow with `askWhileOld`, as a todo does, which stays busy until its list is as it is on GameBanana.

A form for something that others can have changed starts after `askFirst`. That asks for it again, waits three seconds at most, and tells whether an answer came. After that the form does not follow what comes in.

`useAct` and `write` also tell the other tabs of the browser, through `src/queries/tabs.ts`. Only keys are sent, because scripts of GameBanana can read and fake them.

## Things to know

- A list opened by a link starts at its first page. With Back it comes back as long as it was, and is only asked again when a change made it old.
- A refresh that fails leaves what is on screen. `failed` is only true when there is nothing to show.
- An event of a component is lost once it left the screen. What an act changed therefore goes through a function, such as `change` or `write`.
- What is read once in the setup of a component does not follow a refresh. Use `computed`.
- A `watch` on something loaded needs `immediate`, because it can be there already.
- In a unit test, call `queryClient.clear()` after each test.
