---
name: verify-mt5-pnl-ui
description: Checks mt5-pnl-ui in a real browser. Use before opening a PR that touches src/, index.html, e2e/, dependencies or the build, and to see the app running with invented data.
---

# Verify mt5-pnl-ui

`npm test` runs in jsdom, which has no layout or paint, and with the worker mocked. `npm run verify` builds the app with its Content Security Policy, opens it in Chromium, Firefox and WebKit (the engine Safari uses), and decrypts an invented snapshot in the real worker. It fails on a console error, a page error or a failed request, as well as on a failed assertion.

Use only the invented fixtures that `scripts/build-e2e-fixture.mjs` writes. Never load, describe or screenshot a real snapshot.

## Run it

```
npm run verify
npm run verify -- -g "wrong passphrase"
npx playwright test --project=webkit   # one browser
```

The first run on a machine needs `npx playwright install chromium firefox webkit`.

Then look at `verify-results/screenshots/<view>.png` for each view your change affects. A pass means the assertions held, not that the page looks right. For a failure, the output names a trace, and `verify-results/report` has the whole run.

The assertions are in `e2e/app.spec.ts`, and the screenshots, which are from Chromium only, in `e2e/views.spec.ts`. A new view needs both. Import `test` from `e2e/fixture.ts`, not from Playwright, or browser errors go unnoticed. `npm run lint` checks that. A test that causes an error on purpose lists each one in `expectedProblems`.

## Look at the app

```
node scripts/build-e2e-fixture.mjs
npm run dev
```

`npm run dev` stays in the foreground, so run it in the background and wait for the `Local:` line. Open the URL it prints with whatever browser tool you have. Most cannot use the native file picker, so evaluate this in the page to choose the fixture:

```js
async () => {
  const response = await fetch("e2e/fixtures/screenshot.json.gz.age");
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File([await response.blob()], "snapshot.json.gz.age"));
  document.querySelector("main").dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer }));
}
```

Then enter the passphrase `e2e-passphrase` and unlock. For two currencies, a transfer and a balance that does not reconcile, change the fetched path to `e2e/fixtures/snapshot.json.gz.age`. Edits show up straight away, but a full reload goes back to the load screen. Stop the server when you are done.

The dev server has no Content Security Policy, which is why the `fetch` works there. Leave anything the policy could block to `npm run verify`.

## Evidence for the PR

- **`src/`, `index.html`, `vite.config.ts` or a runtime dependency**: the result of a full `npm run verify`, and what you saw in the screenshots of the views it affects.
- **A bug fix that a browser can show**: also a check that fails without the fix, and the failure it gave. Put it in `e2e/app.spec.ts` only if it needs layout, the real worker or the built page. Otherwise put it in a unit test beside the code.
- **A calculation in `src/lib/derive/`**: its unit tests are the right check. Run `npm run verify` as well, but its screenshots do not show that a figure is correct.
- **The decrypt pipeline or a view**: also the smoke test in `CONTRIBUTING.md`, which is for a person to do. Until they have, say in the PR that it has not been done.
- **A visible change to the Overview**: also the README image, regenerated with `npm run screenshot`.
- **Docs, or unit tests only**: no run, just the line below saying that nothing visible changed.

Then show what changed on screen:

- **A visible change**: before and after screenshots of only the views that changed, side by side.
- **Movement, such as an animation or a loading state**: a short video, only when a still image cannot show it.
- **Nothing visible changed**: no images, just one line saying so.

An attached file is public when the repository is, so show only the invented fixtures, never a real snapshot or a real figure. Never commit these files; the README image from `npm run screenshot` is separate. Save them outside the repository, in `<media>` below.

Commit your work, run `git switch --detach "$(git merge-base origin/main HEAD)"`, and serve the app as above and save `before.png`. Then `git switch -`, serve it again and save `after.png`. Let charts finish drawing first.

Show only what changed, or it will be too small to see in the table: use a small window, or give `screenshot` a selector to crop to one element. A video needs a window at least 500 wide. Leave out the `video` lines if you do not need one:

```
npx --no-install playwright cli open <url>
npx --no-install playwright cli resize 800 600
# load the fixture and unlock, as above
npx --no-install playwright cli video-start <media>/after.webm --size 800x600
npx --no-install playwright cli click "text=Calendar"
npx --no-install playwright cli screenshot "[role=grid]" --filename=<media>/after.png
npx --no-install playwright cli video-stop
npx --no-install playwright cli close
```

Put this in the description, `<media>/body.md`. Keep the blank line above the video, which makes it a player:

```markdown
| Before | After |
| --- | --- |
| ![Old calendar](./before.png) | ![New calendar](./after.png) |

![Recording](./after.webm)
```

Attach the files with `gh` 2.103 or later, which replaces those paths, then check them on the PR page. `gh pr edit <number>` takes the same flags. If you cannot attach them, say so in the PR and ask a person to add them.

```
gh pr create --title "<title>" --body-file <media>/body.md --attach <media>/before.png --attach <media>/after.png --attach <media>/after.webm
```
