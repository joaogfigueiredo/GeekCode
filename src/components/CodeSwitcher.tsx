import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { colorize, MONACO_LANGUAGE } from '../lib/monaco';
import { useProgressStore } from '../store/useProgressStore';
import { LANGUAGE_LABEL, LANGUAGES, type Language } from '../types/curriculum';

/** Detecta trechos que não são código da linguagem (Dockerfile, YAML) para colorir certo. */
function detectSyntax(code: string, language: Language): string {
  const first = code.trimStart();
  if (/^(#.*\n)*\s*FROM\s+\S+/i.test(first)) return 'dockerfile';
  if (/^(#.*\n)*\s*(name|stages|on|jobs|upstream|server)\s*[:{ ]/m.test(first) && !/^\s*(import|def|class|function|const|<\?php)/m.test(first)) {
    return /^\s*(upstream|server)\s/m.test(first) ? 'plaintext' : 'yaml';
  }
  return MONACO_LANGUAGE[language];
}

export function ColoredCode({ code, language }: { code: string; language: Language }) {
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    colorize(code, detectSyntax(code, language))
      .then((out) => alive && setHtml(out))
      .catch(() => alive && setHtml(null));
    return () => {
      alive = false;
    };
  }, [code, language]);

  // HTML produzido pelo próprio Monaco a partir do nosso código (texto escapado por ele).
  if (html) return <div className="code-surface monaco-colorized" dangerouslySetInnerHTML={{ __html: html }} />;
  return <pre className="code-surface m-0 whitespace-pre text-ink">{code}</pre>;
}

export function CodeSwitcher({ code, title }: { code: Record<Language, string>; title?: string }) {
  const preferred = useProgressStore((s) => s.preferredLanguage);
  const [language, setLanguage] = useState<Language>(preferred);
  const [copied, setCopied] = useState(false);

  useEffect(() => setLanguage(preferred), [preferred]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code[language]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure className="my-5 overflow-hidden rounded-xl border border-line bg-[#0B0F19]">
      <div className="flex items-center gap-1 border-b border-line bg-surface px-2 py-1.5">
        <div role="tablist" aria-label={title ? `Linguagem do exemplo: ${title}` : 'Linguagem do exemplo'} className="flex gap-0.5">
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              role="tab"
              type="button"
              aria-selected={lang === language}
              onClick={() => setLanguage(lang)}
              className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                lang === language ? 'bg-sky/12 text-sky ring-1 ring-sky/35' : 'text-faint hover:text-mute'
              }`}
            >
              {LANGUAGE_LABEL[lang]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={copy}
          className="ml-auto flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-faint hover:text-ink"
          aria-label="Copiar código"
        >
          {copied ? <Check size={14} className="text-ok" /> : <Copy size={14} />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <div className="max-h-[32rem] overflow-auto px-4 py-3.5">
        <ColoredCode code={code[language]} language={language} />
      </div>
    </figure>
  );
}
