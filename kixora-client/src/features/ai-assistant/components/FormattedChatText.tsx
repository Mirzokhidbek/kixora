import React from "react";
import { Box, Typography } from "@mui/material";
import { parseMarkdownBlocks } from "./markdownParser";

export { parseMarkdownBlocks };

interface FormattedChatTextProps {
  content: string;
}

/** Renders inline `**bold**` and `` `code` `` spans purely as React nodes (XSS-safe). */
export function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      tokens.push(
        <Box key={`b-${keyIdx++}`} component="strong" sx={{ fontWeight: 700, color: "inherit" }}>
          {token.slice(2, -2)}
        </Box>
      );
    } else if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      tokens.push(
        <Box
          key={`c-${keyIdx++}`}
          component="code"
          sx={{
            px: 0.65,
            py: 0.15,
            mx: 0.15,
            borderRadius: 1,
            bgcolor: "#f3f4f6",
            border: "1px solid #e5e7eb",
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
            fontSize: "0.78rem",
            color: "#111827",
          }}
        >
          {token.slice(1, -1)}
        </Box>
      );
    } else {
      tokens.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function FormattedChatText({ content }: FormattedChatTextProps) {
  const blocks = parseMarkdownBlocks(content || "");
  if (blocks.length === 0) return null;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.1,
        fontSize: "0.86rem",
        lineHeight: 1.55,
        color: "inherit",
        wordBreak: "break-word",
      }}
    >
      {blocks.map((block, bIdx) => {
        if (block.type === "heading") {
          return (
            <Typography
              key={bIdx}
              variant="subtitle2"
              sx={{
                fontWeight: 800,
                fontSize: block.level === 1 ? "0.98rem" : "0.89rem",
                lineHeight: 1.35,
                color: "#111827",
                mt: bIdx === 0 ? 0 : 0.4,
              }}
            >
              {renderInlineMarkdown(block.text)}
            </Typography>
          );
        }

        if (block.type === "bullet") {
          return (
            <Box
              key={bIdx}
              component="ul"
              sx={{ m: 0, p: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 0.55 }}
            >
              {block.items.map((item, iIdx) => (
                <Box
                  key={iIdx}
                  component="li"
                  sx={{ display: "flex", alignItems: "flex-start", gap: 1, pl: item.indent ? 2 : 0.4 }}
                >
                  <Box
                    component="span"
                    aria-hidden="true"
                    sx={{
                      width: item.indent ? 4 : 5,
                      height: item.indent ? 4 : 5,
                      borderRadius: "50%",
                      bgcolor: item.indent ? "#9ca3af" : "#111827",
                      mt: "0.52em",
                      flexShrink: 0,
                    }}
                  />
                  <Typography
                    component="span"
                    variant="body2"
                    sx={{ fontSize: "0.86rem", lineHeight: 1.55, color: "inherit" }}
                  >
                    {renderInlineMarkdown(item.text)}
                  </Typography>
                </Box>
              ))}
            </Box>
          );
        }

        if (block.type === "numbered") {
          return (
            <Box
              key={bIdx}
              component="ol"
              sx={{ m: 0, p: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 0.55 }}
            >
              {block.items.map((item, iIdx) => (
                <Box
                  key={iIdx}
                  component="li"
                  sx={{ display: "flex", alignItems: "flex-start", gap: 0.9, pl: 0.3 }}
                >
                  <Typography
                    component="span"
                    variant="body2"
                    sx={{
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      color: "#4b5563",
                      minWidth: 16,
                      lineHeight: 1.55,
                      flexShrink: 0,
                    }}
                  >
                    {item.num}.
                  </Typography>
                  <Typography
                    component="span"
                    variant="body2"
                    sx={{ fontSize: "0.86rem", lineHeight: 1.55, color: "inherit" }}
                  >
                    {renderInlineMarkdown(item.text)}
                  </Typography>
                </Box>
              ))}
            </Box>
          );
        }

        return (
          <Typography
            key={bIdx}
            variant="body2"
            sx={{
              fontSize: "0.86rem",
              lineHeight: 1.55,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              color: "inherit",
            }}
          >
            {renderInlineMarkdown(block.text)}
          </Typography>
        );
      })}
    </Box>
  );
}

export default FormattedChatText;
