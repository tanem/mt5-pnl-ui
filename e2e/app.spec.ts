import { expect } from "@playwright/test";
import { dropFixture, test } from "./fixture";

test("decrypts a snapshot and renders the dashboard", async ({ page }) => {
  await page.goto("");
  await expect(page.getByText(/nothing leaves this machine/i)).toBeVisible();

  await dropFixture(page);
  await page.getByLabel(/passphrase/i).fill("e2e-passphrase");
  await page.getByRole("button", { name: /unlock/i }).click();

  // Overview: both currency sections render; no combined total
  await expect(page.getByRole("region", { name: /usd overview/i })).toBeVisible();
  await expect(page.getByRole("region", { name: /eur overview/i })).toBeVisible();
  await expect(page.getByText(/multiple currencies/i)).toBeVisible();
  // Stat tiles carry the tone edge — a computed-style guard, because border
  // utilities on the tile once overrode it.
  for (const [tone, colour] of [
    ["pos", "rgb(15, 122, 69)"],
    ["neg", "rgb(192, 48, 60)"],
    ["neutral", "rgb(221, 216, 205)"],
  ]) {
    const tile = page.locator(`.stat-tile[data-tone="${tone}"]`).first();
    await expect(tile).toHaveCSS("border-left", `3px solid ${colour}`);
  }

  // Navigate all views
  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("grid").first()).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Week" }).first(),
  ).toBeVisible();
  // Traded days carry the flat P&L wash — a computed-style guard, because
  // jsdom unit tests never load the built stylesheet (this regressed once
  // via cascade-layer order without any test noticing).
  await expect(page.locator('.day-cell[data-tone="pos"]').first()).toHaveCSS(
    "background-color",
    "rgba(15, 122, 69, 0.12)",
  );
  await expect(page.locator('.day-cell[data-tone="neg"]').first()).toHaveCSS(
    "background-color",
    "rgba(192, 48, 60, 0.12)",
  );
  await page.getByRole("link", { name: "Trades" }).click();
  await expect(page.getByRole("tab", { name: /closed deals/i })).toBeVisible();
  await page.getByRole("link", { name: "Strategies" }).click();
  const usdStrategies = page.getByRole("region", { name: /usd strategies/i });
  await expect(usdStrategies.getByRole("row", { name: /trend ea/i })).toBeVisible();
});

test("wrong passphrase shows the decrypt error and recovers", async ({ page }) => {
  await page.goto("");
  await dropFixture(page);
  await page.getByLabel(/passphrase/i).fill("wrong");
  await page.getByRole("button", { name: /unlock/i }).click();
  await expect(page.getByRole("alert")).toContainText(/wrong passphrase/i);

  await page.getByLabel(/passphrase/i).fill("e2e-passphrase");
  await page.getByRole("button", { name: /unlock/i }).click();
  await expect(page.getByRole("region", { name: /usd overview/i })).toBeVisible();
});

test("without the File System Access API, the standard file picker opens a snapshot", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "chromium",
    "Chromium has the File System Access API, so it never shows this input.",
  );
  await page.goto("");
  const chooser = page.waitForEvent("filechooser");
  await page.getByLabel(/snapshot file/i).click();
  await (await chooser).setFiles("e2e/fixtures/snapshot.json.gz.age");
  await page.getByLabel(/passphrase/i).fill("e2e-passphrase");
  await page.getByRole("button", { name: /unlock/i }).click();
  await expect(page.getByRole("region", { name: /usd overview/i })).toBeVisible();

  // A returning visit has to pick the file again.
  await page.reload();
  await expect(page.getByLabel(/snapshot file/i)).toHaveValue("");
  await expect(page.getByRole("button", { name: /reopen/i })).toHaveCount(0);
});

test("the served page carries the lockdown CSP", async ({ page }) => {
  await page.goto("");
  const csp = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(csp).toHaveAttribute("content", /connect-src 'none'/);
});

