import { defineExercise } from '../../harness/build';
import { spy, type Json, type Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { traceDiagram } from '../diagrams';

const LESSON = 'l4-3';
const PHASE = 'phase-4';

/* ------------------------------------------------------------------ */
/* 4.3.1 — Distributed tracing: árvore de spans                        */
/* ------------------------------------------------------------------ */

const sp = (spanId: string, parentId: string | null, name: string, service: string, startMs: number, endMs: number): Json => ({
  spanId,
  parentId,
  name,
  service,
  startMs,
  endMs,
});

const CHECKOUT: Json[] = [
  sp('s5', 's1', 'payment.charge', 'payment', 150, 400),
  sp('s1', null, 'GET /checkout', 'api', 0, 420),
  sp('s3', 's1', 'cart.load', 'cart', 70, 140),
  sp('s6', 's5', 'gateway.http', 'payment', 170, 390),
  sp('s2', 's1', 'auth.verify', 'auth', 10, 60),
  sp('s7', 's5', 'fraud.check', 'fraud', 155, 200),
  sp('s4', 's3', 'db.query carts', 'cart', 80, 130),
];

const node = (spanId: string, name: string, service: string, durationMs: number, selfTimeMs: number, children: Json[] = []): Json => ({
  spanId,
  name,
  service,
  durationMs,
  selfTimeMs,
  children,
});

const ex431 = defineExercise({
  id: 'ex-4-3-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Distributed tracing: árvore de spans e gargalo',
  difficulty: 'Avançado',
  description: `O checkout leva 420 ms no p95 e ninguém sabe por quê: cada serviço jura que é rápido. O tracing distribuído registra **spans** — trechos de trabalho com início e fim — ligados por \`parentId\`. Falta a ferramenta que transforma a lista crua de spans em algo que um humano entende.

Cada span é \`{ spanId, parentId, name, service, startMs, endMs }\` (\`parentId\` nulo na raiz). Implemente:

**Validação** (todas as funções, nesta ordem): lista vazia → \`MissingRootError\`; \`spanId\` repetido → \`DuplicateSpanError\`; \`endMs < startMs\` → \`InvalidSpanError\`; \`parentId\` inexistente → \`OrphanSpanError\`; nenhuma raiz → \`MissingRootError\`; mais de uma raiz → \`MultipleRootsError\`; span que não é alcançável a partir da raiz (ciclo) → \`OrphanSpanError\`.

**\`buildTraceTree(spans)\`** → nó raiz \`{ spanId, name, service, durationMs, selfTimeMs, children }\`.
- Filhos ordenados por \`startMs\` e, no empate, por \`spanId\`.
- \`durationMs = endMs − startMs\`.
- \`selfTimeMs\` = duração menos o tempo coberto por **pelo menos um** filho. Filhos rodam em paralelo e podem se sobrepor: conte a **união** dos intervalos, cada um recortado ao intervalo do pai (relógios de máquinas diferentes podem divergir).

**\`renderTree(spans)\`** → lista de linhas \`nome [serviço] Nms\`, em pré-ordem, com 2 espaços de recuo por nível.

**\`criticalPath(spans)\`** → nomes do caminho que começa na raiz e, a cada nível, segue o filho que **termina por último** (empate: maior duração; depois menor \`spanId\`).

**\`bottleneck(spans)\`** → \`{ spanId, name, service, selfTimeMs }\` do span com maior tempo próprio (empate: menor \`startMs\`, depois menor \`spanId\`).`,
  examples: [
    {
      input: 'renderTree(trace do checkout)',
      output: "['GET /checkout [api] 420ms', '  auth.verify [auth] 50ms', '  cart.load [cart] 70ms', '    db.query carts [cart] 50ms', …]",
    },
    { input: 'bottleneck(trace do checkout)', output: "{ spanId: 's6', name: 'gateway.http', service: 'payment', selfTimeMs: 220 }" },
  ],
  constraints: ['Os spans chegam em qualquer ordem.', 'Até 10 mil spans por trace: evite O(n²).'],
  timeLimitMs: 3000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class MissingRootError(Exception):
    pass


class MultipleRootsError(Exception):
    pass


class OrphanSpanError(Exception):
    pass


class DuplicateSpanError(Exception):
    pass


class InvalidSpanError(Exception):
    pass


def build_trace_tree(spans):
    raise NotImplementedError


def render_tree(spans):
    raise NotImplementedError


def critical_path(spans):
    raise NotImplementedError


def bottleneck(spans):
    raise NotImplementedError
`,
    javascript: `class MissingRootError extends Error {}
class MultipleRootsError extends Error {}
class OrphanSpanError extends Error {}
class DuplicateSpanError extends Error {}
class InvalidSpanError extends Error {}

function buildTraceTree(spans) {}

function renderTree(spans) {}

function criticalPath(spans) {}

function bottleneck(spans) {}
`,
    php: `<?php

class MissingRootError extends RuntimeException {}
class MultipleRootsError extends RuntimeException {}
class OrphanSpanError extends RuntimeException {}
class DuplicateSpanError extends RuntimeException {}
class InvalidSpanError extends RuntimeException {}

function buildTraceTree(array $spans): array
{
    throw new Exception('Não implementado');
}

function renderTree(array $spans): array
{
    throw new Exception('Não implementado');
}

function criticalPath(array $spans): array
{
    throw new Exception('Não implementado');
}

function bottleneck(array $spans): array
{
    throw new Exception('Não implementado');
}
`,
  },
  officialSolutions: {
    python: `class MissingRootError(Exception):
    pass


class MultipleRootsError(Exception):
    pass


class OrphanSpanError(Exception):
    pass


class DuplicateSpanError(Exception):
    pass


class InvalidSpanError(Exception):
    pass


def _index(spans):
    if not spans:
        raise MissingRootError("trace sem spans")
    by_id = {}
    for span in spans:
        if span["spanId"] in by_id:
            raise DuplicateSpanError(f"span repetido: {span['spanId']}")
        by_id[span["spanId"]] = span
    for span in spans:
        if span["endMs"] < span["startMs"]:
            raise InvalidSpanError(f"span {span['spanId']} termina antes de começar")
    children = {span_id: [] for span_id in by_id}
    roots = []
    for span in spans:
        parent = span.get("parentId")
        if parent is None:
            roots.append(span)
        elif parent not in by_id:
            raise OrphanSpanError(f"pai {parent} do span {span['spanId']} não existe")
        else:
            children[parent].append(span)
    if not roots:
        raise MissingRootError("nenhum span raiz")
    if len(roots) > 1:
        raise MultipleRootsError("mais de um span raiz")
    for kids in children.values():
        kids.sort(key=lambda s: (s["startMs"], s["spanId"]))
    reached, stack = 0, [roots[0]]
    while stack:
        current = stack.pop()
        reached += 1
        stack.extend(children[current["spanId"]])
    if reached != len(spans):
        raise OrphanSpanError("há spans que não se ligam à raiz")
    return roots[0], children


def _self_time(span, kids):
    start, end = span["startMs"], span["endMs"]
    intervals = sorted(
        (max(start, k["startMs"]), min(end, k["endMs"])) for k in kids if min(end, k["endMs"]) > max(start, k["startMs"])
    )
    covered, cur_start, cur_end = 0, None, None
    for a, b in intervals:
        if cur_end is None or a > cur_end:
            if cur_end is not None:
                covered += cur_end - cur_start
            cur_start, cur_end = a, b
        else:
            cur_end = max(cur_end, b)
    if cur_end is not None:
        covered += cur_end - cur_start
    return (end - start) - covered


def build_trace_tree(spans):
    root, children = _index(spans)

    def build(span):
        kids = children[span["spanId"]]
        return {
            "spanId": span["spanId"],
            "name": span["name"],
            "service": span["service"],
            "durationMs": span["endMs"] - span["startMs"],
            "selfTimeMs": _self_time(span, kids),
            "children": [build(kid) for kid in kids],
        }

    return build(root)


def render_tree(spans):
    lines = []

    def walk(node, depth):
        lines.append("  " * depth + f"{node['name']} [{node['service']}] {node['durationMs']}ms")
        for child in node["children"]:
            walk(child, depth + 1)

    walk(build_trace_tree(spans), 0)
    return lines


def critical_path(spans):
    root, children = _index(spans)
    path, current = [root["name"]], root
    while children[current["spanId"]]:
        current = min(
            children[current["spanId"]],
            key=lambda s: (-s["endMs"], -(s["endMs"] - s["startMs"]), s["spanId"]),
        )
        path.append(current["name"])
    return path


def bottleneck(spans):
    _, children = _index(spans)
    best = min(
        spans,
        key=lambda s: (-_self_time(s, children[s["spanId"]]), s["startMs"], s["spanId"]),
    )
    return {
        "spanId": best["spanId"],
        "name": best["name"],
        "service": best["service"],
        "selfTimeMs": _self_time(best, children[best["spanId"]]),
    }
`,
    javascript: `class MissingRootError extends Error {}
class MultipleRootsError extends Error {}
class OrphanSpanError extends Error {}
class DuplicateSpanError extends Error {}
class InvalidSpanError extends Error {}

const compareIds = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function indexSpans(spans) {
  if (spans.length === 0) throw new MissingRootError('trace sem spans');
  const byId = new Map();
  for (const span of spans) {
    if (byId.has(span.spanId)) throw new DuplicateSpanError('span repetido: ' + span.spanId);
    byId.set(span.spanId, span);
  }
  for (const span of spans) {
    if (span.endMs < span.startMs) throw new InvalidSpanError('span ' + span.spanId + ' termina antes de começar');
  }
  const children = new Map(spans.map((s) => [s.spanId, []]));
  const roots = [];
  for (const span of spans) {
    if (span.parentId == null) roots.push(span);
    else if (!byId.has(span.parentId)) throw new OrphanSpanError('pai ' + span.parentId + ' do span ' + span.spanId + ' não existe');
    else children.get(span.parentId).push(span);
  }
  if (roots.length === 0) throw new MissingRootError('nenhum span raiz');
  if (roots.length > 1) throw new MultipleRootsError('mais de um span raiz');
  for (const kids of children.values()) kids.sort((a, b) => a.startMs - b.startMs || compareIds(a.spanId, b.spanId));
  let reached = 0;
  const stack = [roots[0]];
  while (stack.length > 0) {
    const current = stack.pop();
    reached++;
    stack.push(...children.get(current.spanId));
  }
  if (reached !== spans.length) throw new OrphanSpanError('há spans que não se ligam à raiz');
  return { root: roots[0], children };
}

function selfTime(span, kids) {
  const intervals = kids
    .map((k) => [Math.max(span.startMs, k.startMs), Math.min(span.endMs, k.endMs)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let covered = 0;
  let current = null;
  for (const [a, b] of intervals) {
    if (current === null || a > current[1]) {
      if (current !== null) covered += current[1] - current[0];
      current = [a, b];
    } else {
      current[1] = Math.max(current[1], b);
    }
  }
  if (current !== null) covered += current[1] - current[0];
  return span.endMs - span.startMs - covered;
}

function buildTraceTree(spans) {
  const { root, children } = indexSpans(spans);
  const build = (span) => {
    const kids = children.get(span.spanId);
    return {
      spanId: span.spanId,
      name: span.name,
      service: span.service,
      durationMs: span.endMs - span.startMs,
      selfTimeMs: selfTime(span, kids),
      children: kids.map(build),
    };
  };
  return build(root);
}

function renderTree(spans) {
  const lines = [];
  const walk = (node, depth) => {
    lines.push('  '.repeat(depth) + node.name + ' [' + node.service + '] ' + node.durationMs + 'ms');
    for (const child of node.children) walk(child, depth + 1);
  };
  walk(buildTraceTree(spans), 0);
  return lines;
}

function criticalPath(spans) {
  const { root, children } = indexSpans(spans);
  const path = [root.name];
  let current = root;
  while (children.get(current.spanId).length > 0) {
    current = [...children.get(current.spanId)].sort(
      (a, b) => b.endMs - a.endMs || b.endMs - b.startMs - (a.endMs - a.startMs) || compareIds(a.spanId, b.spanId),
    )[0];
    path.push(current.name);
  }
  return path;
}

function bottleneck(spans) {
  const { children } = indexSpans(spans);
  const scored = spans.map((span) => ({ span, self: selfTime(span, children.get(span.spanId)) }));
  scored.sort((a, b) => b.self - a.self || a.span.startMs - b.span.startMs || compareIds(a.span.spanId, b.span.spanId));
  const { span, self } = scored[0];
  return { spanId: span.spanId, name: span.name, service: span.service, selfTimeMs: self };
}
`,
    php: `<?php

class MissingRootError extends RuntimeException {}
class MultipleRootsError extends RuntimeException {}
class OrphanSpanError extends RuntimeException {}
class DuplicateSpanError extends RuntimeException {}
class InvalidSpanError extends RuntimeException {}

/** @return array{0: array, 1: array<string, list<array>>} [raiz, filhos por spanId] */
function indexSpans(array $spans): array
{
    if ($spans === []) {
        throw new MissingRootError('trace sem spans');
    }
    $byId = [];
    foreach ($spans as $span) {
        if (array_key_exists($span['spanId'], $byId)) {
            throw new DuplicateSpanError("span repetido: {$span['spanId']}");
        }
        $byId[$span['spanId']] = $span;
    }
    foreach ($spans as $span) {
        if ($span['endMs'] < $span['startMs']) {
            throw new InvalidSpanError("span {$span['spanId']} termina antes de começar");
        }
    }
    $children = [];
    foreach ($spans as $span) {
        $children[$span['spanId']] = [];
    }
    $roots = [];
    foreach ($spans as $span) {
        $parent = $span['parentId'] ?? null;
        if ($parent === null) {
            $roots[] = $span;
        } elseif (!array_key_exists($parent, $byId)) {
            throw new OrphanSpanError("pai {$parent} do span {$span['spanId']} não existe");
        } else {
            $children[$parent][] = $span;
        }
    }
    if ($roots === []) {
        throw new MissingRootError('nenhum span raiz');
    }
    if (count($roots) > 1) {
        throw new MultipleRootsError('mais de um span raiz');
    }
    foreach ($children as $id => $kids) {
        usort($kids, fn ($a, $b) => $a['startMs'] <=> $b['startMs'] ?: strcmp($a['spanId'], $b['spanId']));
        $children[$id] = $kids;
    }
    $reached = 0;
    $stack = [$roots[0]];
    while ($stack !== []) {
        $current = array_pop($stack);
        $reached++;
        foreach ($children[$current['spanId']] as $kid) {
            $stack[] = $kid;
        }
    }
    if ($reached !== count($spans)) {
        throw new OrphanSpanError('há spans que não se ligam à raiz');
    }
    return [$roots[0], $children];
}

function spanSelfTime(array $span, array $kids): int|float
{
    $intervals = [];
    foreach ($kids as $kid) {
        $a = max($span['startMs'], $kid['startMs']);
        $b = min($span['endMs'], $kid['endMs']);
        if ($b > $a) {
            $intervals[] = [$a, $b];
        }
    }
    usort($intervals, fn ($x, $y) => $x[0] <=> $y[0]);
    $covered = 0;
    $current = null;
    foreach ($intervals as [$a, $b]) {
        if ($current === null || $a > $current[1]) {
            if ($current !== null) {
                $covered += $current[1] - $current[0];
            }
            $current = [$a, $b];
        } else {
            $current[1] = max($current[1], $b);
        }
    }
    if ($current !== null) {
        $covered += $current[1] - $current[0];
    }
    return $span['endMs'] - $span['startMs'] - $covered;
}

function buildTraceTree(array $spans): array
{
    [$root, $children] = indexSpans($spans);
    $build = function (array $span) use (&$build, $children): array {
        $kids = $children[$span['spanId']];
        return [
            'spanId' => $span['spanId'],
            'name' => $span['name'],
            'service' => $span['service'],
            'durationMs' => $span['endMs'] - $span['startMs'],
            'selfTimeMs' => spanSelfTime($span, $kids),
            'children' => array_map($build, $kids),
        ];
    };
    return $build($root);
}

function renderTree(array $spans): array
{
    $lines = [];
    $walk = function (array $node, int $depth) use (&$walk, &$lines): void {
        $lines[] = str_repeat('  ', $depth) . "{$node['name']} [{$node['service']}] {$node['durationMs']}ms";
        foreach ($node['children'] as $child) {
            $walk($child, $depth + 1);
        }
    };
    $walk(buildTraceTree($spans), 0);
    return $lines;
}

function criticalPath(array $spans): array
{
    [$root, $children] = indexSpans($spans);
    $path = [$root['name']];
    $current = $root;
    while ($children[$current['spanId']] !== []) {
        $kids = $children[$current['spanId']];
        usort($kids, fn ($a, $b) => $b['endMs'] <=> $a['endMs']
            ?: ($b['endMs'] - $b['startMs']) <=> ($a['endMs'] - $a['startMs'])
            ?: strcmp($a['spanId'], $b['spanId']));
        $current = $kids[0];
        $path[] = $current['name'];
    }
    return $path;
}

function bottleneck(array $spans): array
{
    [, $children] = indexSpans($spans);
    $scored = [];
    foreach ($spans as $span) {
        $scored[] = ['span' => $span, 'self' => spanSelfTime($span, $children[$span['spanId']])];
    }
    usort($scored, fn ($a, $b) => $b['self'] <=> $a['self']
        ?: $a['span']['startMs'] <=> $b['span']['startMs']
        ?: strcmp($a['span']['spanId'], $b['span']['spanId']));
    $best = $scored[0];
    return [
        'spanId' => $best['span']['spanId'],
        'name' => $best['span']['name'],
        'service' => $best['span']['service'],
        'selfTimeMs' => $best['self'],
    ];
}
`,
  },
  solutionExplanation: `Um trace é uma **árvore**: o primeiro passo é indexar os spans por id e agrupar os filhos de cada pai, em O(n). As validações protegem contra dados reais imperfeitos — spans perdidos no caminho (órfãos), ids repetidos por bug de instrumentação, relógios dessincronizados.

A métrica mais útil é o **tempo próprio** (self time): quanto de um span não é explicado pelos filhos. Um span de 250 ms que passa 235 ms esperando o gateway não é o problema — o gateway é. Como filhos podem rodar em paralelo, somar as durações deles contaria o mesmo tempo duas vezes; por isso calculamos a **união** dos intervalos (ordenar e mesclar), recortada ao intervalo do pai para tolerar pequenas diferenças de relógio.

O **caminho crítico** segue, a cada nível, o filho que termina por último: é a cadeia que determina quando o pai termina. Otimizar qualquer coisa fora dele não reduz a latência total. O span de maior tempo próprio dentro desse caminho costuma ser o gargalo que vale atacar primeiro — é exatamente o que ferramentas como Jaeger, Tempo e Honeycomb destacam na visão de cascata.`,
  tests: [
    {
      name: 'Renderiza a árvore em pré-ordem',
      hidden: false,
      steps: [
        {
          call: 'renderTree',
          args: [CHECKOUT],
          expect: [
            'GET /checkout [api] 420ms',
            '  auth.verify [auth] 50ms',
            '  cart.load [cart] 70ms',
            '    db.query carts [cart] 50ms',
            '  payment.charge [payment] 250ms',
            '    fraud.check [fraud] 45ms',
            '    gateway.http [payment] 220ms',
          ],
        },
      ],
    },
    {
      name: 'Encontra o gargalo',
      hidden: false,
      steps: [{ call: 'bottleneck', args: [CHECKOUT], expect: { spanId: 's6', name: 'gateway.http', service: 'payment', selfTimeMs: 220 } }],
    },
    {
      name: 'Caminho crítico',
      hidden: false,
      steps: [{ call: 'criticalPath', args: [CHECKOUT], expect: ['GET /checkout', 'payment.charge', 'gateway.http'] }],
    },
    {
      name: 'Árvore completa com tempo próprio',
      steps: [
        {
          call: 'buildTraceTree',
          args: [CHECKOUT],
          expect: node('s1', 'GET /checkout', 'api', 420, 50, [
            node('s2', 'auth.verify', 'auth', 50, 50),
            node('s3', 'cart.load', 'cart', 70, 20, [node('s4', 'db.query carts', 'cart', 50, 50)]),
            node('s5', 'payment.charge', 'payment', 250, 15, [
              node('s7', 'fraud.check', 'fraud', 45, 45),
              node('s6', 'gateway.http', 'payment', 220, 220),
            ]),
          ]),
        },
      ],
    },
    {
      name: 'Filhos paralelos não contam duas vezes',
      steps: [
        {
          call: 'buildTraceTree',
          args: [[sp('r', null, 'job', 'worker', 0, 100), sp('a', 'r', 'a', 'x', 10, 60), sp('b', 'r', 'b', 'x', 20, 50), sp('c', 'r', 'c', 'x', 55, 70)]],
          expect: node('r', 'job', 'worker', 100, 40, [node('a', 'a', 'x', 50, 50), node('b', 'b', 'x', 30, 30), node('c', 'c', 'x', 15, 15)]),
        },
      ],
    },
    {
      name: 'Filho que passa do pai é recortado',
      steps: [
        {
          call: 'buildTraceTree',
          args: [[sp('p', null, 'pai', 'api', 0, 100), sp('f', 'p', 'filho', 'db', 50, 150), sp('g', 'p', 'antes', 'db', -20, 10)]],
          expect: node('p', 'pai', 'api', 100, 40, [node('g', 'antes', 'db', 30, 30), node('f', 'filho', 'db', 100, 100)]),
        },
        {
          call: 'bottleneck',
          args: [[sp('p', null, 'pai', 'api', 0, 100), sp('f', 'p', 'filho', 'db', 50, 150), sp('g', 'p', 'antes', 'db', -20, 10)]],
          expect: { spanId: 'f', name: 'filho', service: 'db', selfTimeMs: 100 },
        },
      ],
    },
    {
      name: 'Erros de estrutura',
      steps: [
        { call: 'buildTraceTree', args: [[]], throws: 'MissingRootError' },
        { call: 'buildTraceTree', args: [[sp('a', null, 'a', 'x', 0, 10), sp('a', 'a', 'b', 'x', 0, 5)]], throws: 'DuplicateSpanError' },
        { call: 'buildTraceTree', args: [[sp('a', null, 'a', 'x', 0, 10), sp('b', 'zzz', 'b', 'x', 0, 5)]], throws: 'OrphanSpanError' },
        { call: 'renderTree', args: [[sp('a', null, 'a', 'x', 0, 10), sp('b', null, 'b', 'x', 0, 5)]], throws: 'MultipleRootsError' },
        { call: 'criticalPath', args: [[sp('a', null, 'a', 'x', 10, 5)]], throws: 'InvalidSpanError' },
      ],
    },
    {
      name: 'Ciclo e trace sem raiz',
      steps: [
        { call: 'buildTraceTree', args: [[sp('r', null, 'r', 'x', 0, 10), sp('a', 'b', 'a', 'x', 0, 5), sp('b', 'a', 'b', 'x', 0, 5)]], throws: 'OrphanSpanError' },
        { call: 'bottleneck', args: [[sp('a', 'b', 'a', 'x', 0, 5), sp('b', 'a', 'b', 'x', 0, 5)]], throws: 'MissingRootError' },
      ],
    },
    {
      name: 'Trace de um span só',
      steps: [
        { call: 'renderTree', args: [[sp('only', null, 'GET /health', 'api', 5, 7)]], expect: ['GET /health [api] 2ms'] },
        { call: 'criticalPath', args: [[sp('only', null, 'GET /health', 'api', 5, 7)]], expect: ['GET /health'] },
        { call: 'bottleneck', args: [[sp('only', null, 'GET /health', 'api', 5, 7)]], expect: { spanId: 'only', name: 'GET /health', service: 'api', selfTimeMs: 2 } },
      ],
    },
    {
      name: 'Desempates do caminho crítico',
      steps: [
        {
          call: 'criticalPath',
          args: [[sp('r', null, 'raiz', 'api', 0, 100), sp('x', 'r', 'curto', 'a', 60, 90), sp('y', 'r', 'longo', 'b', 20, 90), sp('z', 'r', 'cedo', 'c', 0, 50)]],
          expect: ['raiz', 'longo'],
        },
        {
          call: 'criticalPath',
          args: [[sp('r', null, 'raiz', 'api', 0, 100), sp('m', 'r', 'segundo', 'a', 10, 90), sp('k', 'r', 'primeiro', 'b', 10, 90)]],
          expect: ['raiz', 'primeiro'],
        },
      ],
    },
    {
      name: 'Desempate do gargalo',
      steps: [
        {
          call: 'bottleneck',
          args: [[sp('r', null, 'raiz', 'api', 0, 100), sp('b', 'r', 'b', 'x', 50, 100), sp('a', 'r', 'a', 'x', 0, 50)]],
          expect: { spanId: 'a', name: 'a', service: 'x', selfTimeMs: 50 },
        },
      ],
    },
    {
      name: 'Cadeia profunda',
      steps: [
        {
          call: 'renderTree',
          args: [[sp('d', 'c', 'nivel-3', 'svc', 3, 4), sp('a', null, 'nivel-0', 'svc', 0, 10), sp('c', 'b', 'nivel-2', 'svc', 2, 6), sp('b', 'a', 'nivel-1', 'svc', 1, 8)]],
          expect: ['nivel-0 [svc] 10ms', '  nivel-1 [svc] 7ms', '    nivel-2 [svc] 4ms', '      nivel-3 [svc] 1ms'],
        },
        {
          call: 'criticalPath',
          args: [[sp('d', 'c', 'nivel-3', 'svc', 3, 4), sp('a', null, 'nivel-0', 'svc', 0, 10), sp('c', 'b', 'nivel-2', 'svc', 2, 6), sp('b', 'a', 'nivel-1', 'svc', 1, 8)]],
          expect: ['nivel-0', 'nivel-1', 'nivel-2', 'nivel-3'],
        },
      ],
    },
    {
      name: 'Trace grande',
      steps: [
        {
          call: 'bottleneck',
          args: [
            [
              sp('root', null, 'batch', 'worker', 0, 100000),
              ...Array.from({ length: 3000 }, (_, i) => sp('item-' + i, 'root', 'item ' + i, 'worker', i * 30, i * 30 + 25)),
            ],
          ],
          expect: { spanId: 'root', name: 'batch', service: 'worker', selfTimeMs: 25000 },
        },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 4.3.2 — Agregador de métricas RED com percentis                     */
/* ------------------------------------------------------------------ */

const DURATIONS = [120, 80, 95, 300, 110, 90, 100, 85, 105, 1000];
const STATUSES = [200, 200, 201, 500, 200, 404, 200, 200, 200, 200];
const metricsAgg = (windowMs = 60000): Step => ({ new: 'MetricsAggregator', args: [windowMs], as: 'm' });
const record = (route: string, duration: number, status: number, ts: number): Step => ({ call: 'm.record', args: [route, duration, status, ts] });
const snap = (route: string, now: number, expected: Json): Step => ({ call: 'm.snapshot', args: [route, now], expect: expected });
const summary = (count: number, errors: number, ratePerSec: number, p50: number | null, p95: number | null, p99: number | null, max: number | null): Json => ({
  count,
  errors,
  errorRate: count === 0 ? 0 : errors / count,
  ratePerSec,
  p50,
  p95,
  p99,
  max,
});
const checkoutEvents = (): Step[] => DURATIONS.map((d, i) => record('/checkout', d, STATUSES[i], (i + 1) * 1000));

const ex432 = defineExercise({
  id: 'ex-4-3-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Agregador de métricas: percentis e RED',
  difficulty: 'Intermediário',
  description: `O painel mostra "latência média: 180 ms" e está tudo verde, mas os clientes reclamam de lentidão. A média esconde a cauda: 1 em cada 20 requisições leva mais de um segundo. O time quer as métricas **RED** (Rate, Errors, Duration) por rota, com **percentis**.

Implemente \`MetricsAggregator(windowMs)\` (\`windowMs\` inteiro ≥ 1, senão \`InvalidWindowError\`):

- \`record(route, durationMs, status, timestampMs)\`: registra uma requisição. \`durationMs\` negativo → \`InvalidMetricError\`. Os eventos podem chegar fora de ordem.
- \`snapshot(route, nowMs)\` considera só os eventos da rota com \`nowMs − windowMs < timestamp <= nowMs\` e devolve
  \`{ count, errors, errorRate, ratePerSec, p50, p95, p99, max }\`:
  - \`errors\`: status **≥ 500** (um 404 é erro do cliente, não do serviço).
  - \`errorRate = errors / count\`; \`ratePerSec = count / (windowMs / 1000)\`.
  - Percentil pelo método **nearest-rank**: ordene as durações; o percentil \`p\` é o elemento na posição \`⌈p/100 × n⌉\` (contando a partir de 1).
  - Sem eventos: contagens e taxas \`0\`, percentis e \`max\` \`null\`.
- \`slowest(nowMs, limit)\` → até \`limit\` rotas com eventos na janela, como \`{ route, p95, count }\`, da maior para a menor p95 (empate: rota em ordem alfabética).`,
  examples: [
    {
      input: 'durações 80, 85, 90, 95, 100, 105, 110, 120, 300, 1000',
      output: 'p50 = 100 (5º valor), p95 = 1000 (10º), p99 = 1000',
      explanation: 'A média seria 208,5 ms e esconderia a requisição de 1 segundo.',
    },
  ],
  constraints: ['Use o método nearest-rank exatamente como descrito, sem interpolar.', 'Status 4xx não contam como erro.'],
  timeLimitMs: 3000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidWindowError(ValueError):
    pass


class InvalidMetricError(ValueError):
    pass


class MetricsAggregator:
    def __init__(self, window_ms):
        raise NotImplementedError

    def record(self, route, duration_ms, status, timestamp_ms):
        raise NotImplementedError

    def snapshot(self, route, now_ms):
        raise NotImplementedError

    def slowest(self, now_ms, limit):
        raise NotImplementedError
`,
    javascript: `class InvalidWindowError extends Error {}
class InvalidMetricError extends Error {}

class MetricsAggregator {
  constructor(windowMs) {}

  record(route, durationMs, status, timestampMs) {}

  snapshot(route, nowMs) {}

  slowest(nowMs, limit) {}
}
`,
    php: `<?php

class InvalidWindowError extends InvalidArgumentException {}
class InvalidMetricError extends InvalidArgumentException {}

final class MetricsAggregator
{
    public function __construct(int|float $windowMs)
    {
        throw new Exception('Não implementado');
    }

    public function record(string $route, int|float $durationMs, int $status, int $timestampMs): void
    {
        throw new Exception('Não implementado');
    }

    public function snapshot(string $route, int $nowMs): array
    {
        throw new Exception('Não implementado');
    }

    public function slowest(int $nowMs, int $limit): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class InvalidWindowError(ValueError):
    pass


class InvalidMetricError(ValueError):
    pass


def _nearest_rank(sorted_values, p):
    rank = -(-p * len(sorted_values) // 100)    # teto de p * n / 100 só com inteiros
    return sorted_values[max(rank, 1) - 1]


class MetricsAggregator:
    def __init__(self, window_ms):
        if isinstance(window_ms, bool) or not isinstance(window_ms, int) or window_ms < 1:
            raise InvalidWindowError("janela deve ser um inteiro >= 1")
        self._window = window_ms
        self._events = {}       # rota -> lista de (timestamp, duração, status)

    def record(self, route, duration_ms, status, timestamp_ms):
        if duration_ms < 0:
            raise InvalidMetricError("duração não pode ser negativa")
        self._events.setdefault(route, []).append((timestamp_ms, duration_ms, status))

    def _in_window(self, route, now_ms):
        start = now_ms - self._window
        return [e for e in self._events.get(route, []) if start < e[0] <= now_ms]

    def snapshot(self, route, now_ms):
        events = self._in_window(route, now_ms)
        count = len(events)
        if count == 0:
            return {"count": 0, "errors": 0, "errorRate": 0, "ratePerSec": 0,
                    "p50": None, "p95": None, "p99": None, "max": None}
        durations = sorted(e[1] for e in events)
        errors = sum(1 for e in events if e[2] >= 500)
        return {
            "count": count,
            "errors": errors,
            "errorRate": errors / count,
            "ratePerSec": count * 1000 / self._window,
            "p50": _nearest_rank(durations, 50),
            "p95": _nearest_rank(durations, 95),
            "p99": _nearest_rank(durations, 99),
            "max": durations[-1],
        }

    def slowest(self, now_ms, limit):
        ranking = []
        for route in self._events:
            snap = self.snapshot(route, now_ms)
            if snap["count"] > 0:
                ranking.append({"route": route, "p95": snap["p95"], "count": snap["count"]})
        ranking.sort(key=lambda r: (-r["p95"], r["route"]))
        return ranking[:limit]
`,
    javascript: `class InvalidWindowError extends Error {}
class InvalidMetricError extends Error {}

function nearestRank(sorted, p) {
  const rank = Math.ceil((p * sorted.length) / 100);
  return sorted[Math.max(rank, 1) - 1];
}

class MetricsAggregator {
  #window;
  #events = new Map(); // rota -> [{ ts, duration, status }]

  constructor(windowMs) {
    if (!Number.isInteger(windowMs) || windowMs < 1) throw new InvalidWindowError('janela deve ser um inteiro >= 1');
    this.#window = windowMs;
  }

  record(route, durationMs, status, timestampMs) {
    if (durationMs < 0) throw new InvalidMetricError('duração não pode ser negativa');
    if (!this.#events.has(route)) this.#events.set(route, []);
    this.#events.get(route).push({ ts: timestampMs, duration: durationMs, status });
  }

  #inWindow(route, nowMs) {
    const start = nowMs - this.#window;
    return (this.#events.get(route) ?? []).filter((e) => e.ts > start && e.ts <= nowMs);
  }

  snapshot(route, nowMs) {
    const events = this.#inWindow(route, nowMs);
    const count = events.length;
    if (count === 0) {
      return { count: 0, errors: 0, errorRate: 0, ratePerSec: 0, p50: null, p95: null, p99: null, max: null };
    }
    const durations = events.map((e) => e.duration).sort((a, b) => a - b);
    const errors = events.filter((e) => e.status >= 500).length;
    return {
      count,
      errors,
      errorRate: errors / count,
      ratePerSec: (count * 1000) / this.#window,
      p50: nearestRank(durations, 50),
      p95: nearestRank(durations, 95),
      p99: nearestRank(durations, 99),
      max: durations[durations.length - 1],
    };
  }

  slowest(nowMs, limit) {
    const ranking = [];
    for (const route of this.#events.keys()) {
      const snap = this.snapshot(route, nowMs);
      if (snap.count > 0) ranking.push({ route, p95: snap.p95, count: snap.count });
    }
    ranking.sort((a, b) => b.p95 - a.p95 || (a.route < b.route ? -1 : a.route > b.route ? 1 : 0));
    return ranking.slice(0, limit);
  }
}
`,
    php: `<?php

class InvalidWindowError extends InvalidArgumentException {}
class InvalidMetricError extends InvalidArgumentException {}

final class MetricsAggregator
{
    private int $window;
    /** @var array<string, list<array{0: int, 1: int|float, 2: int}>> */
    private array $events = [];

    public function __construct(int|float $windowMs)
    {
        if (!is_int($windowMs) || $windowMs < 1) {
            throw new InvalidWindowError('janela deve ser um inteiro >= 1');
        }
        $this->window = $windowMs;
    }

    public function record(string $route, int|float $durationMs, int $status, int $timestampMs): void
    {
        if ($durationMs < 0) {
            throw new InvalidMetricError('duração não pode ser negativa');
        }
        $this->events[$route][] = [$timestampMs, $durationMs, $status];
    }

    private static function nearestRank(array $sorted, int $p): int|float
    {
        $rank = intdiv($p * count($sorted) + 99, 100);
        return $sorted[max($rank, 1) - 1];
    }

    public function snapshot(string $route, int $nowMs): array
    {
        $start = $nowMs - $this->window;
        $events = array_values(array_filter(
            $this->events[$route] ?? [],
            fn ($e) => $e[0] > $start && $e[0] <= $nowMs,
        ));
        $count = count($events);
        if ($count === 0) {
            return ['count' => 0, 'errors' => 0, 'errorRate' => 0, 'ratePerSec' => 0,
                'p50' => null, 'p95' => null, 'p99' => null, 'max' => null];
        }
        $durations = array_map(fn ($e) => $e[1], $events);
        sort($durations);
        $errors = count(array_filter($events, fn ($e) => $e[2] >= 500));
        return [
            'count' => $count,
            'errors' => $errors,
            'errorRate' => $errors / $count,
            'ratePerSec' => $count * 1000 / $this->window,
            'p50' => self::nearestRank($durations, 50),
            'p95' => self::nearestRank($durations, 95),
            'p99' => self::nearestRank($durations, 99),
            'max' => $durations[$count - 1],
        ];
    }

    public function slowest(int $nowMs, int $limit): array
    {
        $ranking = [];
        foreach (array_keys($this->events) as $route) {
            $snap = $this->snapshot((string) $route, $nowMs);
            if ($snap['count'] > 0) {
                $ranking[] = ['route' => (string) $route, 'p95' => $snap['p95'], 'count' => $snap['count']];
            }
        }
        usort($ranking, fn ($a, $b) => $b['p95'] <=> $a['p95'] ?: strcmp($a['route'], $b['route']));
        return array_slice($ranking, 0, $limit);
    }
}
`,
  },
  solutionExplanation: `**RED** resume a saúde de um serviço do ponto de vista de quem o usa: **Rate** (quantas requisições), **Errors** (quantas falharam) e **Duration** (quanto demoraram). Só erros 5xx contam, porque um 404 ou um 422 significam que o serviço respondeu corretamente a um pedido inválido.

A duração é descrita por **percentis**, não pela média. O p50 é a experiência típica; o p95 e o p99 mostram a **cauda**, onde estão os usuários mais irritados — e, em uma página que faz 20 chamadas, quase todo usuário encontra pelo menos uma requisição de p95. O método nearest-rank é o mais simples e sempre devolve um valor que realmente aconteceu.

Esta solução guarda os eventos e ordena a cada consulta: é exata, mas usa memória proporcional ao tráfego. Sistemas como Prometheus usam **histogramas** (contadores por faixa de latência), e bibliotecas como HDRHistogram e t-digest calculam percentis aproximados em memória constante — o mesmo raciocínio, trocando um pouco de precisão por escala.`,
  tests: [
    {
      name: 'Percentis e taxa de erro',
      hidden: false,
      steps: [metricsAgg(), ...checkoutEvents(), snap('/checkout', 10000, summary(10, 1, 10 / 60, 100, 1000, 1000, 1000))],
    },
    {
      name: 'Rota sem eventos',
      hidden: false,
      steps: [metricsAgg(), ...checkoutEvents(), snap('/login', 10000, summary(0, 0, 0, null, null, null, null))],
    },
    {
      name: 'Janela deslizante',
      hidden: false,
      steps: [
        metricsAgg(1000),
        record('/a', 10, 200, 0),
        record('/a', 20, 500, 500),
        record('/a', 30, 200, 1000),
        snap('/a', 1000, summary(2, 1, 2, 20, 30, 30, 30)),
        snap('/a', 999, summary(2, 1, 2, 10, 20, 20, 20)),
      ],
    },
    {
      name: 'Cem requisições',
      steps: [
        metricsAgg(60000),
        { call: 'm.record', args: ['/api', '$i', 200, '$i'], repeat: 100 },
        snap('/api', 99, summary(100, 0, 100 / 60, 49, 94, 98, 99)),
      ],
    },
    {
      name: 'Erros do cliente não contam',
      steps: [
        metricsAgg(10000),
        record('/x', 5, 400, 1),
        record('/x', 5, 404, 2),
        record('/x', 5, 422, 3),
        record('/x', 5, 503, 4),
        snap('/x', 5, summary(4, 1, 0.4, 5, 5, 5, 5)),
      ],
    },
    {
      name: 'Eventos fora de ordem',
      steps: [
        metricsAgg(1000),
        record('/y', 300, 200, 900),
        record('/y', 100, 200, 100),
        record('/y', 200, 200, 500),
        snap('/y', 1000, summary(3, 0, 3, 200, 300, 300, 300)),
        snap('/y', 1100, summary(2, 0, 2, 200, 300, 300, 300)),
      ],
    },
    {
      name: 'Eventos do futuro ficam de fora',
      steps: [metricsAgg(1000), record('/z', 50, 200, 2000), snap('/z', 1000, summary(0, 0, 0, null, null, null, null)), snap('/z', 2000, summary(1, 0, 1, 50, 50, 50, 50))],
    },
    {
      name: 'Rotas mais lentas',
      steps: [
        metricsAgg(60000),
        ...checkoutEvents(),
        record('/login', 40, 200, 100),
        record('/login', 60, 200, 200),
        record('/busca', 1000, 200, 300),
        record('/home', 60, 200, 400),
        record('/home', 40, 200, 500),
        { call: 'm.slowest', args: [10000, 3], expect: [{ route: '/busca', p95: 1000, count: 1 }, { route: '/checkout', p95: 1000, count: 10 }, { route: '/home', p95: 60, count: 2 }] },
        { call: 'm.slowest', args: [10000, 10], expect: [{ route: '/busca', p95: 1000, count: 1 }, { route: '/checkout', p95: 1000, count: 10 }, { route: '/home', p95: 60, count: 2 }, { route: '/login', p95: 60, count: 2 }] },
        { call: 'm.slowest', args: [120000, 5], expect: [] },
      ],
    },
    {
      name: 'Valores inválidos',
      steps: [
        { new: 'MetricsAggregator', args: [0], as: 'x1', throws: 'InvalidWindowError' },
        { new: 'MetricsAggregator', args: [1.5], as: 'x2', throws: 'InvalidWindowError' },
        metricsAgg(),
        { call: 'm.record', args: ['/a', -1, 200, 0], throws: 'InvalidMetricError' },
        snap('/a', 0, summary(0, 0, 0, null, null, null, null)),
      ],
    },
    {
      name: 'Um único evento',
      steps: [metricsAgg(2000), record('/u', 42, 500, 1), snap('/u', 1, summary(1, 1, 0.5, 42, 42, 42, 42))],
    },
    {
      name: 'Durações com casas decimais',
      steps: [
        metricsAgg(1000),
        record('/d', 1.5, 200, 1),
        record('/d', 0.25, 200, 2),
        record('/d', 3.75, 200, 3),
        record('/d', 2, 200, 4),
        snap('/d', 10, summary(4, 0, 4, 1.5, 3.75, 3.75, 3.75)),
      ],
    },
    {
      name: 'Muitos eventos',
      steps: [
        metricsAgg(100000),
        { call: 'm.record', args: ['/big', '$i', 200, '$i'], repeat: 5000 },
        snap('/big', 4999, summary(5000, 0, 50, 2499, 4749, 4949, 4999)),
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 4.3.3 — Logger estruturado com mascaramento de PII                  */
/* ------------------------------------------------------------------ */

const R = '[REDACTED]';
const logger = (options: Json = { level: 'info', context: { service: 'checkout' } }): Step => ({
  new: 'Logger',
  args: [spy('sink'), options],
  as: 'log',
});
const sink = (...entries: Json[]): Step => ({ spy: 'sink', calls: entries.map((e) => [e]) });

const ex433 = defineExercise({
  id: 'ex-4-3-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Logger estruturado com mascaramento de PII',
  difficulty: 'Intermediário',
  description: `Uma auditoria encontrou senhas, tokens de acesso e CPFs completos nos logs de produção — que ficam 90 dias num serviço de terceiros e são lidos por dezenas de pessoas. Pela LGPD, isso é um incidente. O time precisa de um logger que **estruture** os logs e **mascare** dados sensíveis automaticamente.

Implemente \`Logger(sink, options)\` com \`options = { level = 'info', context = {} }\`. Níveis, em ordem: \`debug\`, \`info\`, \`warn\`, \`error\` (outro → \`InvalidLevelError\`, também em \`log\`).

**Registro**
- \`log(level, message, fields = {})\` e os atalhos \`debug\`, \`info\`, \`warn\` e \`error(message, fields)\`.
- Níveis abaixo do mínimo são descartados. Os demais viram **um objeto** passado para \`sink(entry)\`:
  \`{ ...contexto, ...fields, level, message }\` — campos sobrescrevem o contexto, mas \`level\` e \`message\` sempre vêm da chamada.
- \`child(context)\` → novo logger com o mesmo sink e nível e o contexto mesclado (o novo vence).

**Mascaramento** (contexto e campos, recursivo em objetos e listas; nunca altere os objetos recebidos). Para cada chave, normalize o nome (minúsculas, sem \`_\` e \`-\`):
1. Contém \`password\`, \`senha\`, \`token\`, \`secret\`, \`apikey\` ou \`authorization\` → valor vira \`'[REDACTED]'\`, qualquer que seja o tipo.
2. Contém \`cpf\` → se o valor tiver exatamente 11 dígitos (ignorando outros caracteres), vira \`'***.***.***-NN'\` com os 2 últimos dígitos; senão \`'[REDACTED]'\`.
3. Contém \`email\` → texto com \`@\` e algo antes dele vira primeira letra + \`'***@'\` + domínio (\`joao@x.com\` → \`j***@x.com\`); senão \`'[REDACTED]'\`.
4. Qualquer outro texto (inclusive \`message\` e textos dentro de listas) tem os padrões substituídos:
   - CPF formatado \`000.000.000-00\` → \`***.***.***-00\`;
   - \`Bearer\` + espaço + token (letras, dígitos e \`._~+/=-\`) → \`Bearer [REDACTED]\`.`,
  examples: [
    {
      input: "log.info('login', { email: 'joao@exemplo.com', password: 'hunter2' })",
      output: "sink({ service: 'checkout', email: 'j***@exemplo.com', password: '[REDACTED]', level: 'info', message: 'login' })",
    },
  ],
  constraints: ['O sink recebe objetos, não texto: a serialização fica para o transporte.', 'Não modifique os objetos recebidos.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidLevelError(ValueError):
    pass


class Logger:
    def __init__(self, sink, options=None):
        raise NotImplementedError

    def log(self, level, message, fields=None):
        raise NotImplementedError

    def debug(self, message, fields=None):
        raise NotImplementedError

    def info(self, message, fields=None):
        raise NotImplementedError

    def warn(self, message, fields=None):
        raise NotImplementedError

    def error(self, message, fields=None):
        raise NotImplementedError

    def child(self, context):
        raise NotImplementedError
`,
    javascript: `class InvalidLevelError extends Error {}

class Logger {
  constructor(sink, options = {}) {}

  log(level, message, fields = {}) {}

  debug(message, fields = {}) {}

  info(message, fields = {}) {}

  warn(message, fields = {}) {}

  error(message, fields = {}) {}

  child(context) {}
}
`,
    php: `<?php

class InvalidLevelError extends InvalidArgumentException {}

final class Logger
{
    public function __construct(callable $sink, array $options = [])
    {
        throw new Exception('Não implementado');
    }

    public function log(string $level, string $message, array $fields = []): void
    {
        throw new Exception('Não implementado');
    }

    public function debug(string $message, array $fields = []): void
    {
        throw new Exception('Não implementado');
    }

    public function info(string $message, array $fields = []): void
    {
        throw new Exception('Não implementado');
    }

    public function warn(string $message, array $fields = []): void
    {
        throw new Exception('Não implementado');
    }

    public function error(string $message, array $fields = []): void
    {
        throw new Exception('Não implementado');
    }

    public function child(array $context): Logger
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import re


class InvalidLevelError(ValueError):
    pass


LEVELS = {"debug": 10, "info": 20, "warn": 30, "error": 40}
REDACTED = "[REDACTED]"
SECRET_KEYS = ("password", "senha", "token", "secret", "apikey", "authorization")
CPF_TEXT = re.compile(r"[0-9]{3}[.][0-9]{3}[.][0-9]{3}-([0-9]{2})")
BEARER = re.compile(r"Bearer [A-Za-z0-9._~+/=-]+")


def _mask_text(text):
    text = CPF_TEXT.sub(lambda m: "***.***.***-" + m.group(1), text)
    return BEARER.sub("Bearer " + REDACTED, text)


def _mask_cpf(value):
    digits = "".join(ch for ch in str(value) if ch.isdigit())
    return "***.***.***-" + digits[-2:] if len(digits) == 11 else REDACTED


def _mask_email(value):
    if isinstance(value, str) and "@" in value and value.index("@") > 0:
        local, domain = value.split("@", 1)
        return local[0] + "***@" + domain
    return REDACTED


def _mask_field(key, value):
    normalized = key.lower().replace("_", "").replace("-", "")
    if any(word in normalized for word in SECRET_KEYS):
        return REDACTED
    if "cpf" in normalized:
        return _mask_cpf(value)
    if "email" in normalized:
        return _mask_email(value)
    return _mask(value)


def _mask(value):
    if isinstance(value, dict):
        return {key: _mask_field(key, item) for key, item in value.items()}
    if isinstance(value, list):
        return [_mask(item) for item in value]
    if isinstance(value, str):
        return _mask_text(value)
    return value


class Logger:
    def __init__(self, sink, options=None):
        options = options or {}
        level = options.get("level", "info")
        if level not in LEVELS:
            raise InvalidLevelError(f"nível desconhecido: {level}")
        self._sink = sink
        self._level = level
        self._context = dict(options.get("context") or {})

    def log(self, level, message, fields=None):
        if level not in LEVELS:
            raise InvalidLevelError(f"nível desconhecido: {level}")
        if LEVELS[level] < LEVELS[self._level]:
            return
        entry = {**_mask(self._context), **_mask(fields or {})}
        entry["level"] = level
        entry["message"] = _mask_text(message)
        self._sink(entry)

    def debug(self, message, fields=None):
        self.log("debug", message, fields)

    def info(self, message, fields=None):
        self.log("info", message, fields)

    def warn(self, message, fields=None):
        self.log("warn", message, fields)

    def error(self, message, fields=None):
        self.log("error", message, fields)

    def child(self, context):
        return Logger(self._sink, {"level": self._level, "context": {**self._context, **context}})
`,
    javascript: `class InvalidLevelError extends Error {}

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const REDACTED = '[REDACTED]';
const SECRET_KEYS = ['password', 'senha', 'token', 'secret', 'apikey', 'authorization'];
const CPF_TEXT = /[0-9]{3}[.][0-9]{3}[.][0-9]{3}-([0-9]{2})/g;
const BEARER = /Bearer [A-Za-z0-9._~+/=-]+/g;

const maskText = (text) =>
  text.replace(CPF_TEXT, (_, last) => '***.***.***-' + last).replace(BEARER, 'Bearer ' + REDACTED);

function maskCpf(value) {
  const digits = String(value).replace(/[^0-9]/g, '');
  return digits.length === 11 ? '***.***.***-' + digits.slice(-2) : REDACTED;
}

function maskEmail(value) {
  if (typeof value === 'string' && value.indexOf('@') > 0) {
    const at = value.indexOf('@');
    return value[0] + '***@' + value.slice(at + 1);
  }
  return REDACTED;
}

function maskField(key, value) {
  const normalized = key.toLowerCase().replace(/[_-]/g, '');
  if (SECRET_KEYS.some((word) => normalized.includes(word))) return REDACTED;
  if (normalized.includes('cpf')) return maskCpf(value);
  if (normalized.includes('email')) return maskEmail(value);
  return mask(value);
}

function mask(value) {
  if (Array.isArray(value)) return value.map(mask);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, maskField(key, item)]));
  }
  if (typeof value === 'string') return maskText(value);
  return value;
}

class Logger {
  #sink;
  #level;
  #context;

  constructor(sink, options = {}) {
    const level = options.level ?? 'info';
    if (!(level in LEVELS)) throw new InvalidLevelError('nível desconhecido: ' + level);
    this.#sink = sink;
    this.#level = level;
    this.#context = { ...(options.context ?? {}) };
  }

  log(level, message, fields = {}) {
    if (!Object.hasOwn(LEVELS, level)) throw new InvalidLevelError('nível desconhecido: ' + level);
    if (LEVELS[level] < LEVELS[this.#level]) return;
    this.#sink({ ...mask(this.#context), ...mask(fields ?? {}), level, message: maskText(message) });
  }

  debug(message, fields = {}) {
    this.log('debug', message, fields);
  }

  info(message, fields = {}) {
    this.log('info', message, fields);
  }

  warn(message, fields = {}) {
    this.log('warn', message, fields);
  }

  error(message, fields = {}) {
    this.log('error', message, fields);
  }

  child(context) {
    return new Logger(this.#sink, { level: this.#level, context: { ...this.#context, ...context } });
  }
}
`,
    php: `<?php

class InvalidLevelError extends InvalidArgumentException {}

final class Logger
{
    private const LEVELS = ['debug' => 10, 'info' => 20, 'warn' => 30, 'error' => 40];
    private const REDACTED = '[REDACTED]';
    private const SECRET_KEYS = ['password', 'senha', 'token', 'secret', 'apikey', 'authorization'];

    /** @var callable */
    private $sink;
    private string $level;
    private array $context;

    public function __construct(callable $sink, array $options = [])
    {
        $level = $options['level'] ?? 'info';
        if (!array_key_exists($level, self::LEVELS)) {
            throw new InvalidLevelError("nível desconhecido: {$level}");
        }
        $this->sink = $sink;
        $this->level = $level;
        $this->context = $options['context'] ?? [];
    }

    private static function maskText(string $text): string
    {
        $text = preg_replace_callback(
            '/[0-9]{3}[.][0-9]{3}[.][0-9]{3}-([0-9]{2})/',
            fn ($m) => '***.***.***-' . $m[1],
            $text,
        );
        return preg_replace('#Bearer [A-Za-z0-9._~+/=-]+#', 'Bearer ' . self::REDACTED, $text);
    }

    private static function maskCpf(mixed $value): string
    {
        $digits = preg_replace('/[^0-9]/', '', (string) $value);
        return strlen($digits) === 11 ? '***.***.***-' . substr($digits, -2) : self::REDACTED;
    }

    private static function maskEmail(mixed $value): string
    {
        if (is_string($value)) {
            $at = strpos($value, '@');
            if ($at !== false && $at > 0) {
                return $value[0] . '***@' . substr($value, $at + 1);
            }
        }
        return self::REDACTED;
    }

    private static function maskField(string $key, mixed $value): mixed
    {
        $normalized = str_replace(['_', '-'], '', strtolower($key));
        foreach (self::SECRET_KEYS as $word) {
            if (str_contains($normalized, $word)) {
                return self::REDACTED;
            }
        }
        if (str_contains($normalized, 'cpf')) {
            return self::maskCpf($value);
        }
        if (str_contains($normalized, 'email')) {
            return self::maskEmail($value);
        }
        return self::mask($value);
    }

    private static function mask(mixed $value): mixed
    {
        if (is_array($value)) {
            if (array_is_list($value)) {
                return array_map(fn ($item) => self::mask($item), $value);
            }
            $masked = [];
            foreach ($value as $key => $item) {
                $masked[$key] = self::maskField((string) $key, $item);
            }
            return $masked;
        }
        if (is_string($value)) {
            return self::maskText($value);
        }
        return $value;
    }

    public function log(string $level, string $message, array $fields = []): void
    {
        if (!array_key_exists($level, self::LEVELS)) {
            throw new InvalidLevelError("nível desconhecido: {$level}");
        }
        if (self::LEVELS[$level] < self::LEVELS[$this->level]) {
            return;
        }
        $entry = array_merge(self::mask($this->context), self::mask($fields));
        $entry['level'] = $level;
        $entry['message'] = self::maskText($message);
        ($this->sink)($entry);
    }

    public function debug(string $message, array $fields = []): void
    {
        $this->log('debug', $message, $fields);
    }

    public function info(string $message, array $fields = []): void
    {
        $this->log('info', $message, $fields);
    }

    public function warn(string $message, array $fields = []): void
    {
        $this->log('warn', $message, $fields);
    }

    public function error(string $message, array $fields = []): void
    {
        $this->log('error', $message, $fields);
    }

    public function child(array $context): Logger
    {
        return new Logger($this->sink, ['level' => $this->level, 'context' => array_merge($this->context, $context)]);
    }
}
`,
  },
  solutionExplanation: `Logs **estruturados** (objetos com campos, em vez de frases soltas) podem ser filtrados e agregados: "todos os erros do pedido P-1", "quantos timeouts por serviço". O **contexto** herdado por \`child\` é o que permite correlacionar: um logger por requisição carrega \`requestId\` e \`traceId\`, e toda linha daquela requisição sai com eles sem ninguém lembrar de passar.

O mascaramento acontece **na origem**, antes de o dado sair do processo: depois que uma senha chegou ao serviço de logs, ela está em backups, índices e exportações. Mascarar por **nome de campo** pega a maioria dos casos (\`password\`, \`accessToken\`, \`cpf_titular\`), e a varredura por **padrão** no texto pega o que escapa — o CPF interpolado numa mensagem, o cabeçalho \`Authorization\` copiado inteiro. Manter os últimos dígitos do CPF e a inicial do e-mail preserva utilidade para suporte sem expor o dado.

A função de máscara é **pura**: monta objetos novos em vez de alterar os recebidos, porque o mesmo objeto (o usuário, o corpo da requisição) continua sendo usado pela aplicação depois do log.`,
  tests: [
    {
      name: 'Registro estruturado com contexto',
      hidden: false,
      steps: [
        logger(),
        { call: 'log.info', args: ['pedido criado', { pedidoId: 'P-1', total: 250 }] },
        sink({ service: 'checkout', pedidoId: 'P-1', total: 250, level: 'info', message: 'pedido criado' }),
      ],
    },
    {
      name: 'Mascara senha, token e e-mail',
      hidden: false,
      steps: [
        logger(),
        { call: 'log.warn', args: ['login', { email: 'joao@exemplo.com', password: 'hunter2', accessToken: 'abc.def' }] },
        sink({ service: 'checkout', email: 'j***@exemplo.com', password: R, accessToken: R, level: 'warn', message: 'login' }),
      ],
    },
    {
      name: 'Filtra por nível mínimo',
      hidden: false,
      steps: [
        logger({ level: 'warn' }),
        { call: 'log.debug', args: ['a'] },
        { call: 'log.info', args: ['b'] },
        { call: 'log.warn', args: ['c'] },
        { call: 'log.error', args: ['d', { codigo: 500 }] },
        sink({ level: 'warn', message: 'c' }, { codigo: 500, level: 'error', message: 'd' }),
      ],
    },
    {
      name: 'CPF por chave',
      steps: [
        logger({}),
        { call: 'log.info', args: ['x', { cpf: '529.982.247-25', cpf_titular: '11144477735', cpfDependente: '123' }] },
        { call: 'log.info', args: ['y', { cpf: 39053344705 }] },
        sink(
          { cpf: '***.***.***-25', cpf_titular: '***.***.***-35', cpfDependente: R, level: 'info', message: 'x' },
          { cpf: '***.***.***-05', level: 'info', message: 'y' },
        ),
      ],
    },
    {
      name: 'Objetos e listas aninhados',
      steps: [
        logger({}),
        {
          call: 'log.info',
          args: ['cadastro', { usuario: { nome: 'Ana', senha: 'x', cartoes: [{ cardToken: 'tok_1', final: '4242' }] }, tags: ['novo', 'cpf 111.444.777-35'] }],
        },
        sink({
          usuario: { nome: 'Ana', senha: R, cartoes: [{ cardToken: R, final: '4242' }] },
          tags: ['novo', 'cpf ***.***.***-35'],
          level: 'info',
          message: 'cadastro',
        }),
      ],
    },
    {
      name: 'Mascara padrões dentro da mensagem',
      steps: [
        logger({}),
        { call: 'log.error', args: ['falha para CPF 529.982.247-25 com Bearer eyJhbGciOi.abc-123_x e Bearer outro'] },
        sink({ level: 'error', message: 'falha para CPF ***.***.***-25 com Bearer [REDACTED] e Bearer [REDACTED]' }),
      ],
    },
    {
      name: 'Logger filho herda e mescla contexto',
      steps: [
        logger(),
        { call: 'log.child', args: [{ requestId: 'r-1' }], as: 'req' },
        { call: 'req.child', args: [{ requestId: 'r-2', userId: 'u-9' }], as: 'sub' },
        { call: 'req.info', args: ['a'] },
        { call: 'sub.info', args: ['b'] },
        { call: 'log.info', args: ['c'] },
        sink(
          { service: 'checkout', requestId: 'r-1', level: 'info', message: 'a' },
          { service: 'checkout', requestId: 'r-2', userId: 'u-9', level: 'info', message: 'b' },
          { service: 'checkout', level: 'info', message: 'c' },
        ),
      ],
    },
    {
      name: 'Campos sobrescrevem o contexto, mas não level e message',
      steps: [
        logger(),
        { call: 'log.info', args: ['original', { service: 'outro', level: 'debug', message: 'trocada' }] },
        sink({ service: 'outro', level: 'info', message: 'original' }),
      ],
    },
    {
      name: 'Nível inválido',
      steps: [
        { new: 'Logger', args: [spy('sink'), { level: 'verbose' }], as: 'bad', throws: 'InvalidLevelError' },
        logger(),
        { call: 'log.log', args: ['trace', 'x'], throws: 'InvalidLevelError' },
        { call: 'log.log', args: ['error', 'via log', { ok: false }] },
        sink({ service: 'checkout', ok: false, level: 'error', message: 'via log' }),
      ],
    },
    {
      name: 'Variações de nomes sensíveis',
      steps: [
        logger({}),
        {
          call: 'log.info',
          args: ['h', { API_KEY: 'k', 'refresh-token': 't', Authorization: 'Bearer x', clientSecret: 's', senhaAtual: '1', token: 12345, password: null }],
        },
        sink({ API_KEY: R, 'refresh-token': R, Authorization: R, clientSecret: R, senhaAtual: R, token: R, password: R, level: 'info', message: 'h' }),
      ],
    },
    {
      name: 'E-mails inválidos',
      steps: [
        logger({}),
        { call: 'log.info', args: ['e', { emailContato: 'semarroba', email_secundario: '@dominio.com', email: 'a@b.co' }] },
        sink({ emailContato: R, email_secundario: R, email: 'a***@b.co', level: 'info', message: 'e' }),
      ],
    },
    {
      name: 'Contexto também é mascarado',
      steps: [
        logger({ level: 'debug', context: { service: 'auth', dbPassword: 'p4ss', adminEmail: 'root@empresa.com' } }),
        { call: 'log.debug', args: ['start'] },
        sink({ service: 'auth', dbPassword: R, adminEmail: 'r***@empresa.com', level: 'debug', message: 'start' }),
      ],
    },
    {
      name: 'Valores não textuais passam intactos',
      steps: [
        logger({}),
        { call: 'log.info', args: ['n', { quantidade: 3, ativo: true, vazio: null, lista: [1, 2, 3], preco: 9.9 }] },
        sink({ quantidade: 3, ativo: true, vazio: null, lista: [1, 2, 3], preco: 9.9, level: 'info', message: 'n' }),
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson43: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Observabilidade',
  summary: 'Logs estruturados, métricas e distributed tracing (OpenTelemetry) para debugar sistemas em produção.',
  content: {
    introduction: `Em produção você não tem depurador nem breakpoints. Quando um cliente diz "o checkout está lento" às 3 da manhã, as únicas fontes de verdade são os sinais que o sistema emite. **Observabilidade** é a capacidade de responder perguntas novas sobre o comportamento do sistema a partir desses sinais, sem precisar publicar código novo.

Os três pilares se complementam: **métricas** dizem *que* algo está errado (a taxa de erro subiu), **traces** dizem *onde* (o gateway de pagamento está levando 2 s), e **logs** dizem *por quê* (certificado expirado no provedor). Nesta aula você vai aprender a produzir cada um com qualidade, a conectá-los por um \`traceId\` comum e a transformar dados em alertas úteis.`,
    sections: [
      {
        heading: 'Logs estruturados',
        explanation: `Um log estruturado é um **evento com campos**, normalmente em JSON, em vez de uma frase livre. \`{"level":"error","msg":"pagamento recusado","pedidoId":"P-1","gateway":"alfa","latenciaMs":2300}\` pode ser filtrado, agrupado e contado; "Erro ao pagar pedido P-1 no alfa (2300ms)" só pode ser lido.

Boas práticas:
- **Níveis com significado**: \`error\` exige ação, \`warn\` é anormal mas tratado, \`info\` registra eventos de negócio, \`debug\` fica desligado em produção.
- **Contexto de correlação** em toda linha: \`requestId\`, \`traceId\`, \`userId\` — injetados por middleware, não à mão.
- **Nunca registre dados sensíveis**: senhas, tokens, documentos completos. Mascare na origem (LGPD e GDPR tratam logs como dado pessoal).
- **Logue eventos, não passos**: uma linha rica no fim da requisição vale mais que dez linhas "entrou na função X".
- Escreva em \`stdout\`; quem coleta, transporta e indexa é a plataforma (Fluent Bit, Vector, Loki, Elastic).`,
        realWorldExample: `Um time levava horas para investigar reclamações porque cada serviço logava texto livre. Depois de padronizar logs JSON com \`traceId\` propagado entre serviços, a investigação típica virou uma única consulta: \`traceId = "4bf92f..."\`, mostrando a requisição atravessando cinco serviços em ordem.`,
        codeExample: {
          python: `import logging

import structlog

structlog.configure(
    processors=[
        structlog.contextvars.merge_contextvars,      # contexto da requisição
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.JSONRenderer(),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
)
log = structlog.get_logger()


def middleware(request, call_next):
    structlog.contextvars.bind_contextvars(request_id=request.headers.get("x-request-id"))
    try:
        return call_next(request)
    finally:
        structlog.contextvars.clear_contextvars()


log.info("pedido_pago", pedido_id="P-1", valor_centavos=25000)`,
          javascript: `import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  redact: {
    paths: ['password', '*.password', 'req.headers.authorization', 'cpf'],
    censor: '[REDACTED]',
  },
});

app.use((req, _res, next) => {
  // logger filho: toda linha desta requisição sai com requestId
  req.log = logger.child({ requestId: req.get('x-request-id') ?? crypto.randomUUID() });
  next();
});

app.post('/pedidos/:id/pagar', async (req, res) => {
  req.log.info({ pedidoId: req.params.id }, 'pagamento iniciado');
  // ...
});`,
          php: `<?php
// Monolog com JSON e processador de contexto
use Monolog\\Formatter\\JsonFormatter;
use Monolog\\Handler\\StreamHandler;
use Monolog\\Level;
use Monolog\\Logger;
use Monolog\\LogRecord;

$handler = new StreamHandler('php://stdout', Level::Info);
$handler->setFormatter(new JsonFormatter());

$logger = new Logger('checkout');
$logger->pushHandler($handler);
$logger->pushProcessor(function (LogRecord $record) use ($requestId) {
    return $record->with(extra: $record->extra + ['request_id' => $requestId]);
});

$logger->info('pedido_pago', ['pedido_id' => 'P-1', 'valor_centavos' => 25000]);`,
        },
      },
      {
        heading: 'Métricas: RED, USE e percentis',
        explanation: `Métricas são números agregados ao longo do tempo — baratas de guardar e ideais para painéis e alertas. Dois métodos ajudam a escolher o que medir:

- **RED** (para serviços que recebem requisições): **R**ate, **E**rrors, **D**uration, por rota.
- **USE** (para recursos: CPU, disco, pool de conexões): **U**tilização, **S**aturação (fila de espera), **E**rros.

Tipos de métrica no Prometheus e no OpenTelemetry: **counter** (só cresce: requisições, erros), **gauge** (sobe e desce: conexões abertas, tamanho da fila) e **histogram** (distribuição: latência).

Use **percentis** para latência, nunca só a média. A média de 180 ms pode esconder um p99 de 3 s. E cuidado com a **cardinalidade**: cada combinação de rótulos vira uma série temporal. Rotular por \`rota\` é ótimo; por \`userId\` cria milhões de séries e derruba o servidor de métricas.

Por cima das métricas ficam os **SLOs** (por exemplo, 99,9% das requisições do checkout abaixo de 500 ms em 30 dias) e os alertas por **consumo do orçamento de erro** (*error budget*), que avisam quando o ritmo de falhas vai estourar o SLO — e não a cada pico isolado.`,
        realWorldExample: `Uma API de busca tinha média de 120 ms e ninguém via problema. Ao olhar o p99 por rota, o time encontrou 2,8 s em buscas com filtros de data, causadas por um índice ausente. A correção levou o p99 para 300 ms, e as reclamações de lentidão sumiram, embora a média tenha mudado pouco.`,
        codeExample: {
          python: `from prometheus_client import Counter, Histogram

REQUESTS = Counter("http_requests_total", "Requisições", ["route", "status"])
LATENCY = Histogram(
    "http_request_duration_seconds",
    "Latência",
    ["route"],
    buckets=(0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5),
)


def instrumentar(route, handler, request):
    with LATENCY.labels(route=route).time():       # mede a duração
        response = handler(request)
    REQUESTS.labels(route=route, status=str(response.status_code)).inc()
    return response

# p95 no PromQL:
# histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))`,
          javascript: `import client from 'prom-client';

const duration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Latência das requisições',
  labelNames: ['route', 'status'],
  buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

app.use((req, res, next) => {
  const end = duration.startTimer();
  res.on('finish', () => {
    // req.route.path ("/pedidos/:id"), nunca a URL crua: evita explosão de cardinalidade
    end({ route: req.route?.path ?? 'desconhecida', status: res.statusCode });
  });
  next();
});

app.get('/metrics', async (_req, res) => {
  res.type(client.register.contentType).send(await client.register.metrics());
});`,
          php: `<?php
// promphp/prometheus_client_php com armazenamento em Redis (compartilhado entre workers do PHP-FPM)
use Prometheus\\CollectorRegistry;
use Prometheus\\Storage\\Redis;

$registry = new CollectorRegistry(new Redis(['host' => 'redis']));
$histogram = $registry->getOrRegisterHistogram(
    'app',
    'http_request_duration_seconds',
    'Latência das requisições',
    ['route'],
    [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
);

$inicio = hrtime(true);
$resposta = $kernel->handle($request);
$histogram->observe((hrtime(true) - $inicio) / 1e9, [$rota]);`,
        },
      },
      {
        heading: 'Distributed tracing com OpenTelemetry',
        explanation: `Um **trace** acompanha uma requisição por todos os serviços que ela atravessa. Ele é formado por **spans**: cada span tem nome, serviço, início, fim, atributos e o id do span pai. O contexto (\`traceId\` e \`spanId\`) viaja entre serviços em cabeçalhos — o padrão W3C é o \`traceparent\`.

O **OpenTelemetry** é o padrão aberto para gerar traces, métricas e logs: SDKs para todas as linguagens, **instrumentação automática** de frameworks HTTP, clientes de banco e filas, e um protocolo comum (OTLP) para enviar os dados a qualquer backend (Jaeger, Tempo, Honeycomb, Datadog).

Lendo um trace em cascata:
- O **caminho crítico** é a cadeia de spans que determina o tempo total.
- O **tempo próprio** mostra quem está realmente gastando o tempo, e não só esperando filhos.
- Chamadas **em série** que poderiam ser paralelas aparecem como uma escada.
- Muitos spans curtos e iguais denunciam o problema **N+1**.

Em alto volume, use **amostragem** (por exemplo, 10% das requisições normais e 100% das que dão erro ou demoram — *tail sampling*).`,
        realWorldExample: `Um trace do checkout mostrou 40 spans \`SELECT * FROM produtos WHERE id = ?\` em sequência, um por item do carrinho. Trocar por uma consulta com \`WHERE id IN (...)\` reduziu o tempo de 600 ms para 45 ms. Sem o trace, o problema parecia "o banco está lento".`,
        diagramSvg: traceDiagram,
        codeExample: {
          python: `from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

provider = TracerProvider(resource=Resource.create({"service.name": "checkout"}))
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint="http://otel-collector:4318/v1/traces")))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer(__name__)


def cobrar(pedido):
    with tracer.start_as_current_span("payment.charge") as span:
        span.set_attribute("pedido.id", pedido.id)
        span.set_attribute("pedido.valor_centavos", pedido.total)
        return gateway.cobrar(pedido)   # o cliente HTTP instrumentado cria o span filho`,
          javascript: `// tracing.js, carregado antes da aplicação: node --import ./tracing.js server.js
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

const sdk = new NodeSDK({
  serviceName: 'checkout',
  traceExporter: new OTLPTraceExporter({ url: 'http://otel-collector:4318/v1/traces' }),
  instrumentations: [getNodeAutoInstrumentations()], // HTTP, Express, pg, Redis, Kafka...
});
sdk.start();

// span manual para um trecho de negócio
import { trace } from '@opentelemetry/api';
const tracer = trace.getTracer('checkout');
await tracer.startActiveSpan('fraud.check', async (span) => {
  try {
    span.setAttribute('pedido.id', pedidoId);
    return await antifraude.avaliar(pedido);
  } finally {
    span.end();
  }
});`,
          php: `<?php
// open-telemetry/sdk: span manual em torno de uma operação
use OpenTelemetry\\API\\Globals;
use OpenTelemetry\\API\\Trace\\StatusCode;

$tracer = Globals::tracerProvider()->getTracer('checkout');

$span = $tracer->spanBuilder('payment.charge')->startSpan();
$scope = $span->activate();
try {
    $span->setAttribute('pedido.id', $pedido->id);
    $resultado = $gateway->cobrar($pedido);
} catch (Throwable $erro) {
    $span->recordException($erro);
    $span->setStatus(StatusCode::STATUS_ERROR, $erro->getMessage());
    throw $erro;
} finally {
    $scope->detach();
    $span->end();
}`,
        },
      },
      {
        heading: 'Do sinal à ação: alertas e investigação',
        explanation: `Observabilidade só vale se levar a ações. Princípios para alertas:

- **Alerte sobre sintomas que o usuário sente** (taxa de erro, latência do checkout), não sobre causas (CPU a 80%). Causas vão para painéis de diagnóstico.
- **Todo alerta precisa de uma ação** e de um link para o *runbook*. Alerta que ninguém age vira ruído, e ruído faz o time ignorar o alerta que importa.
- Use **janelas e consumo de error budget** para evitar alertas por picos de segundos.

Um fluxo de investigação típico: o alerta de SLO dispara → o painel RED mostra a rota e o momento em que piorou → um **exemplar** (trace de exemplo ligado à métrica) abre a cascata da requisição lenta → o \`traceId\` leva aos logs daquele trecho, com a mensagem de erro exata. Os três sinais conectados pelo mesmo id transformam horas de suposição em minutos de leitura.`,
        realWorldExample: `Uma empresa de delivery reduziu os alertas noturnos de 40 por semana para 3 trocando alertas de CPU e memória por alertas de SLO por consumo de error budget. O tempo médio de resolução também caiu, porque cada alerta passou a apontar uma rota e um painel específico.`,
      },
    ],
    keyTakeaways: [
      'Logs estruturados com contexto de correlação são pesquisáveis; dados sensíveis são mascarados na origem.',
      'Meça RED por rota e USE por recurso; descreva latência com p50, p95 e p99, nunca só pela média.',
      'Traces mostram o caminho crítico e o tempo próprio de cada span: é ali que está o gargalo real.',
      'OpenTelemetry padroniza a coleta e permite trocar de backend sem reinstrumentar o código.',
      'Alerte sobre sintomas e SLOs; conecte métricas, traces e logs pelo mesmo traceId.',
    ],
  },
  exercises: [ex431, ex432, ex433],
};
