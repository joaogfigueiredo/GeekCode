import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
import type { Language } from '../types/curriculum';

/**
 * Monaco empacotado localmente (sem CDN): funciona offline e não carrega
 * scripts de terceiros. Este módulo só é importado pelas rotas que usam editor.
 */

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === 'typescript' || label === 'javascript') return new TsWorker();
    return new EditorWorker();
  },
};

loader.config({ monaco });

export const MONACO_LANGUAGE: Record<Language, string> = {
  python: 'python',
  javascript: 'javascript',
  php: 'php',
};

export const THEME = 'geekcode-neon';

monaco.editor.defineTheme(THEME, {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: '', foreground: 'E2E8F0' },
    { token: 'comment', foreground: '5B6B82', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'FF2A85' },
    { token: 'keyword.flow', foreground: 'FF2A85' },
    { token: 'string', foreground: '00E676' },
    { token: 'string.escape', foreground: '00F5D4' },
    { token: 'number', foreground: 'FFB020' },
    { token: 'regexp', foreground: '00BBF9' },
    { token: 'type', foreground: '00BBF9' },
    { token: 'type.identifier', foreground: '00BBF9' },
    { token: 'identifier', foreground: 'E2E8F0' },
    { token: 'delimiter', foreground: '94A3B8' },
    { token: 'delimiter.bracket', foreground: 'A5B4C8' },
    { token: 'operator', foreground: '94A3B8' },
    { token: 'variable', foreground: '7DD3FC' },
    { token: 'variable.predefined', foreground: '00F5D4' },
    { token: 'metatag', foreground: 'FF2A85' },
    { token: 'tag', foreground: '00F5D4' },
    { token: 'attribute.name', foreground: '00BBF9' },
    { token: 'attribute.value', foreground: '00E676' },
    { token: 'key', foreground: '00BBF9' },
  ],
  colors: {
    'editor.background': '#0B0F19',
    'editor.foreground': '#E2E8F0',
    'editorLineNumber.foreground': '#334155',
    'editorLineNumber.activeForeground': '#00F5D4',
    'editor.lineHighlightBackground': '#141B2D80',
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#00F5D433',
    'editor.inactiveSelectionBackground': '#00F5D41A',
    'editor.selectionHighlightBackground': '#00F5D41A',
    'editorCursor.foreground': '#00F5D4',
    'editorIndentGuide.background1': '#1E293B',
    'editorIndentGuide.activeBackground1': '#2B3A52',
    'editorBracketMatch.background': '#00F5D41F',
    'editorBracketMatch.border': '#00F5D466',
    'editorWidget.background': '#0E131F',
    'editorWidget.border': '#1E293B',
    'editorSuggestWidget.background': '#0E131F',
    'editorSuggestWidget.border': '#1E293B',
    'editorSuggestWidget.selectedBackground': '#141B2D',
    'editorHoverWidget.background': '#0E131F',
    'editorHoverWidget.border': '#1E293B',
    'scrollbarSlider.background': '#2B3A5266',
    'scrollbarSlider.hoverBackground': '#2B3A52AA',
    'scrollbarSlider.activeBackground': '#2B3A52',
    'editorGutter.background': '#0B0F19',
    'minimap.background': '#0B0F19',
  },
});

// Exercícios são arquivos soltos: sem checagem semântica de TypeScript (evita falsos erros).
monaco.typescript.javascriptDefaults.setDiagnosticsOptions({
  noSemanticValidation: true,
  noSyntaxValidation: false,
});
monaco.typescript.javascriptDefaults.setCompilerOptions({
  target: monaco.typescript.ScriptTarget.ESNext,
  allowNonTsExtensions: true,
  checkJs: false,
});

monaco.editor.setTheme(THEME);

/** Colore um trecho de código com o mesmo tema do editor (HTML com classes do Monaco). */
export async function colorize(code: string, language: string): Promise<string> {
  return monaco.editor.colorize(code, language, { tabSize: 4 });
}

export { monaco };
