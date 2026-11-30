import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FormattedChatText,
  parseMarkdownBlocks,
} from "../features/ai-assistant/components/FormattedChatText";

describe("FormattedChatText", () => {
  it("renders inline **bold** and `code` cleanly without raw markdown delimiters", () => {
    const html = renderToStaticMarkup(
      <FormattedChatText content={"Here is **Price:** $130.00 from `SNEAKERS`."} />
    );
    expect(html).toContain("<strong");
    expect(html).toContain("Price:</strong>");
    expect(html).toContain("<code");
    expect(html).toContain("SNEAKERS</code>");
    expect(html).not.toContain("**Price:**");
    expect(html).not.toContain("`SNEAKERS`");
  });

  it("renders bullet lists (* and -) with bold product names cleanly", () => {
    const md = [
      "### Top Picks",
      "*   **Nike Dunk Low.** — Black, EU 42",
      "  - **Price:** $130.00",
    ].join("\n");

    const blocks = parseMarkdownBlocks(md);
    expect(blocks).toEqual([
      { type: "heading", level: 3, text: "Top Picks" },
      {
        type: "bullet",
        items: [
          { indent: 0, text: "**Nike Dunk Low.** — Black, EU 42" },
          { indent: 1, text: "**Price:** $130.00" },
        ],
      },
    ]);

    const html = renderToStaticMarkup(<FormattedChatText content={md} />);
    expect(html).toContain("<ul");
    expect(html).toContain("<li");
    expect(html).toContain("Nike Dunk Low.</strong>");
    expect(html).toContain("Price:</strong>");
    expect(html).not.toContain("*   **");
  });

  it("renders numbered lists cleanly", () => {
    const html = renderToStaticMarkup(
      <FormattedChatText content={"1. Select **EU 42**\n2. Click Add to bag"} />
    );
    expect(html).toContain("<ol");
    expect(html).toContain("1.");
    expect(html).toContain("2.");
    expect(html).toContain("EU 42</strong>");
  });

  it("prevents XSS by escaping HTML tags instead of using dangerouslySetInnerHTML", () => {
    const payload =
      '**Sneaker** <script>window.__xss=1</script> * <img src=x onerror="alert(1)" />';
    const html = renderToStaticMarkup(<FormattedChatText content={payload} />);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img ");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img src=x");
  });
});
