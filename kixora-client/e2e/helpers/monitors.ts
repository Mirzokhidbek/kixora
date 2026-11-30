import { expect, type Page } from "@playwright/test";

export interface AllowedHttpError {
  status: number;
  urlIncludes: string;
}

export class PageFailureMonitor {
  public readonly consoleErrors: string[] = [];
  public readonly pageErrors: string[] = [];
  public readonly httpErrors: Array<{ status: number; method: string; url: string }> = [];
  private allowedHttpErrors: AllowedHttpError[] = [];

  constructor(private readonly page: Page) {
    this.page.on("console", (msg) => {
      if (msg.type() === "error") {
        this.consoleErrors.push(msg.text());
      }
    });

    this.page.on("pageerror", (err) => {
      this.pageErrors.push(err?.message || String(err));
    });

    this.page.on("requestfailed", (req) => {
      const url = req.url();
      const errText = req.failure()?.errorText || "failed";
      const isAllowed = this.allowedHttpErrors.some((rule) => url.includes(rule.urlIncludes));
      if (!isAllowed && !errText.includes("ERR_ABORTED")) {
        this.httpErrors.push({
          status: 0,
          method: req.method(),
          url: `${url} (${errText})`,
        });
      }
    });

    this.page.on("response", (res) => {
      const status = res.status();
      if (status < 400) return;
      const url = res.url();
      const isAllowed = this.allowedHttpErrors.some(
        (rule) => rule.status === status && url.includes(rule.urlIncludes)
      );
      if (!isAllowed) {
        this.httpErrors.push({
          status,
          method: res.request().method(),
          url,
        });
      }
    });
  }

  public allowHttpError(status: number, urlIncludes: string): void {
    this.allowedHttpErrors.push({ status, urlIncludes });
  }

  public clearAllowedHttpErrors(): void {
    this.allowedHttpErrors = [];
  }

  public reset(): void {
    this.consoleErrors.length = 0;
    this.pageErrors.length = 0;
    this.httpErrors.length = 0;
    this.allowedHttpErrors = [];
  }

  public assertClean(contextLabel: string): void {
    expect(
      this.consoleErrors,
      `[${contextLabel}] Unexpected console.error(s): ${this.consoleErrors.join(" | ")}`
    ).toEqual([]);
    expect(
      this.pageErrors,
      `[${contextLabel}] Uncaught pageerror(s): ${this.pageErrors.join(" | ")}`
    ).toEqual([]);
    expect(
      this.httpErrors,
      `[${contextLabel}] Unexpected HTTP >=400 responses: ${JSON.stringify(this.httpErrors)}`
    ).toEqual([]);
  }
}

export function attachMonitors(page: Page): PageFailureMonitor {
  return new PageFailureMonitor(page);
}

/**
 * Scrolls lazily loaded content into view briefly, waits for active images to finish loading,
 * and verifies every visible rendered <img> has complete === true and naturalWidth > 0.
 */
export async function assertAllVisibleImagesLoaded(page: Page, contextLabel: string): Promise<number> {
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll("img"));
    for (const img of imgs) {
      const style = window.getComputedStyle(img);
      const rect = img.getBoundingClientRect();
      if (style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0) {
        img.scrollIntoView({ behavior: "instant", block: "center" });
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });

  await expect
    .poll(
      async () => {
        const result = await page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll("img"));
          let checked = 0;
          const broken: Array<{ src: string; alt: string; complete: boolean; naturalWidth: number }> = [];
          const pending: string[] = [];

          for (const img of imgs) {
            const style = window.getComputedStyle(img);
            const rect = img.getBoundingClientRect();
            const isVisible =
              style.display !== "none" &&
              style.visibility !== "hidden" &&
              style.opacity !== "0" &&
              rect.width > 0 &&
              rect.height > 0;
            if (!isVisible) continue;
            checked++;
            if (!img.complete) {
              pending.push(img.currentSrc || img.getAttribute("src") || "(no-src)");
            } else if (img.naturalWidth <= 0) {
              broken.push({
                src: img.currentSrc || img.getAttribute("src") || "(no-src)",
                alt: img.alt || "",
                complete: img.complete,
                naturalWidth: img.naturalWidth,
              });
            }
          }
          return { checked, pending, broken };
        });

        if (result.pending.length > 0) return { ready: false, ...result };
        return { ready: true, ...result };
      },
      {
        message: `[${contextLabel}] One or more visible images failed to finish loading with naturalWidth > 0`,
        timeout: 15_000,
        intervals: [200, 500, 1000],
      }
    )
    .toMatchObject({ ready: true, broken: [] });

  return await page.evaluate(() => {
    return Array.from(document.querySelectorAll("img")).filter((img) => {
      const style = window.getComputedStyle(img);
      const rect = img.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        rect.width > 0 &&
        rect.height > 0
      );
    }).length;
  });
}

export async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    dims.scrollWidth,
    `[${contextLabel}] Horizontal overflow detected: scrollWidth=${dims.scrollWidth} > clientWidth=${dims.clientWidth}`
  ).toBeLessThanOrEqual(dims.clientWidth + 1);
}
