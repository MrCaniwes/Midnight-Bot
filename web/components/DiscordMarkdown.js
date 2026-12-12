'use client';

import React from 'react';

const TOKEN_REGEX = /(\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\|\|[^|\n]+\|\||`[^`\n]+`|\*[^*\n]+\*)/g;

function renderInlineMarkdown(line, lineIdx) {
  const parts = String(line).split(TOKEN_REGEX);
  return parts.map((part, idx) => {
    const key = `${lineIdx}-${idx}`;
    if (!part) return null;

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
      return (
        <span key={key} className="underline">
          {part.slice(2, -2)}
        </span>
      );
    }
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <span key={key} className="line-through opacity-80">
          {part.slice(2, -2)}
        </span>
      );
    }
    if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
      return (
        <span
          key={key}
          className="px-1 rounded bg-zinc-800 text-zinc-200 border border-white/[0.08]"
        >
          {part.slice(2, -2)}
        </span>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="px-1 py-0.5 rounded bg-black/40 text-zinc-100 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export default function DiscordMarkdown({ text, className = '' }) {
  if (!text) return null;
  const lines = String(text).split('\n');
  return (
    <span className={className}>
      {lines.map((line, i) => (
        <React.Fragment key={i}>
          {renderInlineMarkdown(line, i)}
          {i < lines.length - 1 && <br />}
        </React.Fragment>
      ))}
    </span>
  );
}
