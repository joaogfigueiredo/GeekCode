import type { Exercise, Language } from '../types/curriculum';
import { JS_DRIVER, PHP_DRIVER, PY_DRIVER } from './drivers';
import type { Step, TestCase } from './spec';

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

/** Nomes globais (classes/funções) que os casos referenciam — usados pelo driver JS. */
function collectSymbols(cases: TestCase[]): string[] {
  const names = new Set<string>();
  for (const tc of cases) {
    const local = new Set<string>();
    for (const st of tc.steps) if ('as' in st && st.as) local.add(st.as);
    for (const st of tc.steps as Step[]) {
      if ('new' in st) names.add(st.new);
      if ('call' in st) {
        const head = st.call.split('.')[0];
        if (!local.has(head)) names.add(head);
      }
    }
  }
  return [...names].filter((n) => /^[A-Za-z_$][\w$]*$/.test(n)).sort();
}

export function buildHarness(language: Language, cases: TestCase[]): string {
  const json = JSON.stringify(cases);
  switch (language) {
    case 'javascript': {
      const symbols = collectSymbols(cases)
        .map((n) => `  ${JSON.stringify(n)}: (typeof ${n} !== 'undefined' ? ${n} : undefined),`)
        .join('\n');
      return `${JS_DRIVER}\n__gcRun(${json}, {\n${symbols}\n});\n`;
    }
    case 'python':
      return `${PY_DRIVER}\nimport base64 as __gc_b64, json as __gc_json\n__gc_main(__gc_json.loads(__gc_b64.b64decode('${toBase64(json)}').decode('utf-8')))\n`;
    case 'php':
      return `${PHP_DRIVER}\n__gc_main(json_decode(base64_decode('${toBase64(json)}'), true));\n`;
  }
}

type ExerciseInput = Omit<Exercise, 'testHarness' | 'hiddenTestCount'> & { tests: TestCase[] };

/** Monta um Exercise completo: gera o harness das 3 linguagens a partir dos casos neutros. */
export function defineExercise(input: ExerciseInput): Exercise {
  const { tests: raw, ...rest } = input;
  // Casos sem `hidden` explícito contam como ocultos.
  const tests = raw.map((t) => ({ ...t, hidden: t.hidden !== false }));
  return {
    ...rest,
    hiddenTestCount: tests.filter((t) => t.hidden).length,
    testHarness: {
      python: buildHarness('python', tests),
      javascript: buildHarness('javascript', tests),
      php: buildHarness('php', tests),
    },
  };
}
