import { Children, isValidElement, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string;
  compact?: boolean;
}

function highlightCitations(node: ReactNode): ReactNode {
  if (typeof node === 'string') {
    const parts = node.split(/(\[(?:Dokumen|Sumber)[^\]]{1,40}\])/g);
    if (parts.length === 1) return node;
    return parts.map((part, i) => {
      if (/^\[(?:Dokumen|Sumber)[^\]]{1,40}\]$/.test(part)) {
        return (
          <cite
            key={i}
            className="not-italic font-mono text-[0.78em] font-medium text-[#1E3A5F] bg-[#EAE4D9]/80 px-1.5 py-0.5 rounded mx-0.5 whitespace-nowrap"
          >
            {part}
          </cite>
        );
      }
      return part;
    });
  }

  if (Array.isArray(node)) {
    return node.map((child, idx) => (
      <span key={idx}>{highlightCitations(child)}</span>
    ));
  }

  if (isValidElement(node)) {
    return node;
  }

  return node;
}

export function MarkdownRenderer({ content, compact = false }: MarkdownRendererProps) {
  return (
    <div className={compact ? 'chat-prose' : 'editorial-prose'}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p>{Children.map(children, highlightCitations)}</p>,
          li: ({ children }) => <li>{Children.map(children, highlightCitations)}</li>,
          td: ({ children }) => <td>{Children.map(children, highlightCitations)}</td>,
          blockquote: ({ children }) => <blockquote>{children}</blockquote>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1E3A5F] underline underline-offset-2 hover:text-[#0F172A]"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
