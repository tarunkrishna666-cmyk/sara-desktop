import type { ReactNode } from "react";

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (linkMatch) {
      return (
        <a key={idx} href={linkMatch[2]} target="_blank" rel="noreferrer noopener">
          {linkMatch[1]}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const blocks = content.split(/```([\s\S]*?)```/g);

  return (
    <div className="markdown-body">
      {blocks.map((block, blockIdx) => {
        if (blockIdx % 2 === 1) {
          const lines = block.split("\n");
          const codeBody = lines[0]?.trim().match(/^[a-zA-Z0-9_-]+$/)
            ? lines.slice(1).join("\n")
            : block;
          return (
            <pre key={blockIdx}>
              <code>{codeBody.trim()}</code>
            </pre>
          );
        }

        const lines = block.split("\n");
        const elements: ReactNode[] = [];
        let listItems: string[] = [];
        let listOrdered = false;

        const flushList = (keyPrefix: string) => {
          if (listItems.length > 0) {
            const Tag = listOrdered ? "ol" : "ul";
            elements.push(
              <Tag key={`${keyPrefix}-list`}>
                {listItems.map((item, idx) => (
                  <li key={idx}>{renderInline(item)}</li>
                ))}
              </Tag>
            );
            listItems = [];
          }
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trim();
          const key = `${blockIdx}-${lineIdx}`;
          if (!line) {
            flushList(key);
            return;
          }
          if (line.startsWith("- ") || line.startsWith("* ")) {
            if (listOrdered && listItems.length > 0) {
              flushList(key);
            }
            listOrdered = false;
            listItems.push(line.slice(2));
            return;
          }
          const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
          if (orderedMatch) {
            if (!listOrdered && listItems.length > 0) {
              flushList(key);
            }
            listOrdered = true;
            listItems.push(orderedMatch[1]);
            return;
          }
          flushList(key);
          if (line.startsWith("### ")) {
            elements.push(<h3 key={key}>{renderInline(line.slice(4))}</h3>);
          } else if (line.startsWith("## ")) {
            elements.push(<h2 key={key}>{renderInline(line.slice(3))}</h2>);
          } else if (line.startsWith("# ")) {
            elements.push(<h1 key={key}>{renderInline(line.slice(2))}</h1>);
          } else {
            elements.push(<p key={key}>{renderInline(line)}</p>);
          }
        });

        flushList(`${blockIdx}-end`);
        return <div key={blockIdx}>{elements}</div>;
      })}
    </div>
  );
}