test.describe("a network request from the page", () => {
  // Each browser words the refusal its own way.
  const refusals = {
    // Chromium reports the one refusal twice.
    chromium: [
      `console error: Connecting to 'http://localhost:4187/' violates the following Content Security Policy directive: "connect-src 'none'". The action has been blocked.`,
      "console error: Fetch API cannot load http://localhost:4187/. Refused to connect because it violates the document's Content Security Policy.",
    ],
    // Firefox adds a line number from inside Playwright, so match the rest.
    firefox: [
      /^console error: \[JavaScript Error: "Content-Security-Policy: The page’s settings blocked the loading of a resource \(connect-src\) at http:\/\/localhost:4187\/ because it violates the following directive: “connect-src 'none'”/,
    ],
    webkit: [
      "console error: Refused to connect to http://localhost:4187/ because it does not appear in the connect-src directive of the Content Security Policy.",
    ],
  };
  test.use({
    expectedProblems: ({ browserName }, provide) =>
      provide(refusals[browserName]),
  });

  test("is refused by the CSP", async ({ page }) => {
    await page.goto("");
    // Firefox can report the refusal just after the fetch has failed.
    const reported = page.waitForEvent("console", (m) => m.type() === "error");
    const outcome = await page.evaluate(() =>
      fetch("/").then(
        () => "allowed",
        () => "refused",
      ),
    );
    expect(outcome).toBe("refused");
    await reported;
  });
});

test("renders lifetime account returns that survive filtering", async ({ page }) => {
  await page.goto("");
  await dropFixture(page);
  await page.getByLabel(/passphrase/i).fill("e2e-passphrase");
  await page.getByRole("button", { name: /unlock/i }).click();

  // USD (Trend EA + Grid EA): external deposited 10,000; external withdrawn
  // 2,000; internal transfer 500; floating +155; profit +200; gain +2.0%.
  const usd = page.getByRole("region", { name: /usd account returns/i });
  await expect(usd.getByText("10,000.00 USD")).toBeVisible();
  await expect(usd.getByText("2,000.00 USD")).toBeVisible();
  await expect(usd.getByText("+155.00 USD")).toBeVisible();
  await expect(usd.getByText("+200.00 USD")).toBeVisible();
  await expect(usd.locator(".stat-value", { hasText: "+2.0%" })).toBeVisible(); // Gain tile
  await expect(usd.getByText("500.00 USD")).toBeVisible(); // Transferred tile
  // the per-account table was removed (2026-07-09 spec) — totals only
  await expect(usd.getByRole("table")).toHaveCount(0);

  // EUR: deposited 4,000 against balance 5,000 with only 4.50 of deal nets
  // → the deliberate reconciliation failure; profit 1,000, gain +25.0%.
  const eur = page.getByRole("region", { name: /eur account returns/i });
  await expect(eur.getByText("+25.0%")).toBeVisible();
  await expect(eur.getByText(/don't reconcile/)).toBeVisible();

  // Lifetime: a date filter that excludes every deal leaves the band intact.
  await page.getByLabel("From").fill("2027-01-01");
  await expect(page.getByText(/no closed deals match/i).first()).toBeVisible();
  await expect(usd.getByText("10,000.00 USD")).toBeVisible();
  await expect(
    page.getByText("Not affected by date, symbol, or magic filters.").first(),
  ).toBeVisible();
});

test("magic options are scoped to the selected accounts", async ({ page }) => {
  await page.goto("");
  await dropFixture(page);
  await page.getByLabel(/passphrase/i).fill("e2e-passphrase");
  await page.getByRole("button", { name: /unlock/i }).click();

  const filters = page.getByRole("region", { name: "Filters" });
  await expect(filters.getByRole("checkbox", { name: "200" })).toBeVisible();
  // magic 200 exists only in Trend EA's deals
  await filters.getByRole("checkbox", { name: "Trend EA" }).uncheck();
  await expect(filters.getByRole("checkbox", { name: "200" })).toHaveCount(0);
  // back in scope → back on the list, ticked (the filter collapsed to "all")
  await filters.getByRole("checkbox", { name: "Trend EA" }).check();
  await expect(filters.getByRole("checkbox", { name: "200" })).toBeChecked();
});
