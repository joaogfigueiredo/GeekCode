import { defineExercise } from '../../harness/build';
import type { Json, Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { pipelineDiagram } from '../diagrams';

const LESSON = 'l3-3';
const PHASE = 'phase-3';

/* ------------------------------------------------------------------ */
/* 3.3.1 — Resolvedor de DAG de pipeline                               */
/* ------------------------------------------------------------------ */

const stage = (name: string, needs: string[] = []): Json => ({ name, needs });

const PIPELINE: Json[] = [
  stage('deploy-prod', ['smoke']),
  stage('install'),
  stage('lint', ['install']),
  stage('test-unit', ['install']),
  stage('build', ['install']),
  stage('test-e2e', ['build']),
  stage('docker-image', ['build', 'test-unit']),
  stage('deploy-staging', ['docker-image', 'lint', 'test-e2e']),
  stage('smoke', ['deploy-staging']),
];

const ex331 = defineExercise({
  id: 'ex-3-3-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Resolvedor de DAG de pipeline CI/CD',
  difficulty: 'Intermediário',
  description: `O arquivo de pipeline do time cresceu para 30 estágios e ninguém sabe mais a ordem certa. Ontem alguém adicionou uma dependência circular e o CI ficou travado esperando para sempre.

Cada estágio é \`{ name, needs }\`, onde \`needs\` lista os estágios que precisam terminar antes. Implemente três funções que validam e analisam esse grafo:

**Validação** (feita pelas três funções, nesta ordem):
1. Nome repetido → \`DuplicateStageError\`.
2. Dependência que não existe → \`UnknownStageError\`.
3. Ciclo (incluindo um estágio que depende de si mesmo) → \`CycleDetectedError\`.

**\`resolvePipeline(stages)\`** → lista com a ordem de execução (**ordenação topológica**, algoritmo de Kahn). Quando mais de um estágio está pronto, executa primeiro o de **menor nome em ordem alfabética**.

**\`parallelLevels(stages)\`** → lista de "ondas": a primeira contém os estágios sem dependências; cada onda seguinte contém os estágios cujas dependências estão todas em ondas anteriores. Cada onda em ordem alfabética. Estágios da mesma onda podem rodar em paralelo.

**\`affectedStages(stages, changed)\`** → dado um conjunto de estágios alterados, devolve eles e todos os que dependem deles (direta ou indiretamente), na ordem de \`resolvePipeline\`. Estágio alterado inexistente → \`UnknownStageError\`.`,
  examples: [
    {
      input: "resolvePipeline([{ name: 'test', needs: ['install'] }, { name: 'install', needs: [] }, { name: 'lint', needs: ['install'] }])",
      output: "['install', 'lint', 'test']",
    },
    {
      input: "parallelLevels(mesmos estágios)",
      output: "[['install'], ['lint', 'test']]",
    },
    { input: "resolvePipeline([{ name: 'a', needs: ['b'] }, { name: 'b', needs: ['a'] }])", output: 'CycleDetectedError' },
  ],
  constraints: ['O(V + E) para ordenar (fora a ordenação alfabética dos prontos).', 'Dependências repetidas na mesma lista contam uma vez.'],
  timeLimitMs: 3000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class CycleDetectedError(Exception):
    pass


class UnknownStageError(LookupError):
    pass


class DuplicateStageError(ValueError):
    pass


def resolve_pipeline(stages):
    raise NotImplementedError


def parallel_levels(stages):
    raise NotImplementedError


def affected_stages(stages, changed):
    raise NotImplementedError
`,
    javascript: `class CycleDetectedError extends Error {}
class UnknownStageError extends Error {}
class DuplicateStageError extends Error {}

function resolvePipeline(stages) {}

function parallelLevels(stages) {}

function affectedStages(stages, changed) {}
`,
    php: `<?php

class CycleDetectedError extends RuntimeException {}
class UnknownStageError extends OutOfBoundsException {}
class DuplicateStageError extends InvalidArgumentException {}

function resolvePipeline(array $stages): array
{
    throw new Exception('Não implementado');
}

function parallelLevels(array $stages): array
{
    throw new Exception('Não implementado');
}

function affectedStages(array $stages, array $changed): array
{
    throw new Exception('Não implementado');
}
`,
  },
  officialSolutions: {
    python: `import heapq


class CycleDetectedError(Exception):
    pass


class UnknownStageError(LookupError):
    pass


class DuplicateStageError(ValueError):
    pass


def _graph(stages):
    needs = {}
    for stage in stages:
        name = stage["name"]
        if name in needs:
            raise DuplicateStageError(f"estágio repetido: {name}")
        needs[name] = sorted(set(stage.get("needs") or []))
    for name, deps in needs.items():
        for dep in deps:
            if dep not in needs:
                raise UnknownStageError(f"{name} depende de {dep}, que não existe")
    return needs


def _dependents(needs):
    dependents = {name: [] for name in needs}
    for name, deps in needs.items():
        for dep in deps:
            dependents[dep].append(name)
    return dependents


def _cycle_error(needs, done):
    remaining = sorted(name for name in needs if name not in done)
    return CycleDetectedError("ciclo entre: " + ", ".join(remaining))


def resolve_pipeline(stages):
    needs = _graph(stages)
    dependents = _dependents(needs)
    pending = {name: len(deps) for name, deps in needs.items()}
    ready = [name for name, count in pending.items() if count == 0]
    heapq.heapify(ready)
    order = []
    while ready:
        name = heapq.heappop(ready)
        order.append(name)
        for child in dependents[name]:
            pending[child] -= 1
            if pending[child] == 0:
                heapq.heappush(ready, child)
    if len(order) != len(needs):
        raise _cycle_error(needs, set(order))
    return order


def parallel_levels(stages):
    needs = _graph(stages)
    dependents = _dependents(needs)
    pending = {name: len(deps) for name, deps in needs.items()}
    level = sorted(name for name, count in pending.items() if count == 0)
    levels, done = [], set()
    while level:
        levels.append(level)
        done.update(level)
        following = []
        for name in level:
            for child in dependents[name]:
                pending[child] -= 1
                if pending[child] == 0:
                    following.append(child)
        level = sorted(following)
    if len(done) != len(needs):
        raise _cycle_error(needs, done)
    return levels


def affected_stages(stages, changed):
    order = resolve_pipeline(stages)
    needs = _graph(stages)
    for name in changed:
        if name not in needs:
            raise UnknownStageError(f"estágio alterado inexistente: {name}")
    affected = set(changed)
    for name in order:
        if any(dep in affected for dep in needs[name]):
            affected.add(name)
    return [name for name in order if name in affected]
`,
    javascript: `class CycleDetectedError extends Error {}
class UnknownStageError extends Error {}
class DuplicateStageError extends Error {}

function graph(stages) {
  const needs = new Map();
  for (const stage of stages) {
    if (needs.has(stage.name)) throw new DuplicateStageError('estágio repetido: ' + stage.name);
    needs.set(stage.name, [...new Set(stage.needs ?? [])].sort());
  }
  for (const [name, deps] of needs) {
    for (const dep of deps) {
      if (!needs.has(dep)) throw new UnknownStageError(name + ' depende de ' + dep + ', que não existe');
    }
  }
  return needs;
}

function dependentsOf(needs) {
  const dependents = new Map([...needs.keys()].map((name) => [name, []]));
  for (const [name, deps] of needs) for (const dep of deps) dependents.get(dep).push(name);
  return dependents;
}

function cycleError(needs, done) {
  const remaining = [...needs.keys()].filter((name) => !done.has(name)).sort();
  return new CycleDetectedError('ciclo entre: ' + remaining.join(', '));
}

function resolvePipeline(stages) {
  const needs = graph(stages);
  const dependents = dependentsOf(needs);
  const pending = new Map([...needs].map(([name, deps]) => [name, deps.length]));
  const ready = [...pending].filter(([, count]) => count === 0).map(([name]) => name).sort();
  const order = [];
  while (ready.length > 0) {
    const name = ready.shift();
    order.push(name);
    for (const child of dependents.get(name)) {
      pending.set(child, pending.get(child) - 1);
      if (pending.get(child) === 0) {
        ready.push(child);
        ready.sort();
      }
    }
  }
  if (order.length !== needs.size) throw cycleError(needs, new Set(order));
  return order;
}

function parallelLevels(stages) {
  const needs = graph(stages);
  const dependents = dependentsOf(needs);
  const pending = new Map([...needs].map(([name, deps]) => [name, deps.length]));
  let level = [...pending].filter(([, count]) => count === 0).map(([name]) => name).sort();
  const levels = [];
  const done = new Set();
  while (level.length > 0) {
    levels.push(level);
    const following = [];
    for (const name of level) {
      done.add(name);
      for (const child of dependents.get(name)) {
        pending.set(child, pending.get(child) - 1);
        if (pending.get(child) === 0) following.push(child);
      }
    }
    level = following.sort();
  }
  if (done.size !== needs.size) throw cycleError(needs, done);
  return levels;
}

function affectedStages(stages, changed) {
  const order = resolvePipeline(stages);
  const needs = graph(stages);
  for (const name of changed) {
    if (!needs.has(name)) throw new UnknownStageError('estágio alterado inexistente: ' + name);
  }
  const affected = new Set(changed);
  for (const name of order) {
    if (needs.get(name).some((dep) => affected.has(dep))) affected.add(name);
  }
  return order.filter((name) => affected.has(name));
}
`,
    php: `<?php

class CycleDetectedError extends RuntimeException {}
class UnknownStageError extends OutOfBoundsException {}
class DuplicateStageError extends InvalidArgumentException {}

/** @return array<string, string[]> */
function pipelineGraph(array $stages): array
{
    $needs = [];
    foreach ($stages as $stage) {
        $name = $stage['name'];
        if (array_key_exists($name, $needs)) {
            throw new DuplicateStageError("estágio repetido: {$name}");
        }
        $deps = array_values(array_unique($stage['needs'] ?? []));
        sort($deps, SORT_STRING);
        $needs[$name] = $deps;
    }
    foreach ($needs as $name => $deps) {
        foreach ($deps as $dep) {
            if (!array_key_exists($dep, $needs)) {
                throw new UnknownStageError("{$name} depende de {$dep}, que não existe");
            }
        }
    }
    return $needs;
}

function pipelineDependents(array $needs): array
{
    $dependents = array_fill_keys(array_map('strval', array_keys($needs)), []);
    foreach ($needs as $name => $deps) {
        foreach ($deps as $dep) {
            $dependents[$dep][] = (string) $name;
        }
    }
    return $dependents;
}

function pipelineCycleError(array $needs, array $done): CycleDetectedError
{
    $remaining = array_values(array_diff(array_map('strval', array_keys($needs)), $done));
    sort($remaining, SORT_STRING);
    return new CycleDetectedError('ciclo entre: ' . implode(', ', $remaining));
}

function resolvePipeline(array $stages): array
{
    $needs = pipelineGraph($stages);
    $dependents = pipelineDependents($needs);
    $pending = array_map('count', $needs);
    $ready = [];
    foreach ($pending as $name => $count) {
        if ($count === 0) {
            $ready[] = (string) $name;
        }
    }
    sort($ready, SORT_STRING);
    $order = [];
    while ($ready !== []) {
        $name = array_shift($ready);
        $order[] = $name;
        foreach ($dependents[$name] as $child) {
            $pending[$child]--;
            if ($pending[$child] === 0) {
                $ready[] = $child;
                sort($ready, SORT_STRING);
            }
        }
    }
    if (count($order) !== count($needs)) {
        throw pipelineCycleError($needs, $order);
    }
    return $order;
}

function parallelLevels(array $stages): array
{
    $needs = pipelineGraph($stages);
    $dependents = pipelineDependents($needs);
    $pending = array_map('count', $needs);
    $level = [];
    foreach ($pending as $name => $count) {
        if ($count === 0) {
            $level[] = (string) $name;
        }
    }
    sort($level, SORT_STRING);
    $levels = [];
    $done = [];
    while ($level !== []) {
        $levels[] = $level;
        $following = [];
        foreach ($level as $name) {
            $done[] = $name;
            foreach ($dependents[$name] as $child) {
                $pending[$child]--;
                if ($pending[$child] === 0) {
                    $following[] = $child;
                }
            }
        }
        sort($following, SORT_STRING);
        $level = $following;
    }
    if (count($done) !== count($needs)) {
        throw pipelineCycleError($needs, $done);
    }
    return $levels;
}

function affectedStages(array $stages, array $changed): array
{
    $order = resolvePipeline($stages);
    $needs = pipelineGraph($stages);
    foreach ($changed as $name) {
        if (!array_key_exists($name, $needs)) {
            throw new UnknownStageError("estágio alterado inexistente: {$name}");
        }
    }
    $affected = array_fill_keys($changed, true);
    foreach ($order as $name) {
        foreach ($needs[$name] as $dep) {
            if (isset($affected[$dep])) {
                $affected[$name] = true;
                break;
            }
        }
    }
    return array_values(array_filter($order, fn ($name) => isset($affected[$name])));
}
`,
  },
  solutionExplanation: `O pipeline é um **grafo dirigido**: cada estágio aponta para os que dependem dele. O algoritmo de **Kahn** conta, para cada estágio, quantas dependências ainda faltam; quem tem zero está pronto. Ao "executar" um estágio, decrementamos o contador dos dependentes, e os que chegam a zero entram na fila de prontos. Usar uma fila ordenada (heap) torna o resultado **determinístico**, o que é essencial para builds reproduzíveis.

Se o algoritmo termina sem ter visitado todos os estágios, os que sobraram têm dependências que nunca chegam a zero: há um **ciclo**. Essa checagem custa nada a mais e é o que impede o CI de ficar travado.

\`parallelLevels\` processa o grafo em **ondas** (BFS por nível): todos os prontos de uma vez. O número de ondas é o comprimento do caminho crítico, o mínimo de etapas sequenciais mesmo com paralelismo infinito. \`affectedStages\` percorre a ordem topológica propagando a "contaminação" de quem mudou — é a base de ferramentas de monorepo (Nx, Turborepo, Bazel) que só rodam o que foi afetado por um commit.`,
  tests: [
    {
      name: 'Ordem topológica simples',
      hidden: false,
      steps: [
        {
          call: 'resolvePipeline',
          args: [[stage('test', ['install']), stage('install'), stage('lint', ['install'])]],
          expect: ['install', 'lint', 'test'],
        },
      ],
    },
    {
      name: 'Ondas paralelas simples',
      hidden: false,
      steps: [
        {
          call: 'parallelLevels',
          args: [[stage('test', ['install']), stage('install'), stage('lint', ['install'])]],
          expect: [['install'], ['lint', 'test']],
        },
      ],
    },
    {
      name: 'Ciclo direto',
      hidden: false,
      steps: [{ call: 'resolvePipeline', args: [[stage('a', ['b']), stage('b', ['a'])]], throws: 'CycleDetectedError' }],
    },
    {
      name: 'Pipeline completo em ordem',
      steps: [
        {
          call: 'resolvePipeline',
          args: [PIPELINE],
          expect: ['install', 'build', 'lint', 'test-e2e', 'test-unit', 'docker-image', 'deploy-staging', 'smoke', 'deploy-prod'],
        },
      ],
    },
    {
      name: 'Pipeline completo em ondas',
      steps: [
        {
          call: 'parallelLevels',
          args: [PIPELINE],
          expect: [['install'], ['build', 'lint', 'test-unit'], ['docker-image', 'test-e2e'], ['deploy-staging'], ['smoke'], ['deploy-prod']],
        },
      ],
    },
    {
      name: 'Ciclo longo e autodependência',
      steps: [
        { call: 'resolvePipeline', args: [[stage('a'), stage('b', ['a', 'd']), stage('c', ['b']), stage('d', ['c'])]], throws: 'CycleDetectedError' },
        { call: 'parallelLevels', args: [[stage('a'), stage('b', ['a', 'd']), stage('c', ['b']), stage('d', ['c'])]], throws: 'CycleDetectedError' },
        { call: 'resolvePipeline', args: [[stage('build', ['build'])]], throws: 'CycleDetectedError' },
      ],
    },
    {
      name: 'Dependência inexistente',
      steps: [
        { call: 'resolvePipeline', args: [[stage('build', ['install'])]], throws: 'UnknownStageError' },
        { call: 'parallelLevels', args: [[stage('a'), stage('b', ['a', 'zzz'])]], throws: 'UnknownStageError' },
      ],
    },
    {
      name: 'Nome repetido',
      steps: [
        { call: 'resolvePipeline', args: [[stage('build'), stage('test', ['build']), stage('build')]], throws: 'DuplicateStageError' },
        { call: 'resolvePipeline', args: [[stage('x', ['nada']), stage('x')]], throws: 'DuplicateStageError' },
      ],
    },
    {
      name: 'Estágios independentes em ordem alfabética',
      steps: [
        { call: 'resolvePipeline', args: [[stage('zeta'), stage('alfa'), stage('meio')]], expect: ['alfa', 'meio', 'zeta'] },
        { call: 'parallelLevels', args: [[stage('zeta'), stage('alfa'), stage('meio')]], expect: [['alfa', 'meio', 'zeta']] },
        { call: 'resolvePipeline', args: [[]], expect: [] },
        { call: 'parallelLevels', args: [[]], expect: [] },
      ],
    },
    {
      name: 'Prontos entram na disputa alfabética assim que liberados',
      steps: [
        {
          call: 'resolvePipeline',
          args: [[stage('c'), stage('b', ['c']), stage('d'), stage('a', ['d'])]],
          expect: ['c', 'b', 'd', 'a'],
        },
      ],
    },
    {
      name: 'Dependência repetida conta uma vez',
      steps: [
        { call: 'resolvePipeline', args: [[stage('a'), stage('b', ['a', 'a'])]], expect: ['a', 'b'] },
        { call: 'parallelLevels', args: [[stage('a'), stage('b', ['a', 'a'])]], expect: [['a'], ['b']] },
      ],
    },
    {
      name: 'Estágios afetados por uma mudança',
      steps: [
        { call: 'affectedStages', args: [PIPELINE, ['test-unit']], expect: ['test-unit', 'docker-image', 'deploy-staging', 'smoke', 'deploy-prod'] },
        { call: 'affectedStages', args: [PIPELINE, ['lint']], expect: ['lint', 'deploy-staging', 'smoke', 'deploy-prod'] },
        { call: 'affectedStages', args: [PIPELINE, ['deploy-prod']], expect: ['deploy-prod'] },
      ],
    },
    {
      name: 'Várias mudanças e mudança inválida',
      steps: [
        { call: 'affectedStages', args: [PIPELINE, ['smoke', 'test-e2e']], expect: ['test-e2e', 'deploy-staging', 'smoke', 'deploy-prod'] },
        { call: 'affectedStages', args: [PIPELINE, []], expect: [] },
        { call: 'affectedStages', args: [PIPELINE, ['docs']], throws: 'UnknownStageError' },
      ],
    },
    {
      name: 'Diamante',
      steps: [
        {
          call: 'parallelLevels',
          args: [[stage('d', ['b', 'c']), stage('c', ['a']), stage('b', ['a']), stage('a')]],
          expect: [['a'], ['b', 'c'], ['d']],
        },
        { call: 'resolvePipeline', args: [[stage('d', ['b', 'c']), stage('c', ['a']), stage('b', ['a']), stage('a')]], expect: ['a', 'b', 'c', 'd'] },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 3.3.2 — Parser e validador de configuração                          */
/* ------------------------------------------------------------------ */

const SCHEMA: Json = {
  APP_ENV: { type: 'string', required: true },
  PORT: { type: 'port', required: false, default: 8080 },
  DATABASE_URL: { type: 'url', required: true },
  DB_PASSWORD: { type: 'string', required: true, secret: true },
  WORKERS: { type: 'int', required: false, default: 2 },
  DEBUG: { type: 'bool', required: false, default: false },
  HEALTHCHECK_PATH: { type: 'path', required: true },
  HEALTHCHECK_INTERVAL: { type: 'duration', required: false, default: 30000 },
  HEALTHCHECK_TIMEOUT: { type: 'duration', required: false, default: 5000 },
};

const ENV_OK = [
  '# produção',
  'APP_ENV=production',
  'export PORT=3000',
  'DATABASE_URL="postgres://app@db:5432/loja"',
  "DB_PASSWORD='s3nh4-Muito-L0nga!'",
  'DEBUG=false',
  'HEALTHCHECK_PATH=/health   # rota de saúde',
  'HEALTHCHECK_INTERVAL=10s',
].join('\n');

const CONFIG_OK: Json = {
  APP_ENV: 'production',
  PORT: 3000,
  DATABASE_URL: 'postgres://app@db:5432/loja',
  DB_PASSWORD: 's3nh4-Muito-L0nga!',
  WORKERS: 2,
  DEBUG: false,
  HEALTHCHECK_PATH: '/health',
  HEALTHCHECK_INTERVAL: 10000,
  HEALTHCHECK_TIMEOUT: 5000,
};

const BASE_LINES = [
  'APP_ENV=staging',
  'DATABASE_URL=postgres://db/loja',
  'DB_PASSWORD=uma-senha-bem-grande-123',
  'HEALTHCHECK_PATH=/ready',
];
const BASE_CONFIG: Record<string, Json> = {
  APP_ENV: 'staging',
  PORT: 8080,
  DATABASE_URL: 'postgres://db/loja',
  DB_PASSWORD: 'uma-senha-bem-grande-123',
  WORKERS: 2,
  DEBUG: false,
  HEALTHCHECK_PATH: '/ready',
  HEALTHCHECK_INTERVAL: 30000,
  HEALTHCHECK_TIMEOUT: 5000,
};

const env = (...extra: string[]) => [...BASE_LINES, ...extra].join('\n');
const result = (config: Json, errors: string[] = [], warnings: string[] = []): Json => ({
  valid: errors.length === 0,
  config,
  errors,
  warnings,
});
const validate = (text: string, expected: Json, schema: Json = SCHEMA): Step => ({ call: 'validateConfig', args: [text, schema], expect: expected });

const ex332 = defineExercise({
  id: 'ex-3-3-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Parser e validador de configuração de container',
  difficulty: 'Avançado',
  description: `O deploy de sexta caiu porque \`DATABASE_URL\` estava vazia em produção, e na semana anterior o container subiu com \`DB_PASSWORD=changeme\`. O time quer um passo no pipeline que **falhe antes do deploy** quando a configuração estiver errada.

Implemente \`validateConfig(envText, schema)\` → \`{ valid, config, errors, warnings }\`.

**Parse do texto \`.env\`** (linhas numeradas a partir de 1)
- Ignore linhas vazias e linhas que começam com \`#\` (após remover espaços). Um prefixo \`export \` é removido.
- Sem \`=\` → erro \`linha N: esperado CHAVE=valor\`. Chave = texto antes do primeiro \`=\` (sem espaços nas pontas); precisa casar com \`^[A-Z_][A-Z0-9_]*$\`, senão \`linha N: chave inválida (chave)\`.
- Valor = texto depois do \`=\` sem espaços nas pontas. Se começar e terminar com a mesma aspa (\`"\` ou \`'\`), as aspas são removidas. Senão, tudo a partir do primeiro \` #\` (espaço + cerquilha) é comentário e é descartado (e o valor é aparado de novo).
- Chave repetida: vale a última e gera o aviso \`CHAVE definida mais de uma vez (linha N)\`, com a linha da repetição.

**Validação** — para cada chave do \`schema\`, **na ordem do schema**. Cada regra é \`{ type, required, default?, secret? }\`:
1. Se \`secret\` e existe \`default\` → erro \`CHAVE é segredo e não pode ter valor padrão\`.
2. Ausente ou vazia: se \`required\` → erro \`CHAVE é obrigatória\`; senão \`config[CHAVE]\` = \`default\` (ou \`null\` se não houver).
3. Presente: converte pelo tipo e grava em \`config\`; se falhar, gera o erro e a chave **não** entra em \`config\`:
   - \`string\`: o próprio texto.
   - \`int\`: \`^-?[0-9]+$\` → número. Erro: \`CHAVE deve ser um inteiro\`.
   - \`bool\`: \`true/1/yes\` ou \`false/0/no\` (sem diferenciar maiúsculas). Erro: \`CHAVE deve ser booleano\`.
   - \`port\`: inteiro de 1 a 65535. Erro: \`CHAVE deve ser uma porta entre 1 e 65535\`.
   - \`url\`: \`^[a-z][a-z0-9+.-]*://.+$\`. Erro: \`CHAVE deve ser uma URL\`.
   - \`duration\`: \`^[0-9]+(ms|s|m|h)$\` → milissegundos. Erro: \`CHAVE deve ser uma duração (ms, s, m, h)\`.
   - \`path\`: começa com \`/\`. Erro: \`CHAVE deve começar com /\`.
4. Se convertida e \`secret\`: valor com menos de 12 caracteres ou igual (sem diferenciar maiúsculas) a \`changeme\`, \`password\`, \`senha\`, \`123456\`, \`secret\`, \`admin\` ou \`default\` → erro \`CHAVE é um segredo fraco\`.

**Healthcheck** — se \`config\` tiver \`HEALTHCHECK_INTERVAL\` e \`HEALTHCHECK_TIMEOUT\` numéricos e o timeout for **maior ou igual** ao intervalo → erro \`HEALTHCHECK_TIMEOUT deve ser menor que HEALTHCHECK_INTERVAL\`.

**Chaves fora do schema** (na ordem em que aparecem no texto): se o nome contém \`PASSWORD\`, \`SECRET\`, \`TOKEN\`, \`API_KEY\` ou \`PRIVATE_KEY\` → aviso \`CHAVE parece um segredo e não está no schema\`; senão → aviso \`CHAVE não está no schema\`. Elas não entram em \`config\`.

**Ordem:** erros de parse, depois erros do schema, depois o do healthcheck. Avisos: repetições (ordem das linhas), depois chaves fora do schema. \`valid\` é \`true\` quando não há erros.`,
  examples: [
    {
      input: "validateConfig('APP_ENV=prod\\nPORT=abc', { APP_ENV: { type: 'string', required: true }, PORT: { type: 'port', required: true } })",
      output: "{ valid: false, config: { APP_ENV: 'prod' }, errors: ['PORT deve ser uma porta entre 1 e 65535'], warnings: [] }",
    },
  ],
  constraints: ['Os textos de erro e aviso devem ser exatamente os do enunciado.', 'Não use bibliotecas de dotenv: o parser é parte do exercício.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `def validate_config(env_text, schema):
    raise NotImplementedError
`,
    javascript: `function validateConfig(envText, schema) {}
`,
    php: `<?php

function validateConfig(string $envText, array $schema): array
{
    throw new Exception('Não implementado');
}
`,
  },
  officialSolutions: {
    python: `import re

KEY_RE = re.compile(r"[A-Z_][A-Z0-9_]*")
INT_RE = re.compile(r"-?[0-9]+")
URL_RE = re.compile(r"[a-z][a-z0-9+.-]*://.+", re.DOTALL)
DURATION_RE = re.compile(r"([0-9]+)(ms|s|m|h)")
UNITS = {"ms": 1, "s": 1000, "m": 60_000, "h": 3_600_000}
WEAK = {"changeme", "password", "senha", "123456", "secret", "admin", "default"}
SECRET_HINTS = ("PASSWORD", "SECRET", "TOKEN", "API_KEY", "PRIVATE_KEY")


def _parse(env_text):
    values, first_seen, errors, warnings = {}, [], [], []
    for number, raw in enumerate(env_text.splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export "):].strip()
        if "=" not in line:
            errors.append(f"linha {number}: esperado CHAVE=valor")
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip()
        if not KEY_RE.fullmatch(key):
            errors.append(f"linha {number}: chave inválida ({key})")
            continue
        if len(value) >= 2 and value[0] in "\\"'" and value[-1] == value[0]:
            value = value[1:-1]
        elif " #" in value:
            value = value[: value.index(" #")].strip()
        if key in values:
            warnings.append(f"{key} definida mais de uma vez (linha {number})")
        else:
            first_seen.append(key)
        values[key] = value
    return values, first_seen, errors, warnings


def _convert(key, kind, text):
    """Devolve (ok, valor_ou_mensagem)."""
    if kind == "string":
        return True, text
    if kind in ("int", "port"):
        if INT_RE.fullmatch(text):
            number = int(text)
            if kind == "int" or 1 <= number <= 65535:
                return True, number
        if kind == "int":
            return False, f"{key} deve ser um inteiro"
        return False, f"{key} deve ser uma porta entre 1 e 65535"
    if kind == "bool":
        lowered = text.lower()
        if lowered in ("true", "1", "yes"):
            return True, True
        if lowered in ("false", "0", "no"):
            return True, False
        return False, f"{key} deve ser booleano"
    if kind == "url":
        return (True, text) if URL_RE.fullmatch(text) else (False, f"{key} deve ser uma URL")
    if kind == "duration":
        match = DURATION_RE.fullmatch(text)
        if match:
            return True, int(match.group(1)) * UNITS[match.group(2)]
        return False, f"{key} deve ser uma duração (ms, s, m, h)"
    if kind == "path":
        return (True, text) if text.startswith("/") else (False, f"{key} deve começar com /")
    return False, f"{key} tem tipo desconhecido: {kind}"


def validate_config(env_text, schema):
    values, first_seen, errors, warnings = _parse(env_text)
    config = {}
    for key, rule in schema.items():
        secret = rule.get("secret", False)
        if secret and "default" in rule:
            errors.append(f"{key} é segredo e não pode ter valor padrão")
        text = values.get(key, "")
        if text == "":
            if rule.get("required"):
                errors.append(f"{key} é obrigatória")
            else:
                config[key] = rule.get("default")
            continue
        ok, converted = _convert(key, rule["type"], text)
        if not ok:
            errors.append(converted)
            continue
        config[key] = converted
        if secret and (len(text) < 12 or text.lower() in WEAK):
            errors.append(f"{key} é um segredo fraco")

    interval, timeout = config.get("HEALTHCHECK_INTERVAL"), config.get("HEALTHCHECK_TIMEOUT")
    numeric = all(isinstance(v, int) and not isinstance(v, bool) for v in (interval, timeout))
    if numeric and timeout >= interval:
        errors.append("HEALTHCHECK_TIMEOUT deve ser menor que HEALTHCHECK_INTERVAL")

    for key in first_seen:
        if key in schema:
            continue
        if any(hint in key for hint in SECRET_HINTS):
            warnings.append(f"{key} parece um segredo e não está no schema")
        else:
            warnings.append(f"{key} não está no schema")

    return {"valid": not errors, "config": config, "errors": errors, "warnings": warnings}
`,
    javascript: `const KEY_RE = /^[A-Z_][A-Z0-9_]*$/;
const INT_RE = /^-?[0-9]+$/;
const URL_RE = /^[a-z][a-z0-9+.-]*:\\/\\/.+$/s;
const DURATION_RE = /^([0-9]+)(ms|s|m|h)$/;
const UNITS = { ms: 1, s: 1000, m: 60000, h: 3600000 };
const WEAK = new Set(['changeme', 'password', 'senha', '123456', 'secret', 'admin', 'default']);
const SECRET_HINTS = ['PASSWORD', 'SECRET', 'TOKEN', 'API_KEY', 'PRIVATE_KEY'];

function parseEnv(envText) {
  const values = new Map();
  const errors = [];
  const warnings = [];
  envText.split(/\\r?\\n/).forEach((raw, index) => {
    const number = index + 1;
    let line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    if (line.startsWith('export ')) line = line.slice('export '.length).trim();
    const eq = line.indexOf('=');
    if (eq < 0) {
      errors.push('linha ' + number + ': esperado CHAVE=valor');
      return;
    }
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (!KEY_RE.test(key)) {
      errors.push('linha ' + number + ': chave inválida (' + key + ')');
      return;
    }
    if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value[value.length - 1] === value[0]) {
      value = value.slice(1, -1);
    } else if (value.includes(' #')) {
      value = value.slice(0, value.indexOf(' #')).trim();
    }
    if (values.has(key)) warnings.push(key + ' definida mais de uma vez (linha ' + number + ')');
    values.set(key, value);
  });
  return { values, errors, warnings };
}

function convert(key, type, text) {
  switch (type) {
    case 'string':
      return { ok: true, value: text };
    case 'int':
      return INT_RE.test(text) ? { ok: true, value: Number(text) } : { ok: false, error: key + ' deve ser um inteiro' };
    case 'port': {
      const port = Number(text);
      return INT_RE.test(text) && port >= 1 && port <= 65535
        ? { ok: true, value: port }
        : { ok: false, error: key + ' deve ser uma porta entre 1 e 65535' };
    }
    case 'bool': {
      const lowered = text.toLowerCase();
      if (['true', '1', 'yes'].includes(lowered)) return { ok: true, value: true };
      if (['false', '0', 'no'].includes(lowered)) return { ok: true, value: false };
      return { ok: false, error: key + ' deve ser booleano' };
    }
    case 'url':
      return URL_RE.test(text) ? { ok: true, value: text } : { ok: false, error: key + ' deve ser uma URL' };
    case 'duration': {
      const match = DURATION_RE.exec(text);
      return match
        ? { ok: true, value: Number(match[1]) * UNITS[match[2]] }
        : { ok: false, error: key + ' deve ser uma duração (ms, s, m, h)' };
    }
    case 'path':
      return text.startsWith('/') ? { ok: true, value: text } : { ok: false, error: key + ' deve começar com /' };
    default:
      return { ok: false, error: key + ' tem tipo desconhecido: ' + type };
  }
}

function validateConfig(envText, schema) {
  const { values, errors, warnings } = parseEnv(envText);
  const config = {};
  for (const [key, rule] of Object.entries(schema)) {
    const secret = rule.secret === true;
    if (secret && 'default' in rule) errors.push(key + ' é segredo e não pode ter valor padrão');
    const text = values.get(key) ?? '';
    if (text === '') {
      if (rule.required) errors.push(key + ' é obrigatória');
      else config[key] = 'default' in rule ? rule.default : null;
      continue;
    }
    const result = convert(key, rule.type, text);
    if (!result.ok) {
      errors.push(result.error);
      continue;
    }
    config[key] = result.value;
    if (secret && (text.length < 12 || WEAK.has(text.toLowerCase()))) errors.push(key + ' é um segredo fraco');
  }

  const interval = config.HEALTHCHECK_INTERVAL;
  const timeout = config.HEALTHCHECK_TIMEOUT;
  if (typeof interval === 'number' && typeof timeout === 'number' && timeout >= interval) {
    errors.push('HEALTHCHECK_TIMEOUT deve ser menor que HEALTHCHECK_INTERVAL');
  }

  for (const key of values.keys()) {
    if (Object.hasOwn(schema, key)) continue;
    if (SECRET_HINTS.some((hint) => key.includes(hint))) warnings.push(key + ' parece um segredo e não está no schema');
    else warnings.push(key + ' não está no schema');
  }

  return { valid: errors.length === 0, config, errors, warnings };
}
`,
    php: `<?php

const CONFIG_WEAK = ['changeme', 'password', 'senha', '123456', 'secret', 'admin', 'default'];
const CONFIG_SECRET_HINTS = ['PASSWORD', 'SECRET', 'TOKEN', 'API_KEY', 'PRIVATE_KEY'];
const CONFIG_UNITS = ['ms' => 1, 's' => 1000, 'm' => 60000, 'h' => 3600000];

function parseEnv(string $envText): array
{
    $values = [];
    $errors = [];
    $warnings = [];
    foreach (preg_split('/\\r?\\n/', $envText) as $index => $raw) {
        $number = $index + 1;
        $line = trim($raw);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        if (str_starts_with($line, 'export ')) {
            $line = trim(substr($line, strlen('export ')));
        }
        $eq = strpos($line, '=');
        if ($eq === false) {
            $errors[] = "linha {$number}: esperado CHAVE=valor";
            continue;
        }
        $key = trim(substr($line, 0, $eq));
        $value = trim(substr($line, $eq + 1));
        if (!preg_match('/^[A-Z_][A-Z0-9_]*$/', $key)) {
            $errors[] = "linha {$number}: chave inválida ({$key})";
            continue;
        }
        $first = $value[0] ?? '';
        if (strlen($value) >= 2 && ($first === '"' || $first === "'") && str_ends_with($value, $first)) {
            $value = substr($value, 1, -1);
        } elseif (str_contains($value, ' #')) {
            $value = trim(substr($value, 0, strpos($value, ' #')));
        }
        if (array_key_exists($key, $values)) {
            $warnings[] = "{$key} definida mais de uma vez (linha {$number})";
        }
        $values[$key] = $value;
    }
    return [$values, $errors, $warnings];
}

/** @return array{0: bool, 1: mixed} [ok, valor ou mensagem] */
function convertConfigValue(string $key, string $type, string $text): array
{
    switch ($type) {
        case 'string':
            return [true, $text];
        case 'int':
            return preg_match('/^-?[0-9]+$/', $text) ? [true, (int) $text] : [false, "{$key} deve ser um inteiro"];
        case 'port':
            if (preg_match('/^-?[0-9]+$/', $text) && (int) $text >= 1 && (int) $text <= 65535) {
                return [true, (int) $text];
            }
            return [false, "{$key} deve ser uma porta entre 1 e 65535"];
        case 'bool':
            $lowered = strtolower($text);
            if (in_array($lowered, ['true', '1', 'yes'], true)) {
                return [true, true];
            }
            if (in_array($lowered, ['false', '0', 'no'], true)) {
                return [true, false];
            }
            return [false, "{$key} deve ser booleano"];
        case 'url':
            return preg_match('#^[a-z][a-z0-9+.-]*://.+$#s', $text) ? [true, $text] : [false, "{$key} deve ser uma URL"];
        case 'duration':
            if (preg_match('/^([0-9]+)(ms|s|m|h)$/', $text, $match)) {
                return [true, (int) $match[1] * CONFIG_UNITS[$match[2]]];
            }
            return [false, "{$key} deve ser uma duração (ms, s, m, h)"];
        case 'path':
            return str_starts_with($text, '/') ? [true, $text] : [false, "{$key} deve começar com /"];
        default:
            return [false, "{$key} tem tipo desconhecido: {$type}"];
    }
}

function validateConfig(string $envText, array $schema): array
{
    [$values, $errors, $warnings] = parseEnv($envText);
    $config = [];
    foreach ($schema as $key => $rule) {
        $secret = ($rule['secret'] ?? false) === true;
        if ($secret && array_key_exists('default', $rule)) {
            $errors[] = "{$key} é segredo e não pode ter valor padrão";
        }
        $text = $values[$key] ?? '';
        if ($text === '') {
            if ($rule['required'] ?? false) {
                $errors[] = "{$key} é obrigatória";
            } else {
                $config[$key] = $rule['default'] ?? null;
            }
            continue;
        }
        [$ok, $converted] = convertConfigValue($key, $rule['type'], $text);
        if (!$ok) {
            $errors[] = $converted;
            continue;
        }
        $config[$key] = $converted;
        if ($secret && (strlen($text) < 12 || in_array(strtolower($text), CONFIG_WEAK, true))) {
            $errors[] = "{$key} é um segredo fraco";
        }
    }

    $interval = $config['HEALTHCHECK_INTERVAL'] ?? null;
    $timeout = $config['HEALTHCHECK_TIMEOUT'] ?? null;
    if (is_int($interval) && is_int($timeout) && $timeout >= $interval) {
        $errors[] = 'HEALTHCHECK_TIMEOUT deve ser menor que HEALTHCHECK_INTERVAL';
    }

    foreach (array_keys($values) as $key) {
        if (array_key_exists($key, $schema)) {
            continue;
        }
        $looksSecret = false;
        foreach (CONFIG_SECRET_HINTS as $hint) {
            if (str_contains($key, $hint)) {
                $looksSecret = true;
                break;
            }
        }
        $warnings[] = $looksSecret ? "{$key} parece um segredo e não está no schema" : "{$key} não está no schema";
    }

    return ['valid' => $errors === [], 'config' => $config, 'errors' => $errors, 'warnings' => $warnings];
}
`,
  },
  solutionExplanation: `A solução separa **parse** de **validação**. O parser só entende o formato \`.env\` (comentários, \`export\`, aspas, repetições) e devolve um mapa de textos; a validação aplica o schema e converte tipos. Essa separação deixa cada parte simples de testar e permite trocar a origem (variáveis de ambiente reais, um arquivo YAML) sem mexer nas regras.

As regras são avaliadas **na ordem do schema**, e cada erro é uma frase completa: o objetivo é que o log do pipeline diga exatamente o que corrigir. Segredos recebem atenção extra: um segredo com valor padrão no schema significa que ele estará no repositório, e um segredo curto ou de dicionário é tão bom quanto nenhum. Chaves desconhecidas viram **avisos** (podem ser legítimas), mas nomes que parecem segredos são destacados porque costumam vazar em logs e dumps de configuração.

A regra do healthcheck mostra uma validação **entre campos**: um timeout maior que o intervalo faz checagens se sobreporem e o orquestrador marcar o container como doente sem motivo. Falhar cedo no CI é muito mais barato do que descobrir isso com o container reiniciando em loop em produção.`,
  tests: [
    {
      name: 'Configuração válida e completa',
      hidden: false,
      steps: [validate(ENV_OK, result(CONFIG_OK))],
    },
    {
      name: 'Tipo inválido',
      hidden: false,
      steps: [
        {
          call: 'validateConfig',
          args: ['APP_ENV=prod\nPORT=abc', { APP_ENV: { type: 'string', required: true }, PORT: { type: 'port', required: true } }],
          expect: result({ APP_ENV: 'prod' }, ['PORT deve ser uma porta entre 1 e 65535']),
        },
      ],
    },
    {
      name: 'Obrigatórias ausentes ou vazias',
      hidden: false,
      steps: [
        validate(
          'APP_ENV=\nHEALTHCHECK_PATH=/health',
          result(
            { PORT: 8080, WORKERS: 2, DEBUG: false, HEALTHCHECK_PATH: '/health', HEALTHCHECK_INTERVAL: 30000, HEALTHCHECK_TIMEOUT: 5000 },
            ['APP_ENV é obrigatória', 'DATABASE_URL é obrigatória', 'DB_PASSWORD é obrigatória'],
          ),
        ),
      ],
    },
    {
      name: 'Erros de formato de linha',
      steps: [
        validate(
          env('ISSO NAO E VALIDO', 'minuscula=1', '=sem-chave'),
          result(BASE_CONFIG, ['linha 5: esperado CHAVE=valor', 'linha 6: chave inválida (minuscula)', 'linha 7: chave inválida ()']),
        ),
      ],
    },
    {
      name: 'Aspas, export e comentários',
      steps: [
        validate(
          env('export WORKERS=8', "APP_ENV='com # dentro'", 'DEBUG=YES   # ligado'),
          result({ ...BASE_CONFIG, WORKERS: 8, APP_ENV: 'com # dentro', DEBUG: true }, [], ['APP_ENV definida mais de uma vez (linha 6)']),
        ),
      ],
    },
    {
      name: 'Conversão de todos os tipos',
      steps: [
        validate(
          env('PORT=65535', 'WORKERS=-1', 'DEBUG=0', 'HEALTHCHECK_INTERVAL=2m', 'HEALTHCHECK_TIMEOUT=1500ms'),
          result({ ...BASE_CONFIG, PORT: 65535, WORKERS: -1, DEBUG: false, HEALTHCHECK_INTERVAL: 120000, HEALTHCHECK_TIMEOUT: 1500 }),
        ),
      ],
    },
    {
      name: 'Valores inválidos por tipo',
      steps: [
        validate(
          env('PORT=0', 'WORKERS=2.5', 'DEBUG=talvez', 'HEALTHCHECK_INTERVAL=10 s', 'HEALTHCHECK_TIMEOUT=1d').replace(
            'DATABASE_URL=postgres://db/loja',
            'DATABASE_URL=db:5432',
          ).replace('HEALTHCHECK_PATH=/ready', 'HEALTHCHECK_PATH=ready'),
          result(
            { APP_ENV: 'staging', DB_PASSWORD: 'uma-senha-bem-grande-123' },
            [
              'PORT deve ser uma porta entre 1 e 65535',
              'DATABASE_URL deve ser uma URL',
              'WORKERS deve ser um inteiro',
              'DEBUG deve ser booleano',
              'HEALTHCHECK_PATH deve começar com /',
              'HEALTHCHECK_INTERVAL deve ser uma duração (ms, s, m, h)',
              'HEALTHCHECK_TIMEOUT deve ser uma duração (ms, s, m, h)',
            ],
          ),
        ),
      ],
    },
    {
      name: 'Segredos fracos',
      steps: [
        validate(
          env().replace('DB_PASSWORD=uma-senha-bem-grande-123', 'DB_PASSWORD=changeme'),
          result({ ...BASE_CONFIG, DB_PASSWORD: 'changeme' }, ['DB_PASSWORD é um segredo fraco']),
        ),
        validate(
          env().replace('DB_PASSWORD=uma-senha-bem-grande-123', 'DB_PASSWORD=Password'),
          result({ ...BASE_CONFIG, DB_PASSWORD: 'Password' }, ['DB_PASSWORD é um segredo fraco']),
        ),
      ],
    },
    {
      name: 'Segredo com valor padrão no schema',
      steps: [
        {
          call: 'validateConfig',
          args: ['API_TOKEN=um-token-bem-comprido-xyz', { API_TOKEN: { type: 'string', required: false, secret: true, default: 'dev-token-123456' } }],
          expect: result({ API_TOKEN: 'um-token-bem-comprido-xyz' }, ['API_TOKEN é segredo e não pode ter valor padrão']),
        },
      ],
    },
    {
      name: 'Healthcheck com timeout maior que o intervalo',
      steps: [
        validate(
          env('HEALTHCHECK_INTERVAL=5s', 'HEALTHCHECK_TIMEOUT=5s'),
          result({ ...BASE_CONFIG, HEALTHCHECK_INTERVAL: 5000, HEALTHCHECK_TIMEOUT: 5000 }, ['HEALTHCHECK_TIMEOUT deve ser menor que HEALTHCHECK_INTERVAL']),
        ),
      ],
    },
    {
      name: 'Chaves fora do schema',
      steps: [
        validate(
          env('STRIPE_SECRET_KEY=sk_live_abc', 'FEATURE_X=on', 'GITHUB_TOKEN=ghp_123', 'LOG_LEVEL=debug'),
          result(BASE_CONFIG, [], [
            'STRIPE_SECRET_KEY parece um segredo e não está no schema',
            'FEATURE_X não está no schema',
            'GITHUB_TOKEN parece um segredo e não está no schema',
            'LOG_LEVEL não está no schema',
          ]),
        ),
      ],
    },
    {
      name: 'Chave repetida vale a última',
      steps: [
        validate(
          env('PORT=3000', '', '# comentário', 'PORT=4000', 'FEATURE_X=1', 'FEATURE_X=2'),
          result({ ...BASE_CONFIG, PORT: 4000 }, [], [
            'PORT definida mais de uma vez (linha 8)',
            'FEATURE_X definida mais de uma vez (linha 10)',
            'FEATURE_X não está no schema',
          ]),
        ),
      ],
    },
    {
      name: 'Opcional sem padrão vira null',
      steps: [
        {
          call: 'validateConfig',
          args: ['# vazio\n\n', { SENTRY_DSN: { type: 'url', required: false }, REGION: { type: 'string', required: false, default: 'sa-east-1' } }],
          expect: result({ SENTRY_DSN: null, REGION: 'sa-east-1' }),
        },
      ],
    },
    {
      name: 'Quebras de linha do Windows',
      steps: [
        validate(
          BASE_LINES.join('\r\n') + '\r\nPORT=9090\r\n',
          result({ ...BASE_CONFIG, PORT: 9090 }),
        ),
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 3.3.3 — Canary router com rollback automático                       */
/* ------------------------------------------------------------------ */

const OPTIONS = (weight = 10, errorThreshold = 0.05, minRequests = 20): Json => ({
  stable: 'v1',
  canary: 'v2',
  weight,
  errorThreshold,
  minRequests,
});

const router = (weight?: number, errorThreshold?: number, minRequests?: number): Step => ({
  new: 'CanaryRouter',
  args: [OPTIONS(weight, errorThreshold, minRequests)],
  as: 'r',
});

const metrics = (version: string, requests: number, errors: number): Json => ({
  version,
  requests,
  errors,
  errorRate: requests === 0 ? 0 : errors / requests,
});

const USERS = Array.from({ length: 200 }, (_, i) => 'user-' + i);

const ex333 = defineExercise({
  id: 'ex-3-3-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Roteador canary com rollback automático',
  difficulty: 'Avançado',
  description: `A versão nova do checkout tinha um bug que só aparecia com cartões de um banco específico. Ela foi para 100% dos usuários de uma vez e derrubou as vendas por 40 minutos. Com um **canary**, só uma fatia pequena do tráfego teria visto o erro, e o rollback teria sido automático.

Implemente \`CanaryRouter(options)\` com \`{ stable, canary, weight, errorThreshold, minRequests }\` (\`stable\` e \`canary\` são nomes de versão, como \`'v1'\` e \`'v2'\`).

**Roteamento determinístico (sticky)**
- \`bucket(userId)\` = soma de \`códigoDoCaractere × (posição + 1)\` (posição a partir de 0) módulo 100.
- \`route(userId)\` → versão canary se \`bucket < weight\`, senão a estável. O mesmo usuário sempre cai na mesma versão para o mesmo peso, e aumentar o peso nunca tira do canary quem já estava nele.
- \`preview(userIds)\` → \`{ stable, canary }\` com quantos usuários iriam para cada lado.

**Controle do rollout** — estado inicial \`'running'\`.
- \`setWeight(w)\`: inteiro de 0 a 100 (senão \`InvalidWeightError\`; o construtor valida igual).
- \`promote()\`: estado \`'promoted'\`, peso 100 (equivale a virar a chave no blue/green).
- \`rollback()\`: estado \`'rolled_back'\`, peso 0.
- Fora de \`'running'\`, \`setWeight\`, \`promote\` e \`rollback\` lançam \`RolloutFinishedError\`.

**Métricas e rollback automático**
- \`recordResult(version, ok)\` registra uma requisição (\`ok = false\` é erro). Versão desconhecida → \`UnknownVersionError\`.
- Ao registrar um resultado do canary com o estado \`'running'\`: se o canary tem **pelo menos \`minRequests\`** requisições e taxa de erro **maior que** \`errorThreshold\`, faz rollback automático.
- \`status()\` → \`{ state, weight, stable: { version, requests, errors, errorRate }, canary: { … } }\` com \`errorRate = errors / requests\` (0 sem requisições).`,
  examples: [
    { input: "r = CanaryRouter({ stable: 'v1', canary: 'v2', weight: 10, ... }); r.route('ana')", output: "'v2' (bucket de 'ana' = 8)" },
    {
      input: "20 requisições no canary com 2 erros (threshold 0.05, minRequests 20)",
      output: "status().state → 'rolled_back' e todo o tráfego volta para 'v1'",
    },
  ],
  constraints: ['route é O(tamanho do id) e não guarda estado por usuário.', 'Erros da versão estável nunca disparam rollback do canary.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidWeightError(ValueError):
    pass


class RolloutFinishedError(Exception):
    pass


class UnknownVersionError(LookupError):
    pass


class CanaryRouter:
    def __init__(self, options):
        raise NotImplementedError

    def bucket(self, user_id):
        raise NotImplementedError

    def route(self, user_id):
        raise NotImplementedError

    def preview(self, user_ids):
        raise NotImplementedError

    def set_weight(self, weight):
        raise NotImplementedError

    def promote(self):
        raise NotImplementedError

    def rollback(self):
        raise NotImplementedError

    def record_result(self, version, ok):
        raise NotImplementedError

    def status(self):
        raise NotImplementedError
`,
    javascript: `class InvalidWeightError extends Error {}
class RolloutFinishedError extends Error {}
class UnknownVersionError extends Error {}

class CanaryRouter {
  constructor({ stable, canary, weight, errorThreshold, minRequests }) {}

  bucket(userId) {}

  route(userId) {}

  preview(userIds) {}

  setWeight(weight) {}

  promote() {}

  rollback() {}

  recordResult(version, ok) {}

  status() {}
}
`,
    php: `<?php

class InvalidWeightError extends InvalidArgumentException {}
class RolloutFinishedError extends LogicException {}
class UnknownVersionError extends OutOfBoundsException {}

final class CanaryRouter
{
    public function __construct(array $options)
    {
        throw new Exception('Não implementado');
    }

    public function bucket(string $userId): int
    {
        throw new Exception('Não implementado');
    }

    public function route(string $userId): string
    {
        throw new Exception('Não implementado');
    }

    public function preview(array $userIds): array
    {
        throw new Exception('Não implementado');
    }

    public function setWeight(int|float $weight): void
    {
        throw new Exception('Não implementado');
    }

    public function promote(): void
    {
        throw new Exception('Não implementado');
    }

    public function rollback(): void
    {
        throw new Exception('Não implementado');
    }

    public function recordResult(string $version, bool $ok): void
    {
        throw new Exception('Não implementado');
    }

    public function status(): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class InvalidWeightError(ValueError):
    pass


class RolloutFinishedError(Exception):
    pass


class UnknownVersionError(LookupError):
    pass


def _valid_weight(weight):
    if isinstance(weight, bool) or not isinstance(weight, int) or not 0 <= weight <= 100:
        raise InvalidWeightError("peso deve ser um inteiro entre 0 e 100")
    return weight


class CanaryRouter:
    def __init__(self, options):
        self._stable = options["stable"]
        self._canary = options["canary"]
        self._weight = _valid_weight(options["weight"])
        self._threshold = options["errorThreshold"]
        self._min_requests = options["minRequests"]
        self._state = "running"
        self._metrics = {
            self._stable: {"requests": 0, "errors": 0},
            self._canary: {"requests": 0, "errors": 0},
        }

    def bucket(self, user_id):
        return sum(ord(ch) * (i + 1) for i, ch in enumerate(user_id)) % 100

    def route(self, user_id):
        return self._canary if self.bucket(user_id) < self._weight else self._stable

    def preview(self, user_ids):
        canary = sum(1 for user_id in user_ids if self.route(user_id) == self._canary)
        return {"stable": len(user_ids) - canary, "canary": canary}

    def _ensure_running(self):
        if self._state != "running":
            raise RolloutFinishedError(f"rollout já finalizado ({self._state})")

    def set_weight(self, weight):
        self._ensure_running()
        self._weight = _valid_weight(weight)

    def promote(self):
        self._ensure_running()
        self._state, self._weight = "promoted", 100

    def rollback(self):
        self._ensure_running()
        self._state, self._weight = "rolled_back", 0

    def record_result(self, version, ok):
        if version not in self._metrics:
            raise UnknownVersionError(f"versão desconhecida: {version}")
        metric = self._metrics[version]
        metric["requests"] += 1
        if not ok:
            metric["errors"] += 1
        if (
            version == self._canary
            and self._state == "running"
            and metric["requests"] >= self._min_requests
            and metric["errors"] / metric["requests"] > self._threshold
        ):
            self.rollback()

    def _view(self, version):
        metric = self._metrics[version]
        rate = metric["errors"] / metric["requests"] if metric["requests"] else 0
        return {"version": version, "requests": metric["requests"], "errors": metric["errors"], "errorRate": rate}

    def status(self):
        return {
            "state": self._state,
            "weight": self._weight,
            "stable": self._view(self._stable),
            "canary": self._view(self._canary),
        }
`,
    javascript: `class InvalidWeightError extends Error {}
class RolloutFinishedError extends Error {}
class UnknownVersionError extends Error {}

function validWeight(weight) {
  if (!Number.isInteger(weight) || weight < 0 || weight > 100) {
    throw new InvalidWeightError('peso deve ser um inteiro entre 0 e 100');
  }
  return weight;
}

class CanaryRouter {
  #stable;
  #canary;
  #weight;
  #threshold;
  #minRequests;
  #state = 'running';
  #metrics;

  constructor({ stable, canary, weight, errorThreshold, minRequests }) {
    this.#stable = stable;
    this.#canary = canary;
    this.#weight = validWeight(weight);
    this.#threshold = errorThreshold;
    this.#minRequests = minRequests;
    this.#metrics = new Map([
      [stable, { requests: 0, errors: 0 }],
      [canary, { requests: 0, errors: 0 }],
    ]);
  }

  bucket(userId) {
    let sum = 0;
    for (let i = 0; i < userId.length; i++) sum += userId.charCodeAt(i) * (i + 1);
    return sum % 100;
  }

  route(userId) {
    return this.bucket(userId) < this.#weight ? this.#canary : this.#stable;
  }

  preview(userIds) {
    const canary = userIds.filter((id) => this.route(id) === this.#canary).length;
    return { stable: userIds.length - canary, canary };
  }

  #ensureRunning() {
    if (this.#state !== 'running') throw new RolloutFinishedError('rollout já finalizado (' + this.#state + ')');
  }

  setWeight(weight) {
    this.#ensureRunning();
    this.#weight = validWeight(weight);
  }

  promote() {
    this.#ensureRunning();
    this.#state = 'promoted';
    this.#weight = 100;
  }

  rollback() {
    this.#ensureRunning();
    this.#state = 'rolled_back';
    this.#weight = 0;
  }

  recordResult(version, ok) {
    const metric = this.#metrics.get(version);
    if (!metric) throw new UnknownVersionError('versão desconhecida: ' + version);
    metric.requests++;
    if (!ok) metric.errors++;
    if (
      version === this.#canary &&
      this.#state === 'running' &&
      metric.requests >= this.#minRequests &&
      metric.errors / metric.requests > this.#threshold
    ) {
      this.rollback();
    }
  }

  #view(version) {
    const { requests, errors } = this.#metrics.get(version);
    return { version, requests, errors, errorRate: requests === 0 ? 0 : errors / requests };
  }

  status() {
    return {
      state: this.#state,
      weight: this.#weight,
      stable: this.#view(this.#stable),
      canary: this.#view(this.#canary),
    };
  }
}
`,
    php: `<?php

class InvalidWeightError extends InvalidArgumentException {}
class RolloutFinishedError extends LogicException {}
class UnknownVersionError extends OutOfBoundsException {}

final class CanaryRouter
{
    private string $stable;
    private string $canary;
    private int $weight;
    private float $threshold;
    private int $minRequests;
    private string $state = 'running';
    /** @var array<string, array{requests: int, errors: int}> */
    private array $metrics;

    public function __construct(array $options)
    {
        $this->stable = $options['stable'];
        $this->canary = $options['canary'];
        $this->weight = self::validWeight($options['weight']);
        $this->threshold = (float) $options['errorThreshold'];
        $this->minRequests = $options['minRequests'];
        $this->metrics = [
            $this->stable => ['requests' => 0, 'errors' => 0],
            $this->canary => ['requests' => 0, 'errors' => 0],
        ];
    }

    private static function validWeight(mixed $weight): int
    {
        if (!is_int($weight) || $weight < 0 || $weight > 100) {
            throw new InvalidWeightError('peso deve ser um inteiro entre 0 e 100');
        }
        return $weight;
    }

    public function bucket(string $userId): int
    {
        $sum = 0;
        for ($i = 0; $i < strlen($userId); $i++) {
            $sum += ord($userId[$i]) * ($i + 1);
        }
        return $sum % 100;
    }

    public function route(string $userId): string
    {
        return $this->bucket($userId) < $this->weight ? $this->canary : $this->stable;
    }

    public function preview(array $userIds): array
    {
        $canary = count(array_filter($userIds, fn ($id) => $this->route($id) === $this->canary));
        return ['stable' => count($userIds) - $canary, 'canary' => $canary];
    }

    private function ensureRunning(): void
    {
        if ($this->state !== 'running') {
            throw new RolloutFinishedError("rollout já finalizado ({$this->state})");
        }
    }

    public function setWeight(int|float $weight): void
    {
        $this->ensureRunning();
        $this->weight = self::validWeight($weight);
    }

    public function promote(): void
    {
        $this->ensureRunning();
        $this->state = 'promoted';
        $this->weight = 100;
    }

    public function rollback(): void
    {
        $this->ensureRunning();
        $this->state = 'rolled_back';
        $this->weight = 0;
    }

    public function recordResult(string $version, bool $ok): void
    {
        if (!array_key_exists($version, $this->metrics)) {
            throw new UnknownVersionError("versão desconhecida: {$version}");
        }
        $this->metrics[$version]['requests']++;
        if (!$ok) {
            $this->metrics[$version]['errors']++;
        }
        $metric = $this->metrics[$version];
        if (
            $version === $this->canary
            && $this->state === 'running'
            && $metric['requests'] >= $this->minRequests
            && $metric['errors'] / $metric['requests'] > $this->threshold
        ) {
            $this->rollback();
        }
    }

    private function view(string $version): array
    {
        $metric = $this->metrics[$version];
        $rate = $metric['requests'] === 0 ? 0 : $metric['errors'] / $metric['requests'];
        return ['version' => $version, 'requests' => $metric['requests'], 'errors' => $metric['errors'], 'errorRate' => $rate];
    }

    public function status(): array
    {
        return [
            'state' => $this->state,
            'weight' => $this->weight,
            'stable' => $this->view($this->stable),
            'canary' => $this->view($this->canary),
        ];
    }
}
`,
  },
  solutionExplanation: `O roteamento usa um **hash determinístico** do id do usuário para um balde de 0 a 99. Como a decisão depende só do id e do peso, não é preciso guardar "quem está no canary": o mesmo usuário sempre vê a mesma versão (sessões consistentes), e aumentar o peso de 10 para 25 apenas **acrescenta** os baldes 10 a 24 — ninguém que já estava no canary volta para a versão estável.

O rollback automático compara a taxa de erro do canary com um limite, mas só depois de **um número mínimo de requisições**: com 3 requisições, 1 erro já seria 33% e dispararia alarmes falsos. Erros da versão estável não contam, porque o objetivo é comparar o risco da versão nova.

Os estados \`running → promoted | rolled_back\` são finais: depois de promover ou reverter, mexer no peso seria um erro operacional, por isso viram \`RolloutFinishedError\`. Blue/green é o caso extremo da mesma ideia: \`promote()\` move 100% do tráfego de uma vez, e \`rollback()\` volta tudo para o ambiente anterior, que continua no ar.`,
  tests: [
    {
      name: 'Roteamento determinístico',
      hidden: false,
      steps: [
        router(10),
        { call: 'r.bucket', args: ['ana'], expect: 8 },
        { call: 'r.route', args: ['ana'], expect: 'v2' },
        { call: 'r.route', args: ['bruno'], expect: 'v1' },
        { call: 'r.route', args: ['ana'], expect: 'v2' },
      ],
    },
    {
      name: 'Prévia da distribuição',
      hidden: false,
      steps: [router(25), { call: 'r.preview', args: [USERS], expect: { stable: 136, canary: 64 } }],
    },
    {
      name: 'Rollback automático por taxa de erro',
      hidden: false,
      steps: [
        router(10, 0.05, 20),
        { call: 'r.recordResult', args: ['v2', true], repeat: 18 },
        { call: 'r.recordResult', args: ['v2', false] },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 0, 0), canary: metrics('v2', 19, 1) } },
        { call: 'r.recordResult', args: ['v2', false] },
        { call: 'r.status', expect: { state: 'rolled_back', weight: 0, stable: metrics('v1', 0, 0), canary: metrics('v2', 20, 2) } },
        { call: 'r.route', args: ['ana'], expect: 'v1' },
      ],
    },
    {
      name: 'Sem rollback antes do mínimo de requisições',
      steps: [
        router(10, 0.05, 20),
        { call: 'r.recordResult', args: ['v2', false], repeat: 5 },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 0, 0), canary: metrics('v2', 5, 5) } },
      ],
    },
    {
      name: 'Taxa igual ao limite não dispara',
      steps: [
        router(10, 0.05, 20),
        { call: 'r.recordResult', args: ['v2', false] },
        { call: 'r.recordResult', args: ['v2', true], repeat: 19 },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 0, 0), canary: metrics('v2', 20, 1) } },
      ],
    },
    {
      name: 'Rollout finalizado não aceita mudanças',
      steps: [
        router(30),
        { call: 'r.rollback' },
        { call: 'r.setWeight', args: [50], throws: 'RolloutFinishedError' },
        { call: 'r.promote', throws: 'RolloutFinishedError' },
        { call: 'r.rollback', throws: 'RolloutFinishedError' },
        { call: 'r.preview', args: [USERS], expect: { stable: 200, canary: 0 } },
      ],
    },
    {
      name: 'Promoção envia todo o tráfego para o canary',
      steps: [
        router(10),
        { call: 'r.promote' },
        { call: 'r.route', args: ['bruno'], expect: 'v2' },
        { call: 'r.preview', args: [USERS], expect: { stable: 0, canary: 200 } },
        { call: 'r.setWeight', args: [10], throws: 'RolloutFinishedError' },
        { call: 'r.status', expect: { state: 'promoted', weight: 100, stable: metrics('v1', 0, 0), canary: metrics('v2', 0, 0) } },
      ],
    },
    {
      name: 'Peso inválido',
      steps: [
        router(10),
        { call: 'r.setWeight', args: [-1], throws: 'InvalidWeightError' },
        { call: 'r.setWeight', args: [101], throws: 'InvalidWeightError' },
        { call: 'r.setWeight', args: [2.5], throws: 'InvalidWeightError' },
        { new: 'CanaryRouter', args: [OPTIONS(150)], as: 'x', throws: 'InvalidWeightError' },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 0, 0), canary: metrics('v2', 0, 0) } },
      ],
    },
    {
      name: 'Erros da versão estável não disparam rollback',
      steps: [
        router(10, 0.05, 5),
        { call: 'r.recordResult', args: ['v1', false], repeat: 30 },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 30, 30), canary: metrics('v2', 0, 0) } },
      ],
    },
    {
      name: 'Versão desconhecida',
      steps: [router(10), { call: 'r.recordResult', args: ['v3', true], throws: 'UnknownVersionError' }],
    },
    {
      name: 'Rollback manual',
      steps: [
        router(50),
        { call: 'r.rollback' },
        { call: 'r.route', args: ['ana'], expect: 'v1' },
        { call: 'r.recordResult', args: ['v2', false] },
        { call: 'r.status', expect: { state: 'rolled_back', weight: 0, stable: metrics('v1', 0, 0), canary: metrics('v2', 1, 1) } },
      ],
    },
    {
      name: 'Aumentar o peso não tira ninguém do canary',
      steps: [
        router(5),
        { call: 'r.route', args: ['ana'], expect: 'v1' },
        { call: 'r.setWeight', args: [10] },
        { call: 'r.route', args: ['ana'], expect: 'v2' },
        { call: 'r.route', args: ['user-1'], expect: 'v1' },
        { call: 'r.setWeight', args: [26] },
        { call: 'r.route', args: ['user-1'], expect: 'v2' },
        { call: 'r.route', args: ['ana'], expect: 'v2' },
        { call: 'r.preview', args: [USERS], expect: { stable: 133, canary: 67 } },
      ],
    },
    {
      name: 'Métricas das duas versões',
      steps: [
        router(10, 0.5, 100),
        { call: 'r.recordResult', args: ['v2', true], repeat: 3 },
        { call: 'r.recordResult', args: ['v2', false] },
        { call: 'r.recordResult', args: ['v1', true], repeat: 2 },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 2, 0), canary: metrics('v2', 4, 1) } },
      ],
    },
    {
      name: 'Rollback quando a taxa ultrapassa o limite depois do mínimo',
      steps: [
        router(10, 0.5, 20),
        { call: 'r.recordResult', args: ['v2', false], repeat: 10 },
        { call: 'r.recordResult', args: ['v2', true], repeat: 10 },
        { call: 'r.status', expect: { state: 'running', weight: 10, stable: metrics('v1', 0, 0), canary: metrics('v2', 20, 10) } },
        { call: 'r.recordResult', args: ['v2', false] },
        { call: 'r.status', expect: { state: 'rolled_back', weight: 0, stable: metrics('v1', 0, 0), canary: metrics('v2', 21, 11) } },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson33: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Containers e CI/CD',
  summary: 'Docker para padronizar ambientes e pipelines automatizados de deploy.',
  content: {
    introduction: `"Na minha máquina funciona" é a frase que **containers** vieram aposentar. Um container empacota a aplicação com tudo de que ela precisa — runtime, bibliotecas, arquivos — em uma imagem que roda igual no notebook, no CI e em produção.

Com o ambiente padronizado, o passo seguinte é automatizar o caminho do commit até produção: **integração contínua** (CI) compila, testa e analisa cada mudança; **entrega/implantação contínua** (CD) publica a nova versão de forma segura, com estratégias como **rolling update**, **blue/green** e **canary**. Nesta aula você vai entender como montar imagens enxutas, como pipelines são grafos de dependência, como validar configuração antes do deploy e como liberar versões com rollback automático.`,
    sections: [
      {
        heading: 'Docker: imagens, camadas e builds multi-stage',
        explanation: `Uma **imagem** é um sistema de arquivos em **camadas** somente leitura, descrito por um \`Dockerfile\`. Cada instrução (\`FROM\`, \`COPY\`, \`RUN\`) gera uma camada, e camadas que não mudaram são reaproveitadas do **cache**. Um **container** é uma imagem em execução, com uma camada gravável por cima e isolamento de processos, rede e sistema de arquivos.

Boas práticas que fazem diferença:
- **Ordene para o cache**: copie primeiro os arquivos de dependências (\`package.json\`, \`requirements.txt\`, \`composer.json\`), instale, e só depois copie o código. Mudar uma linha de código não reinstala tudo.
- **Multi-stage build**: compile em uma imagem com ferramentas de build e copie só o resultado para uma imagem final mínima. Imagens menores sobem mais rápido e têm menos vulnerabilidades.
- **Rode como usuário não-root** e use imagens base oficiais com versão fixa (\`node:22-alpine\`, não \`node:latest\`).
- **Configuração por variáveis de ambiente**, nunca embutida na imagem (a mesma imagem vai para staging e produção).
- **HEALTHCHECK**: um comando que o orquestrador usa para saber se o container está saudável e reiniciá-lo se não estiver.`,
        realWorldExample: `Um time reduziu a imagem de uma API Node de 1,2 GB para 140 MB com multi-stage build e base Alpine. O deploy no Kubernetes caiu de 3 minutos para 25 segundos, porque cada nó baixava muito menos dados a cada nova versão.`,
        codeExample: {
          python: `# Dockerfile para uma API Python (FastAPI)
FROM python:3.12-slim AS base
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

# dependências primeiro: camada reaproveitada enquanto requirements.txt não mudar
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/ ./src/
RUN useradd --create-home app
USER app

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]`,
          javascript: `# Dockerfile multi-stage para uma API Node
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]`,
          php: `# Dockerfile multi-stage para uma aplicação PHP
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --prefer-dist --no-scripts --optimize-autoloader

FROM php:8.3-fpm-alpine AS runtime
WORKDIR /var/www/html
RUN docker-php-ext-install pdo_mysql opcache
COPY --from=vendor /app/vendor ./vendor
COPY . .
USER www-data
EXPOSE 9000
HEALTHCHECK --interval=30s --timeout=3s CMD php-fpm -t || exit 1
CMD ["php-fpm"]`,
        },
      },
      {
        heading: 'Pipelines de CI/CD como grafos',
        explanation: `Um pipeline é um **grafo acíclico dirigido (DAG)**: cada estágio declara de quais outros depende (\`needs\` no GitHub Actions e no GitLab CI). O orquestrador executa em **ondas**: tudo o que não tem dependências pendentes roda em paralelo.

Desenhar bem o grafo encurta o feedback:
- **Falhe rápido**: lint e testes unitários (segundos) antes de testes end-to-end (minutos).
- **Paralelize** o que é independente: lint, testes unitários e build podem rodar juntos.
- **Cache** de dependências e de camadas Docker entre execuções.
- **Rode só o afetado** em monorepos: se só o pacote de pagamentos mudou, não é preciso testar o de relatórios.
- **Gates** antes de produção: deploy em staging, smoke tests e, se necessário, aprovação manual.

O caminho crítico (a maior sequência de estágios dependentes) define o tempo mínimo do pipeline: otimize primeiro os estágios que estão nele.`,
        realWorldExample: `Um monorepo com 40 serviços levava 55 minutos por pull request porque tudo rodava sempre. Calculando os estágios afetados pelo grafo de dependências entre pacotes, o tempo médio caiu para 9 minutos.`,
        diagramSvg: pipelineDiagram,
        codeExample: {
          python: `# .github/workflows/ci.yml (projeto Python)
name: ci
on: [push, pull_request]
jobs:
  install:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.12", cache: pip }
      - run: pip install -r requirements.txt
  lint:
    needs: install
    runs-on: ubuntu-latest
    steps: [{ uses: actions/checkout@v4 }, { run: "pip install ruff && ruff check ." }]
  test:
    needs: install
    runs-on: ubuntu-latest
    steps: [{ uses: actions/checkout@v4 }, { run: "pip install -r requirements.txt && pytest" }]
  image:
    needs: [lint, test]          # só depois das duas ondas anteriores
    runs-on: ubuntu-latest
    steps: [{ uses: actions/checkout@v4 }, { run: "docker build -t api:\${{ github.sha }} ." }]`,
          javascript: `# .github/workflows/ci.yml (projeto Node)
name: ci
on: [push, pull_request]
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci && npm run lint
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci && npm test
  image:
    needs: [lint, test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t api:\${{ github.sha }} .
  deploy-staging:
    needs: image
    environment: staging
    runs-on: ubuntu-latest
    steps: [{ run: ./scripts/deploy.sh staging }]`,
          php: `# .gitlab-ci.yml (projeto PHP)
stages: [install, check, package, deploy]

install:
  stage: install
  image: composer:2
  script: composer install --prefer-dist
  artifacts: { paths: [vendor/] }

phpstan:
  stage: check
  needs: [install]
  script: vendor/bin/phpstan analyse

phpunit:
  stage: check
  needs: [install]
  script: vendor/bin/phpunit

image:
  stage: package
  needs: [phpstan, phpunit]
  script: docker build -t registry.example.com/loja:$CI_COMMIT_SHA .

deploy-staging:
  stage: deploy
  needs: [image]
  environment: staging
  script: ./scripts/deploy.sh staging`,
        },
      },
      {
        heading: 'Configuração e segredos: 12-factor',
        explanation: `A metodologia **12-factor** recomenda guardar a configuração no **ambiente**: a mesma imagem roda em qualquer lugar e só as variáveis mudam. Alguns cuidados:

- **Valide na inicialização** (e no CI): falte uma variável obrigatória ou venha um tipo errado, a aplicação deve se recusar a subir com uma mensagem clara, em vez de falhar na primeira requisição às 3 da manhã.
- **Segredos não vão para o repositório** nem para a imagem. Use um gerenciador (AWS Secrets Manager, Vault, Kubernetes Secrets) e injete em tempo de execução.
- **Não registre segredos em logs**: mascare valores de chaves sensíveis.
- **Valores padrão** só para o que é seguro ter padrão (porta, número de workers). Um segredo com valor padrão é um segredo público.
- **Healthchecks** precisam de configuração coerente: o timeout deve ser menor que o intervalo, e a rota de saúde deve verificar dependências críticas sem ser pesada.`,
        realWorldExample: `Uma startup subiu para produção com \`JWT_SECRET\` igual ao valor de exemplo do README, porque a variável era opcional com padrão. Qualquer pessoa podia forjar tokens de administrador. Depois do incidente, o CI passou a validar o schema de configuração e rejeitar segredos fracos ou com padrão.`,
        codeExample: {
          python: `import os
import sys


def obrigatoria(nome):
    valor = os.environ.get(nome, "").strip()
    if not valor:
        sys.exit(f"configuração inválida: {nome} é obrigatória")
    return valor


def porta(nome, padrao):
    texto = os.environ.get(nome, str(padrao))
    if not texto.isdigit() or not 1 <= int(texto) <= 65535:
        sys.exit(f"configuração inválida: {nome} deve ser uma porta entre 1 e 65535")
    return int(texto)


CONFIG = {
    "database_url": obrigatoria("DATABASE_URL"),
    "jwt_secret": obrigatoria("JWT_SECRET"),
    "port": porta("PORT", 8000),
}`,
          javascript: `import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET é um segredo fraco'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Configuração inválida:', parsed.error.flatten().fieldErrors);
  process.exit(1); // falha na inicialização, não na primeira requisição
}
export const config = parsed.data;`,
          php: `<?php
// config/app.php: falha cedo se o ambiente estiver incompleto
function env_obrigatoria(string $nome): string
{
    $valor = trim((string) getenv($nome));
    if ($valor === '') {
        throw new RuntimeException("Configuração inválida: {$nome} é obrigatória");
    }
    return $valor;
}

$jwtSecret = env_obrigatoria('JWT_SECRET');
if (strlen($jwtSecret) < 32) {
    throw new RuntimeException('Configuração inválida: JWT_SECRET é um segredo fraco');
}

return [
    'database_url' => env_obrigatoria('DATABASE_URL'),
    'jwt_secret' => $jwtSecret,
    'port' => (int) (getenv('PORT') ?: 9000),
];`,
        },
      },
      {
        heading: 'Estratégias de deploy: rolling, blue/green e canary',
        explanation: `Colocar uma versão nova no ar é o momento de maior risco. As estratégias diferem em **quanto tráfego** a versão nova recebe e **com que rapidez** dá para voltar:

- **Rolling update**: troca as instâncias aos poucos (o padrão do Kubernetes). Simples e sem custo extra, mas durante a troca as duas versões convivem, e voltar significa outro rolling.
- **Blue/green**: dois ambientes completos. O "green" recebe a versão nova, é testado e então o roteador vira **100% do tráfego** de uma vez. O rollback é instantâneo: vira de volta para o "blue", que continua no ar. Custa o dobro de infraestrutura durante a troca.
- **Canary**: a versão nova recebe uma fatia pequena do tráfego (1%, 5%, 25%…) enquanto métricas de erro e latência são comparadas com a versão estável. Se piorar, **rollback automático**; se estiver tudo bem, o peso aumenta até a promoção.

Detalhes que tornam o canary confiável:
- **Roteamento sticky** (por hash do usuário) para que a mesma pessoa não alterne entre versões a cada requisição.
- **Amostra mínima** antes de decidir, para evitar alarmes falsos com poucas requisições.
- **Migrações de banco compatíveis** com as duas versões (expand/contract), já que elas convivem.`,
        realWorldExample: `Um banco digital libera toda versão do app de pagamentos para 1% dos usuários por 30 minutos. Em um deploy, a taxa de erro do canary subiu de 0,2% para 3% em 4 minutos por causa de um timeout mal configurado; o rollback automático limitou o impacto a algumas centenas de transações, que foram reprocessadas.`,
      },
    ],
    keyTakeaways: [
      'Containers padronizam o ambiente; multi-stage e ordem das camadas deixam imagens pequenas e builds rápidos.',
      'Pipelines são DAGs: ordenação topológica define a ordem, ondas definem o paralelismo e ciclos devem ser rejeitados.',
      'Configuração vem do ambiente e deve ser validada antes do deploy; segredos nunca têm valor padrão.',
      'Blue/green troca tudo de uma vez com rollback instantâneo; canary expõe uma fatia e reverte sozinho se a taxa de erro subir.',
      'Roteamento sticky por hash e amostra mínima tornam o canary previsível e livre de alarmes falsos.',
    ],
  },
  exercises: [ex331, ex332, ex333],
};
