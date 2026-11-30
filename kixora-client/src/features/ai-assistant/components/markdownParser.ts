export type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "bullet"; items: { indent: number; text: string }[] }
  | { type: "numbered"; items: { num: string; text: string }[] }
  | { type: "paragraph"; text: string };

/** Parses a safe subset of Markdown into structured blocks without HTML injection. */
export function parseMarkdownBlocks(input: string): MarkdownBlock[] {
  const normalized = input.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks: MarkdownBlock[] = [];

  let paragraphLines: string[] = [];
  let bulletItems: { indent: number; text: string }[] = [];
  let numberedItems: { num: string; text: string }[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: "paragraph", text: paragraphLines.join("\n") });
      paragraphLines = [];
    }
  };

  const flushBullets = () => {
    if (bulletItems.length > 0) {
      blocks.push({ type: "bullet", items: bulletItems });
      bulletItems = [];
    }
  };

  const flushNumbered = () => {
    if (numberedItems.length > 0) {
      blocks.push({ type: "numbered", items: numberedItems });
      numberedItems = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      flushBullets();
      flushNumbered();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushBullets();
      flushNumbered();
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      continue;
    }

    const bulletMatch = rawLine.match(/^(\s*)[*-]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      flushNumbered();
      bulletItems.push({
        indent: bulletMatch[1].length >= 2 ? 1 : 0,
        text: bulletMatch[2].trim(),
      });
      continue;
    }

    const numberedMatch = rawLine.match(/^\s*(\d+)\.\s+(.+)$/);
    if (numberedMatch) {
      flushParagraph();
      flushBullets();
      numberedItems.push({
        num: numberedMatch[1],
        text: numberedMatch[2].trim(),
      });
      continue;
    }

    flushBullets();
    flushNumbered();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushBullets();
  flushNumbered();

  return blocks;
}
