import { Fragment, type ReactNode } from 'react';

/**
 * Renderizador mínimo para os textos do currículo: parágrafos, listas
 * (- ou 1.), **negrito**, `código` e blocos ``` ```. O conteúdo é nosso e
 * vira elementos React (nada de innerHTML), então não há risco de injeção.
 */

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={key}>{renderInline(part.slice(2, -2), key)}</strong>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={key}>{part.slice(1, -1)}</code>;
    return <Fragment key={key}>{part}</Fragment>;
  });
}

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'code'; text: string };

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) blocks.push({ kind: 'p', text: paragraph.join(' ') });
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushParagraph();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++]);
      blocks.push({ kind: 'code', text: code.join('\n') });
      continue;
    }

    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      const kind = bullet ? 'ul' : 'ol';
      const item = (bullet ?? numbered)![1];
      const last = blocks.at(-1);
      if (last && last.kind === kind) last.items.push(item);
      else blocks.push({ kind, items: [item] });
      continue;
    }

    if (trimmed === '') {
      flushParagraph();
      continue;
    }

    // Linha recuada logo após um item de lista continua o item.
    const last = blocks.at(-1);
    if (paragraph.length === 0 && /^\s{2,}/.test(line) && last && (last.kind === 'ul' || last.kind === 'ol')) {
      last.items[last.items.length - 1] += ' ' + trimmed;
      continue;
    }
    paragraph.push(trimmed);
  }
  flushParagraph();
  return blocks;
}

export function Markdown({ source, className = '' }: { source: string; className?: string }) {
  const blocks = parseBlocks(source);
  return (
    <div className={`prose-gc ${className}`}>
      {blocks.map((block, i) => {
        if (block.kind === 'p') return <p key={i}>{renderInline(block.text, `p${i}`)}</p>;
        if (block.kind === 'code')
          return (
            <pre key={i} className="code-surface my-3 overflow-x-auto rounded-lg border border-line bg-surface-2 p-3 text-[12.5px] text-ink">
              {block.text}
            </pre>
          );
        const Tag = block.kind;
        return (
          <Tag key={i} className="my-3">
            {block.items.map((item, j) => (
              <li key={j}>{renderInline(item, `l${i}-${j}`)}</li>
            ))}
          </Tag>
        );
      })}
    </div>
  );
}
