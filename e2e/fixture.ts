import { expect, test as base, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

interface Checks {
  /** Problems a test causes on purpose. Exactly these have to happen. */
  expectedProblems: (string | RegExp)[];
  failOnProblems: void;
}

/**
 * Playwright's `test`, which also fails on a console error, a page error or a
 * failed request. Every spec has to import `test` from here, not from
 * Playwright, or those go unnoticed.
 */
export const test = base.extend<Checks>({
  expectedProblems: [[], { option: true }],
  failOnProblems: [
    async ({ context, expectedProblems }, use) => {
      const problems: string[] = [];
      context.on("console", (message) => {
        if (message.type() === "error")
          problems.push(`console error: ${message.text()}`);
      });
      context.on("weberror", (webError) => {
        problems.push(`page error: ${webError.error().message}`);
      });
      context.on("requestfailed", (request) => {
        problems.push(
          `request failed: ${request.url()} ${request.failure()?.errorText}`,
        );
      });
      context.on("response", (response) => {
        if (response.status() >= 400)
          problems.push(`${response.status()}: ${response.url()}`);
      });
      await use();
      expect(problems, "problems in the browser").toEqual(
        expectedProblems.map((expected) =>
          typeof expected === "string"
            ? expected
            : expect.stringMatching(expected),
        ),
      );
    },
    { auto: true },
  ],
});

export async function dropFixture(
  page: Page,
  file = "snapshot.json.gz.age",
): Promise<void> {
  const fixture = readFileSync(`e2e/fixtures/${file}`);
  const dataTransfer = await page.evaluateHandle((bytes) => {
    const dt = new DataTransfer();
    dt.items.add(
      new File([new Uint8Array(bytes)], "snapshot.json.gz.age"),
    );
    return dt;
  }, Array.from(fixture));
  await page.dispatchEvent("main", "drop", { dataTransfer });
}
