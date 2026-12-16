/**
 * Roda as soluções oficiais (devem passar 100%) e o código inicial (deve falhar)
 * de todos os exercícios, em todas as linguagens disponíveis na máquina.
 * Uso: npm run verify:solutions [-- --only ex-1-1-1] [-- --lang python]
 */
import { allExercises } from '../src/data/index';
import { LANGUAGES, type Language } from '../src/types/curriculum';
import { runSubmission } from '../server/runner';
import { detectRuntimes } from '../server/runtimes';

const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
const langArg = argv.includes('--lang') ? (argv[argv.indexOf('--lang') + 1] as Language) : null;

const runtimes = await detectRuntimes();
const langs = LANGUAGES.filter((l) => runtimes[l].available && (!langArg || l === langArg));
const skipped = LANGUAGES.filter((l) => !runtimes[l].available);
if (skipped.length) console.log(`(pulando ${skipped.join(', ')}: interpretador não encontrado)`);

let failures = 0;
for (const ex of allExercises) {
  if (only && !ex.id.startsWith(only)) continue;
  const cells: string[] = [];
  for (const lang of langs) {
    const sol = await runSubmission({ language: lang, code: ex.officialSolutions[lang], exercise: ex, mode: 'submit' });
    const starter = await runSubmission({ language: lang, code: ex.starterCode[lang], exercise: ex, mode: 'submit' });
    const okSol = sol.passed;
    const okStarter = !starter.passed;
    cells.push(`${lang}:${okSol ? 'ok' : 'FAIL'} ${sol.passedTests}/${sol.totalTests} ${sol.executionTimeMs}ms${okStarter ? '' : ' STARTER-PASSA'}`);
    if (!okSol || !okStarter) {
      failures++;
      if (!okSol) {
        console.log(`\n✖ ${ex.id} [${lang}] ${sol.verdict}`);
        for (const r of sol.results.filter((r) => !r.passed)) console.log(`   - ${r.name}: ${r.error ?? ''} | esperado ${r.expected ?? ''} | obtido ${r.actual ?? ''}`);
        if (sol.stderr) console.log('   stderr:', sol.stderr.slice(0, 1500));
      }
    }
  }
  console.log(`${ex.id.padEnd(10)} ${String(ex.hiddenTestCount).padStart(2)} ocultos | ${cells.join(' | ')}`);
}
console.log(failures ? `\n${failures} falha(s).` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
