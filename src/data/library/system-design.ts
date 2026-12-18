import { defineExercise } from '../../harness/build';
import type { Json, Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { hashRingDiagram, loadBalancerDiagram } from '../diagrams';

const LESSON = 'l4-1';
const PHASE = 'phase-4';

/* ------------------------------------------------------------------ */
/* 4.1.1 — Rate limiter: token bucket e sliding window                 */
/* ------------------------------------------------------------------ */

const res = (allowed: boolean, remaining: number, retryAfterMs = 0): Json => ({ allowed, remaining, retryAfterMs });
const tb = (capacity: number, refillPerSecond: number): Step => ({ new: 'TokenBucket', args: [capacity, refillPerSecond], as: 'tb' });
const sw = (limit: number, windowMs: number): Step => ({ new: 'SlidingWindowLimiter', args: [limit, windowMs], as: 'sw' });
const take = (client: string, now: number, expected: Json, cost?: number): Step => ({
  call: 'tb.allow',
  args: cost === undefined ? [client, now] : [client, now, cost],
  expect: expected,
});
const hit = (client: string, now: number, expected: Json): Step => ({ call: 'sw.allow', args: [client, now], expect: expected });

const ex411 = defineExercise({
  id: 'ex-4-1-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Rate limiter: token bucket e sliding window',
  difficulty: 'Intermediário',
  description: `Um parceiro integrou com a API pública e, por um bug no retry, passou a mandar 4 mil requisições por segundo. Todos os outros clientes ficaram lentos. A API precisa de **limitação de taxa por cliente**, com dois algoritmos:

**\`TokenBucket(capacity, refillPerSecond)\`** — permite rajadas curtas e controla a taxa média.
- Cada cliente tem um balde que começa **cheio** com \`capacity\` fichas e ganha \`refillPerSecond\` fichas por segundo, **proporcionalmente ao tempo decorrido** e sem passar da capacidade. Se o relógio voltar no tempo, nada é creditado.
- \`allow(clientId, nowMs, cost = 1)\` consome \`cost\` fichas se houver. \`cost\` deve ser inteiro de 1 a \`capacity\` (senão \`InvalidCostError\`).
- Para evitar erros de ponto flutuante, trabalhe em **milifichas** inteiras: em \`t\` ms entram \`t × refillPerSecond\` milifichas.

**\`SlidingWindowLimiter(limit, windowMs)\`** — no máximo \`limit\` requisições aceitas em qualquer janela de \`windowMs\`.
- Uma requisição aceita em \`t\` deixa de contar quando \`now >= t + windowMs\`. Requisições negadas não contam.
- \`allow(clientId, nowMs)\`.

Os dois \`allow\` devolvem \`{ allowed, remaining, retryAfterMs }\`:
- \`remaining\`: fichas inteiras que sobraram (token bucket) ou requisições que ainda cabem na janela (sliding window), já descontando esta.
- \`retryAfterMs\`: \`0\` se aceita; se negada, quanto esperar para que a mesma requisição passe (arredondado para cima).

Parâmetros de construção devem ser inteiros ≥ 1 (senão \`InvalidConfigError\`). Clientes são independentes.`,
  examples: [
    {
      input: "tb = TokenBucket(3, 1); tb.allow('api-key-1', 0) // ×4",
      output: '{ allowed: true, remaining: 2 }, … remaining 0, depois { allowed: false, remaining: 0, retryAfterMs: 1000 }',
    },
    {
      input: "sw = SlidingWindowLimiter(2, 1000); sw.allow('c', 0); sw.allow('c', 500); sw.allow('c', 900)",
      output: '…, { allowed: false, remaining: 0, retryAfterMs: 100 }',
      explanation: 'A requisição de t=0 só sai da janela em t=1000.',
    },
  ],
  constraints: ['allow em O(1) amortizado para o token bucket.', 'Nada de setInterval ou relógio real: o tempo vem por parâmetro.'],
  timeLimitMs: 3000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidConfigError(ValueError):
    pass


class InvalidCostError(ValueError):
    pass


class TokenBucket:
    def __init__(self, capacity, refill_per_second):
        raise NotImplementedError

    def allow(self, client_id, now_ms, cost=1):
        raise NotImplementedError


class SlidingWindowLimiter:
    def __init__(self, limit, window_ms):
        raise NotImplementedError

    def allow(self, client_id, now_ms):
        raise NotImplementedError
`,
    javascript: `class InvalidConfigError extends Error {}
class InvalidCostError extends Error {}

class TokenBucket {
  constructor(capacity, refillPerSecond) {}

  allow(clientId, nowMs, cost = 1) {}
}

class SlidingWindowLimiter {
  constructor(limit, windowMs) {}

  allow(clientId, nowMs) {}
}
`,
    php: `<?php

class InvalidConfigError extends InvalidArgumentException {}
class InvalidCostError extends InvalidArgumentException {}

final class TokenBucket
{
    public function __construct(int|float $capacity, int|float $refillPerSecond)
    {
        throw new Exception('Não implementado');
    }

    public function allow(string $clientId, int $nowMs, int|float $cost = 1): array
    {
        throw new Exception('Não implementado');
    }
}

final class SlidingWindowLimiter
{
    public function __construct(int|float $limit, int|float $windowMs)
    {
        throw new Exception('Não implementado');
    }

    public function allow(string $clientId, int $nowMs): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `from collections import deque


class InvalidConfigError(ValueError):
    pass


class InvalidCostError(ValueError):
    pass


def _positive_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 1


class TokenBucket:
    def __init__(self, capacity, refill_per_second):
        if not _positive_int(capacity) or not _positive_int(refill_per_second):
            raise InvalidConfigError("capacidade e reposição devem ser inteiros >= 1")
        self._capacity_milli = capacity * 1000
        self._capacity = capacity
        self._rate = refill_per_second          # milifichas por milissegundo
        self._buckets = {}                      # cliente -> [milifichas, último instante]

    def allow(self, client_id, now_ms, cost=1):
        if not _positive_int(cost) or cost > self._capacity:
            raise InvalidCostError("custo deve ser inteiro entre 1 e a capacidade")
        bucket = self._buckets.get(client_id)
        if bucket is None:
            bucket = self._buckets[client_id] = [self._capacity_milli, now_ms]
        elapsed = max(0, now_ms - bucket[1])
        bucket[0] = min(self._capacity_milli, bucket[0] + elapsed * self._rate)
        bucket[1] = max(bucket[1], now_ms)
        need = cost * 1000
        if bucket[0] >= need:
            bucket[0] -= need
            return {"allowed": True, "remaining": bucket[0] // 1000, "retryAfterMs": 0}
        missing = need - bucket[0]
        retry = (missing + self._rate - 1) // self._rate
        return {"allowed": False, "remaining": bucket[0] // 1000, "retryAfterMs": retry}


class SlidingWindowLimiter:
    def __init__(self, limit, window_ms):
        if not _positive_int(limit) or not _positive_int(window_ms):
            raise InvalidConfigError("limite e janela devem ser inteiros >= 1")
        self._limit = limit
        self._window = window_ms
        self._logs = {}                          # cliente -> deque de instantes aceitos

    def allow(self, client_id, now_ms):
        log = self._logs.setdefault(client_id, deque())
        while log and log[0] <= now_ms - self._window:
            log.popleft()
        if len(log) < self._limit:
            log.append(now_ms)
            return {"allowed": True, "remaining": self._limit - len(log), "retryAfterMs": 0}
        return {"allowed": False, "remaining": 0, "retryAfterMs": log[0] + self._window - now_ms}
`,
    javascript: `class InvalidConfigError extends Error {}
class InvalidCostError extends Error {}

const positiveInt = (value) => Number.isInteger(value) && value >= 1;

class TokenBucket {
  #capacity;
  #rate; // milifichas por milissegundo
  #buckets = new Map(); // cliente -> { milli, last }

  constructor(capacity, refillPerSecond) {
    if (!positiveInt(capacity) || !positiveInt(refillPerSecond)) {
      throw new InvalidConfigError('capacidade e reposição devem ser inteiros >= 1');
    }
    this.#capacity = capacity;
    this.#rate = refillPerSecond;
  }

  allow(clientId, nowMs, cost = 1) {
    if (!positiveInt(cost) || cost > this.#capacity) {
      throw new InvalidCostError('custo deve ser inteiro entre 1 e a capacidade');
    }
    const max = this.#capacity * 1000;
    let bucket = this.#buckets.get(clientId);
    if (!bucket) {
      bucket = { milli: max, last: nowMs };
      this.#buckets.set(clientId, bucket);
    }
    const elapsed = Math.max(0, nowMs - bucket.last);
    bucket.milli = Math.min(max, bucket.milli + elapsed * this.#rate);
    bucket.last = Math.max(bucket.last, nowMs);
    const need = cost * 1000;
    if (bucket.milli >= need) {
      bucket.milli -= need;
      return { allowed: true, remaining: Math.floor(bucket.milli / 1000), retryAfterMs: 0 };
    }
    const retryAfterMs = Math.ceil((need - bucket.milli) / this.#rate);
    return { allowed: false, remaining: Math.floor(bucket.milli / 1000), retryAfterMs };
  }
}

class SlidingWindowLimiter {
  #limit;
  #window;
  #logs = new Map(); // cliente -> instantes aceitos (fila)

  constructor(limit, windowMs) {
    if (!positiveInt(limit) || !positiveInt(windowMs)) {
      throw new InvalidConfigError('limite e janela devem ser inteiros >= 1');
    }
    this.#limit = limit;
    this.#window = windowMs;
  }

  allow(clientId, nowMs) {
    if (!this.#logs.has(clientId)) this.#logs.set(clientId, []);
    const log = this.#logs.get(clientId);
    while (log.length > 0 && log[0] <= nowMs - this.#window) log.shift();
    if (log.length < this.#limit) {
      log.push(nowMs);
      return { allowed: true, remaining: this.#limit - log.length, retryAfterMs: 0 };
    }
    return { allowed: false, remaining: 0, retryAfterMs: log[0] + this.#window - nowMs };
  }
}
`,
    php: `<?php

class InvalidConfigError extends InvalidArgumentException {}
class InvalidCostError extends InvalidArgumentException {}

function isPositiveInt(mixed $value): bool
{
    return is_int($value) && $value >= 1;
}

final class TokenBucket
{
    private int $capacity;
    private int $rate; // milifichas por milissegundo
    /** @var array<string, array{milli: int, last: int}> */
    private array $buckets = [];

    public function __construct(int|float $capacity, int|float $refillPerSecond)
    {
        if (!isPositiveInt($capacity) || !isPositiveInt($refillPerSecond)) {
            throw new InvalidConfigError('capacidade e reposição devem ser inteiros >= 1');
        }
        $this->capacity = $capacity;
        $this->rate = $refillPerSecond;
    }

    public function allow(string $clientId, int $nowMs, int|float $cost = 1): array
    {
        if (!isPositiveInt($cost) || $cost > $this->capacity) {
            throw new InvalidCostError('custo deve ser inteiro entre 1 e a capacidade');
        }
        $max = $this->capacity * 1000;
        $bucket = $this->buckets[$clientId] ?? ['milli' => $max, 'last' => $nowMs];
        $elapsed = max(0, $nowMs - $bucket['last']);
        $bucket['milli'] = min($max, $bucket['milli'] + $elapsed * $this->rate);
        $bucket['last'] = max($bucket['last'], $nowMs);
        $need = $cost * 1000;
        if ($bucket['milli'] >= $need) {
            $bucket['milli'] -= $need;
            $this->buckets[$clientId] = $bucket;
            return ['allowed' => true, 'remaining' => intdiv($bucket['milli'], 1000), 'retryAfterMs' => 0];
        }
        $this->buckets[$clientId] = $bucket;
        $retry = intdiv($need - $bucket['milli'] + $this->rate - 1, $this->rate);
        return ['allowed' => false, 'remaining' => intdiv($bucket['milli'], 1000), 'retryAfterMs' => $retry];
    }
}

final class SlidingWindowLimiter
{
    private int $limit;
    private int $window;
    /** @var array<string, SplQueue> */
    private array $logs = [];

    public function __construct(int|float $limit, int|float $windowMs)
    {
        if (!isPositiveInt($limit) || !isPositiveInt($windowMs)) {
            throw new InvalidConfigError('limite e janela devem ser inteiros >= 1');
        }
        $this->limit = $limit;
        $this->window = $windowMs;
    }

    public function allow(string $clientId, int $nowMs): array
    {
        $log = $this->logs[$clientId] ??= new SplQueue();
        while (!$log->isEmpty() && $log->bottom() <= $nowMs - $this->window) {
            $log->dequeue();
        }
        if (count($log) < $this->limit) {
            $log->enqueue($nowMs);
            return ['allowed' => true, 'remaining' => $this->limit - count($log), 'retryAfterMs' => 0];
        }
        return ['allowed' => false, 'remaining' => 0, 'retryAfterMs' => $log->bottom() + $this->window - $nowMs];
    }
}
`,
  },
  solutionExplanation: `O **token bucket** não precisa de um cronômetro: a cada chamada ele calcula quanto tempo passou desde a última e credita as fichas proporcionais, limitadas à capacidade. Guardar **milifichas** inteiras evita que 0,1 + 0,2 fichas vire 0,30000000000000004 e um cliente seja negado por um erro de arredondamento. A capacidade define o tamanho da rajada permitida; a taxa de reposição define a média sustentável. O \`retryAfterMs\` sai direto da conta: fichas que faltam ÷ taxa, arredondado para cima — é o valor do cabeçalho \`Retry-After\`.

O **sliding window log** guarda os instantes das requisições aceitas e descarta os que saíram da janela. É exato (não tem o problema da janela fixa, que permite 2× o limite na virada do minuto), mas usa memória proporcional ao limite. O próximo horário livre é quando a requisição mais antiga sai da janela: \`maisAntiga + janela − agora\`.

Em produção, o estado fica em um armazenamento compartilhado (Redis com scripts Lua atômicos) para que todas as instâncias da API apliquem o mesmo limite.`,
  tests: [
    {
      name: 'Token bucket permite a rajada e depois nega',
      hidden: false,
      steps: [tb(3, 1), take('k1', 0, res(true, 2)), take('k1', 0, res(true, 1)), take('k1', 0, res(true, 0)), take('k1', 0, res(false, 0, 1000))],
    },
    {
      name: 'Token bucket repõe com o tempo',
      hidden: false,
      steps: [tb(3, 1), take('k1', 0, res(true, 2)), take('k1', 0, res(true, 1)), take('k1', 0, res(true, 0)), take('k1', 1000, res(true, 0)), take('k1', 1500, res(false, 0, 500))],
    },
    {
      name: 'Sliding window conta a janela deslizante',
      hidden: false,
      steps: [sw(2, 1000), hit('c', 0, res(true, 1)), hit('c', 500, res(true, 0)), hit('c', 900, res(false, 0, 100)), hit('c', 1000, res(true, 0))],
    },
    {
      name: 'Reposição proporcional',
      steps: [tb(2, 2), take('k', 0, res(true, 1)), take('k', 0, res(true, 0)), take('k', 250, res(false, 0, 250)), take('k', 500, res(true, 0))],
    },
    {
      name: 'Reposição não passa da capacidade',
      steps: [tb(5, 10), take('k', 0, res(true, 4)), take('k', 10000, res(true, 4)), take('k', 10000, res(true, 3))],
    },
    {
      name: 'Custo maior que 1',
      steps: [tb(10, 1), take('k', 0, res(true, 6), 4), take('k', 0, res(false, 6, 1000), 7), take('k', 0, res(true, 0), 6)],
    },
    {
      name: 'Parâmetros inválidos',
      steps: [
        tb(10, 1),
        { call: 'tb.allow', args: ['k', 0, 0], throws: 'InvalidCostError' },
        { call: 'tb.allow', args: ['k', 0, 11], throws: 'InvalidCostError' },
        { call: 'tb.allow', args: ['k', 0, 1.5], throws: 'InvalidCostError' },
        { new: 'TokenBucket', args: [0, 1], as: 'x1', throws: 'InvalidConfigError' },
        { new: 'TokenBucket', args: [5, 0], as: 'x2', throws: 'InvalidConfigError' },
        { new: 'SlidingWindowLimiter', args: [0, 1000], as: 'x3', throws: 'InvalidConfigError' },
        { new: 'SlidingWindowLimiter', args: [5, 0.5], as: 'x4', throws: 'InvalidConfigError' },
      ],
    },
    {
      name: 'Clientes são independentes',
      steps: [
        tb(1, 1),
        sw(1, 1000),
        take('a', 0, res(true, 0)),
        take('a', 0, res(false, 0, 1000)),
        take('b', 0, res(true, 0)),
        hit('a', 0, res(true, 0)),
        hit('b', 0, res(true, 0)),
        hit('a', 10, res(false, 0, 990)),
      ],
    },
    {
      name: 'Requisições negadas não ocupam a janela',
      steps: [
        sw(1, 1000),
        hit('c', 0, res(true, 0)),
        hit('c', 100, res(false, 0, 900)),
        hit('c', 500, res(false, 0, 500)),
        hit('c', 999, res(false, 0, 1)),
        hit('c', 1000, res(true, 0)),
      ],
    },
    {
      name: 'Retry-After preciso na janela',
      steps: [
        sw(3, 60000),
        hit('c', 0, res(true, 2)),
        hit('c', 10000, res(true, 1)),
        hit('c', 20000, res(true, 0)),
        hit('c', 30000, res(false, 0, 30000)),
        hit('c', 60000, res(true, 0)),
        hit('c', 60001, res(false, 0, 9999)),
      ],
    },
    {
      name: 'Relógio voltando não credita fichas',
      steps: [tb(1, 1), take('k', 1000, res(true, 0)), take('k', 500, res(false, 0, 1000)), take('k', 1999, res(false, 0, 1)), take('k', 2000, res(true, 0))],
    },
    {
      name: 'Rajada grande com reposição rápida',
      steps: [
        tb(100, 50),
        { call: 'tb.allow', args: ['k', 0], repeat: 99 },
        take('k', 0, res(true, 0)),
        take('k', 0, res(false, 0, 20)),
        take('k', 20, res(true, 0)),
      ],
    },
    {
      name: 'Arredondamento do Retry-After para cima',
      steps: [tb(1, 3), take('k', 0, res(true, 0)), take('k', 100, res(false, 0, 234)), take('k', 334, res(true, 0))],
    },
    {
      name: 'Muitos clientes na janela',
      steps: [
        sw(2, 1000),
        { call: 'sw.allow', args: ['cliente-{i}', 0], expect: { allowed: true, remaining: 1, retryAfterMs: 0 }, repeat: 300 },
        { call: 'sw.allow', args: ['cliente-{i}', 1], expect: { allowed: true, remaining: 0, retryAfterMs: 0 }, repeat: 300 },
        { call: 'sw.allow', args: ['cliente-{i}', 2], expect: { allowed: false, remaining: 0, retryAfterMs: 998 }, repeat: 300 },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 4.1.2 — Consistent hashing ring                                     */
/* ------------------------------------------------------------------ */

const KEYS_1000 = Array.from({ length: 1000 }, (_, i) => 'key-' + i);
const ring = (vnodes: number, nodes: string[], as = 'r'): Step[] => [
  { new: 'HashRing', args: [vnodes], as },
  ...nodes.map((n): Step => ({ call: as + '.addNode', args: [n] })),
];
const lookup = (key: string, node: string, as = 'r'): Step => ({ call: as + '.getNode', args: [key], expect: node });

const ex412 = defineExercise({
  id: 'ex-4-1-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Anel de hash consistente',
  difficulty: 'Avançado',
  description: `O cache distribuído usa \`servidor = hash(chave) % N\`. Quando um quarto servidor entrou no cluster, **75% das chaves mudaram de lugar** de uma vez, o cache esvaziou e o banco caiu. Com **consistent hashing**, só as chaves que passam a pertencer ao novo servidor mudam.

Implemente \`HashRing(vnodes)\`:

**Função de hash** — \`hash(key)\` devolve um inteiro de 32 bits sem sinal:
1. **FNV-1a 32 bits** sobre os bytes UTF-8: comece com \`2166136261\`; para cada byte, \`h = h XOR byte\` e \`h = (h × 16777619) mod 2³²\`.
2. **Mistura final** (xorshift), sempre em 32 bits: \`h ^= (h << 13)\`, \`h ^= (h >>> 17)\`, \`h ^= (h << 5)\`.

**Anel**
- \`addNode(name)\` coloca \`vnodes\` pontos no anel, nas posições \`hash(name + '#' + i)\` para \`i\` de 0 a \`vnodes − 1\`. Nome repetido → \`DuplicateNodeError\`.
- \`removeNode(name)\` retira todos os pontos do nó. Nó inexistente → \`UnknownNodeError\`.
- \`getNode(key)\` → o nó do **primeiro ponto com posição ≥ hash(key)**, voltando ao início do anel se passar do fim. Em empate de posição, vale o nó de menor nome. Anel vazio → \`EmptyRingError\`.
- \`nodes()\` → nomes em ordem alfabética.
- \`distribution(keys)\` → \`{ nó: quantidade }\` para todos os nós (inclusive com 0).

A busca deve usar **busca binária** sobre os pontos ordenados.`,
  examples: [
    { input: "new HashRing(100).hash('hello')", output: '3947441262' },
    {
      input: "r.addNode('node-a'); r.addNode('node-b'); r.addNode('node-c'); r.getNode('user:1')",
      output: "'node-a'",
    },
  ],
  constraints: ['getNode em O(log n) sobre o número de pontos.', 'O resultado não pode depender da ordem em que os nós foram adicionados.'],
  timeLimitMs: 4000,
  memoryLimitMb: 192,
  starterCode: {
    python: `class EmptyRingError(Exception):
    pass


class DuplicateNodeError(ValueError):
    pass


class UnknownNodeError(LookupError):
    pass


class HashRing:
    def __init__(self, vnodes):
        self._vnodes = vnodes

    def hash(self, key):
        raise NotImplementedError

    def add_node(self, name):
        raise NotImplementedError

    def remove_node(self, name):
        raise NotImplementedError

    def get_node(self, key):
        raise NotImplementedError

    def nodes(self):
        raise NotImplementedError

    def distribution(self, keys):
        raise NotImplementedError
`,
    javascript: `class EmptyRingError extends Error {}
class DuplicateNodeError extends Error {}
class UnknownNodeError extends Error {}

class HashRing {
  constructor(vnodes) {
    this.vnodes = vnodes;
  }

  hash(key) {}

  addNode(name) {}

  removeNode(name) {}

  getNode(key) {}

  nodes() {}

  distribution(keys) {}
}
`,
    php: `<?php

class EmptyRingError extends RuntimeException {}
class DuplicateNodeError extends InvalidArgumentException {}
class UnknownNodeError extends OutOfBoundsException {}

final class HashRing
{
    public function __construct(private int $vnodes) {}

    public function hash(string $key): int
    {
        throw new Exception('Não implementado');
    }

    public function addNode(string $name): void
    {
        throw new Exception('Não implementado');
    }

    public function removeNode(string $name): void
    {
        throw new Exception('Não implementado');
    }

    public function getNode(string $key): string
    {
        throw new Exception('Não implementado');
    }

    public function nodes(): array
    {
        throw new Exception('Não implementado');
    }

    public function distribution(array $keys): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import bisect

MASK = 0xFFFFFFFF


class EmptyRingError(Exception):
    pass


class DuplicateNodeError(ValueError):
    pass


class UnknownNodeError(LookupError):
    pass


class HashRing:
    def __init__(self, vnodes):
        self._vnodes = vnodes
        self._points = []        # lista ordenada de (posição, nó)
        self._nodes = set()

    def hash(self, key):
        h = 2166136261
        for byte in key.encode("utf-8"):
            h ^= byte
            h = (h * 16777619) & MASK
        h ^= (h << 13) & MASK
        h ^= h >> 17
        h ^= (h << 5) & MASK
        return h

    def add_node(self, name):
        if name in self._nodes:
            raise DuplicateNodeError(f"nó {name} já está no anel")
        self._nodes.add(name)
        for i in range(self._vnodes):
            bisect.insort(self._points, (self.hash(f"{name}#{i}"), name))

    def remove_node(self, name):
        if name not in self._nodes:
            raise UnknownNodeError(f"nó {name} não está no anel")
        self._nodes.remove(name)
        self._points = [point for point in self._points if point[1] != name]

    def get_node(self, key):
        if not self._points:
            raise EmptyRingError("anel vazio")
        index = bisect.bisect_left(self._points, (self.hash(key), ""))
        if index == len(self._points):
            index = 0
        return self._points[index][1]

    def nodes(self):
        return sorted(self._nodes)

    def distribution(self, keys):
        counts = {name: 0 for name in sorted(self._nodes)}
        for key in keys:
            counts[self.get_node(key)] += 1
        return counts
`,
    javascript: `class EmptyRingError extends Error {}
class DuplicateNodeError extends Error {}
class UnknownNodeError extends Error {}

const encoder = new TextEncoder();

class HashRing {
  #vnodes;
  #points = []; // [posição, nó] ordenados
  #nodes = new Set();

  constructor(vnodes) {
    this.#vnodes = vnodes;
  }

  hash(key) {
    let h = 2166136261;
    for (const byte of encoder.encode(key)) {
      h ^= byte;
      h = Math.imul(h, 16777619) >>> 0;
    }
    h = (h ^ (h << 13)) >>> 0;
    h = (h ^ (h >>> 17)) >>> 0;
    h = (h ^ (h << 5)) >>> 0;
    return h;
  }

  #lowerBound(position) {
    let lo = 0;
    let hi = this.#points.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.#points[mid][0] < position) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  addNode(name) {
    if (this.#nodes.has(name)) throw new DuplicateNodeError('nó ' + name + ' já está no anel');
    this.#nodes.add(name);
    for (let i = 0; i < this.#vnodes; i++) this.#points.push([this.hash(name + '#' + i), name]);
    this.#points.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  }

  removeNode(name) {
    if (!this.#nodes.has(name)) throw new UnknownNodeError('nó ' + name + ' não está no anel');
    this.#nodes.delete(name);
    this.#points = this.#points.filter((point) => point[1] !== name);
  }

  getNode(key) {
    if (this.#points.length === 0) throw new EmptyRingError('anel vazio');
    const index = this.#lowerBound(this.hash(key));
    return this.#points[index === this.#points.length ? 0 : index][1];
  }

  nodes() {
    return [...this.#nodes].sort();
  }

  distribution(keys) {
    const counts = Object.fromEntries(this.nodes().map((name) => [name, 0]));
    for (const key of keys) counts[this.getNode(key)]++;
    return counts;
  }
}
`,
    php: `<?php

class EmptyRingError extends RuntimeException {}
class DuplicateNodeError extends InvalidArgumentException {}
class UnknownNodeError extends OutOfBoundsException {}

final class HashRing
{
    private const MASK = 0xFFFFFFFF;
    /** @var array<int, array{0: int, 1: string}> */
    private array $points = [];
    /** @var array<string, true> */
    private array $nodes = [];

    public function __construct(private int $vnodes) {}

    public function hash(string $key): int
    {
        $h = 2166136261;
        $length = strlen($key);
        for ($i = 0; $i < $length; $i++) {
            $h ^= ord($key[$i]);
            $h = ($h * 16777619) & self::MASK;
        }
        $h ^= ($h << 13) & self::MASK;
        $h ^= $h >> 17;
        $h ^= ($h << 5) & self::MASK;
        return $h;
    }

    public function addNode(string $name): void
    {
        if (isset($this->nodes[$name])) {
            throw new DuplicateNodeError("nó {$name} já está no anel");
        }
        $this->nodes[$name] = true;
        for ($i = 0; $i < $this->vnodes; $i++) {
            $this->points[] = [$this->hash("{$name}#{$i}"), $name];
        }
        usort($this->points, fn ($a, $b) => $a[0] <=> $b[0] ?: strcmp($a[1], $b[1]));
    }

    public function removeNode(string $name): void
    {
        if (!isset($this->nodes[$name])) {
            throw new UnknownNodeError("nó {$name} não está no anel");
        }
        unset($this->nodes[$name]);
        $this->points = array_values(array_filter($this->points, fn ($p) => $p[1] !== $name));
    }

    public function getNode(string $key): string
    {
        if ($this->points === []) {
            throw new EmptyRingError('anel vazio');
        }
        $position = $this->hash($key);
        $lo = 0;
        $hi = count($this->points);
        while ($lo < $hi) {
            $mid = intdiv($lo + $hi, 2);
            if ($this->points[$mid][0] < $position) {
                $lo = $mid + 1;
            } else {
                $hi = $mid;
            }
        }
        return $this->points[$lo === count($this->points) ? 0 : $lo][1];
    }

    public function nodes(): array
    {
        $names = array_map('strval', array_keys($this->nodes));
        sort($names, SORT_STRING);
        return $names;
    }

    public function distribution(array $keys): array
    {
        $counts = array_fill_keys($this->nodes(), 0);
        foreach ($keys as $key) {
            $counts[$this->getNode($key)]++;
        }
        return $counts;
    }
}
`,
  },
  solutionExplanation: `No anel, servidores e chaves são mapeados para o mesmo espaço de 0 a 2³² − 1. Cada chave pertence ao primeiro servidor encontrado "no sentido horário". Quando um servidor entra, ele só toma as chaves que caem logo antes dos seus pontos; quando sai, só as chaves dele vão para o vizinho. Em média, apenas **1/N** das chaves mudam de lugar, contra quase todas com \`hash % N\`.

Os **nós virtuais** resolvem o desequilíbrio: com um único ponto por servidor, os arcos têm tamanhos muito diferentes e um servidor pode ficar com metade das chaves. Com 100 pontos por servidor, os arcos se misturam e a carga fica próxima de uniforme — e mais pontos para um servidor maior funcionam como peso.

A função de hash importa: FNV-1a sozinho espalha mal textos que diferem só no último caractere (\`node-a#1\`, \`node-a#2\`…), formando aglomerados de pontos. A mistura final com xorshift espalha esses bits. Os pontos ficam ordenados para que \`getNode\` seja uma busca binária em O(log n), e o desempate por nome garante o mesmo resultado independentemente da ordem de inserção.`,
  tests: [
    {
      name: 'Função de hash',
      hidden: false,
      steps: [
        { new: 'HashRing', args: [10], as: 'r' },
        { call: 'r.hash', args: ['a'], expect: 1142599352 },
        { call: 'r.hash', args: [''], expect: 1176675959 },
        { call: 'r.hash', args: ['hello'], expect: 3947441262 },
      ],
    },
    {
      name: 'Chaves vão para o nó certo',
      hidden: false,
      steps: [
        ...ring(100, ['node-a', 'node-b', 'node-c']),
        lookup('user:1', 'node-a'),
        lookup('user:2', 'node-c'),
        lookup('pedido:42', 'node-c'),
        lookup('sessao:abc', 'node-a'),
        lookup('carrinho:7', 'node-b'),
      ],
    },
    {
      name: 'Anel vazio',
      hidden: false,
      steps: [{ new: 'HashRing', args: [10], as: 'r' }, { call: 'r.getNode', args: ['x'], throws: 'EmptyRingError' }],
    },
    {
      name: 'Distribuição com nós virtuais',
      steps: [
        ...ring(100, ['node-a', 'node-b', 'node-c']),
        { call: 'r.distribution', args: [KEYS_1000], expect: { 'node-a': 345, 'node-b': 299, 'node-c': 356 } },
      ],
    },
    {
      name: 'Novo nó só recebe chaves, ninguém troca entre os antigos',
      steps: [
        ...ring(100, ['node-a', 'node-b', 'node-c']),
        { call: 'r.addNode', args: ['node-d'] },
        { call: 'r.distribution', args: [KEYS_1000], expect: { 'node-a': 247, 'node-b': 238, 'node-c': 303, 'node-d': 212 } },
        lookup('user:1', 'node-d'),
        lookup('user:2', 'node-c'),
        lookup('pedido:42', 'node-c'),
        lookup('sessao:abc', 'node-d'),
        lookup('carrinho:7', 'node-d'),
      ],
    },
    {
      name: 'Remover um nó redistribui só as chaves dele',
      steps: [
        ...ring(100, ['node-a', 'node-b', 'node-c', 'node-d']),
        { call: 'r.removeNode', args: ['node-b'] },
        { call: 'r.distribution', args: [KEYS_1000], expect: { 'node-a': 309, 'node-c': 368, 'node-d': 323 } },
      ],
    },
    {
      name: 'Um ponto por nó e volta ao início do anel',
      steps: [
        ...ring(1, ['A', 'B']),
        lookup('a', 'B'),
        lookup('b', 'B'),
        lookup('k2', 'B'),
        lookup('c', 'A'),
        lookup('d', 'A'),
        lookup('e', 'A'),
      ],
    },
    {
      name: 'Erros de nó',
      steps: [
        ...ring(10, ['node-a']),
        { call: 'r.addNode', args: ['node-a'], throws: 'DuplicateNodeError' },
        { call: 'r.removeNode', args: ['node-z'], throws: 'UnknownNodeError' },
        { call: 'r.nodes', expect: ['node-a'] },
      ],
    },
    {
      name: 'nodes em ordem alfabética',
      steps: [
        ...ring(5, ['zeta', 'alfa', 'meio']),
        { call: 'r.nodes', expect: ['alfa', 'meio', 'zeta'] },
        { call: 'r.removeNode', args: ['meio'] },
        { call: 'r.nodes', expect: ['alfa', 'zeta'] },
      ],
    },
    {
      name: 'Esvaziar o anel',
      steps: [
        ...ring(10, ['a', 'b']),
        { call: 'r.removeNode', args: ['a'] },
        lookup('qualquer', 'b'),
        { call: 'r.removeNode', args: ['b'] },
        { call: 'r.getNode', args: ['qualquer'], throws: 'EmptyRingError' },
        { call: 'r.nodes', expect: [] },
      ],
    },
    {
      name: 'Ordem de inserção não importa',
      steps: [
        ...ring(100, ['node-c', 'node-a', 'node-b'], 'r2'),
        lookup('user:1', 'node-a', 'r2'),
        lookup('user:2', 'node-c', 'r2'),
        lookup('carrinho:7', 'node-b', 'r2'),
        { call: 'r2.distribution', args: [KEYS_1000], expect: { 'node-a': 345, 'node-b': 299, 'node-c': 356 } },
      ],
    },
    {
      name: 'Adicionar e remover o mesmo nó volta ao estado anterior',
      steps: [
        ...ring(100, ['node-a', 'node-b', 'node-c']),
        { call: 'r.addNode', args: ['node-d'] },
        { call: 'r.removeNode', args: ['node-d'] },
        { call: 'r.distribution', args: [KEYS_1000], expect: { 'node-a': 345, 'node-b': 299, 'node-c': 356 } },
        { call: 'r.distribution', args: [[]], expect: { 'node-a': 0, 'node-b': 0, 'node-c': 0 } },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 4.1.3 — Load balancer: smooth weighted round robin + health check   */
/* ------------------------------------------------------------------ */

const lb = (instances: [string, number][]): Step[] => [
  { new: 'LoadBalancer', as: 'lb' },
  ...instances.map(([id, weight]): Step => ({ call: 'lb.addInstance', args: [id, weight] })),
];
const picks = (ids: string[]): Step[] => ids.map((id): Step => ({ call: 'lb.next', expect: id }));
const fail3 = (id: string): Step => ({ call: 'lb.reportFailure', args: [id], repeat: 3 });

const ex413 = defineExercise({
  id: 'ex-4-1-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Load balancer com pesos e health check',
  difficulty: 'Intermediário',
  description: `O cluster tem servidores de tamanhos diferentes e, quando um deles trava, o balanceador continua mandando requisições para ele — 1 em cada 3 usuários vê erro 502.

Implemente \`LoadBalancer\` com **smooth weighted round robin** (o algoritmo do nginx) e **health check passivo**:

**Instâncias**
- \`addInstance(id, weight)\`: peso inteiro ≥ 1 (senão \`InvalidWeightError\`); id repetido → \`DuplicateInstanceError\`.
- \`removeInstance(id)\`; id desconhecido (aqui e nos métodos abaixo) → \`UnknownInstanceError\`.
- \`status()\` → \`[{ id, weight, healthy }]\` na ordem de inclusão.

**\`next()\`** — escolhe entre as instâncias **saudáveis**:
1. Para cada uma, na ordem de inclusão: \`atual += peso\`.
2. Escolha a de maior \`atual\` (empate: a incluída primeiro).
3. Subtraia da escolhida a soma dos pesos das saudáveis.
Nenhuma saudável → \`NoHealthyInstanceError\`. O resultado espalha as escolhas: pesos 5, 1, 1 geram \`a a b a c a a\`, e não \`a a a a a b c\`.

**Health check**
- \`reportFailure(id)\`: em uma instância saudável, soma uma falha consecutiva; na **3ª**, ela fica fora de rotação (contadores e \`atual\` zerados). Em uma instância fora de rotação, zera a sequência de sucessos.
- \`reportSuccess(id)\`: em uma saudável, zera as falhas; em uma fora de rotação, soma um sucesso consecutivo e, no **2º**, ela volta (contadores e \`atual\` zerados).`,
  examples: [
    { input: "pesos a=5, b=1, c=1; next() × 7", output: "a, a, b, a, c, a, a" },
    { input: "3 × reportFailure('a') com a=1, b=1", output: 'next() passa a devolver só b' },
  ],
  constraints: ['next em O(n) sobre o número de instâncias.', 'Instâncias fora de rotação não acumulam peso.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidWeightError(ValueError):
    pass


class DuplicateInstanceError(ValueError):
    pass


class UnknownInstanceError(LookupError):
    pass


class NoHealthyInstanceError(Exception):
    pass


class LoadBalancer:
    def __init__(self):
        raise NotImplementedError

    def add_instance(self, instance_id, weight):
        raise NotImplementedError

    def remove_instance(self, instance_id):
        raise NotImplementedError

    def next(self):
        raise NotImplementedError

    def report_failure(self, instance_id):
        raise NotImplementedError

    def report_success(self, instance_id):
        raise NotImplementedError

    def status(self):
        raise NotImplementedError
`,
    javascript: `class InvalidWeightError extends Error {}
class DuplicateInstanceError extends Error {}
class UnknownInstanceError extends Error {}
class NoHealthyInstanceError extends Error {}

class LoadBalancer {
  addInstance(id, weight) {}

  removeInstance(id) {}

  next() {}

  reportFailure(id) {}

  reportSuccess(id) {}

  status() {}
}
`,
    php: `<?php

class InvalidWeightError extends InvalidArgumentException {}
class DuplicateInstanceError extends InvalidArgumentException {}
class UnknownInstanceError extends OutOfBoundsException {}
class NoHealthyInstanceError extends RuntimeException {}

final class LoadBalancer
{
    public function addInstance(string $id, int|float $weight): void
    {
        throw new Exception('Não implementado');
    }

    public function removeInstance(string $id): void
    {
        throw new Exception('Não implementado');
    }

    public function next(): string
    {
        throw new Exception('Não implementado');
    }

    public function reportFailure(string $id): void
    {
        throw new Exception('Não implementado');
    }

    public function reportSuccess(string $id): void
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


class DuplicateInstanceError(ValueError):
    pass


class UnknownInstanceError(LookupError):
    pass


class NoHealthyInstanceError(Exception):
    pass


FAILURES_TO_EJECT = 3
SUCCESSES_TO_RECOVER = 2


class LoadBalancer:
    def __init__(self):
        self._instances = {}   # id -> estado; dict preserva a ordem de inclusão

    def _get(self, instance_id):
        if instance_id not in self._instances:
            raise UnknownInstanceError(f"instância desconhecida: {instance_id}")
        return self._instances[instance_id]

    def add_instance(self, instance_id, weight):
        if isinstance(weight, bool) or not isinstance(weight, int) or weight < 1:
            raise InvalidWeightError("peso deve ser inteiro >= 1")
        if instance_id in self._instances:
            raise DuplicateInstanceError(f"instância repetida: {instance_id}")
        self._instances[instance_id] = {
            "weight": weight, "current": 0, "healthy": True, "failures": 0, "successes": 0,
        }

    def remove_instance(self, instance_id):
        self._get(instance_id)
        del self._instances[instance_id]

    def next(self):
        healthy = [(iid, s) for iid, s in self._instances.items() if s["healthy"]]
        if not healthy:
            raise NoHealthyInstanceError("nenhuma instância saudável")
        total = sum(state["weight"] for _, state in healthy)
        best_id, best = None, None
        for instance_id, state in healthy:
            state["current"] += state["weight"]
            if best is None or state["current"] > best["current"]:
                best_id, best = instance_id, state
        best["current"] -= total
        return best_id

    def report_failure(self, instance_id):
        state = self._get(instance_id)
        if not state["healthy"]:
            state["successes"] = 0
            return
        state["failures"] += 1
        if state["failures"] >= FAILURES_TO_EJECT:
            state.update(healthy=False, failures=0, successes=0, current=0)

    def report_success(self, instance_id):
        state = self._get(instance_id)
        if state["healthy"]:
            state["failures"] = 0
            return
        state["successes"] += 1
        if state["successes"] >= SUCCESSES_TO_RECOVER:
            state.update(healthy=True, failures=0, successes=0, current=0)

    def status(self):
        return [
            {"id": instance_id, "weight": state["weight"], "healthy": state["healthy"]}
            for instance_id, state in self._instances.items()
        ]
`,
    javascript: `class InvalidWeightError extends Error {}
class DuplicateInstanceError extends Error {}
class UnknownInstanceError extends Error {}
class NoHealthyInstanceError extends Error {}

const FAILURES_TO_EJECT = 3;
const SUCCESSES_TO_RECOVER = 2;

class LoadBalancer {
  #instances = new Map(); // id -> estado; Map preserva a ordem de inclusão

  #get(id) {
    const state = this.#instances.get(id);
    if (!state) throw new UnknownInstanceError('instância desconhecida: ' + id);
    return state;
  }

  addInstance(id, weight) {
    if (!Number.isInteger(weight) || weight < 1) throw new InvalidWeightError('peso deve ser inteiro >= 1');
    if (this.#instances.has(id)) throw new DuplicateInstanceError('instância repetida: ' + id);
    this.#instances.set(id, { weight, current: 0, healthy: true, failures: 0, successes: 0 });
  }

  removeInstance(id) {
    this.#get(id);
    this.#instances.delete(id);
  }

  next() {
    const healthy = [...this.#instances].filter(([, state]) => state.healthy);
    if (healthy.length === 0) throw new NoHealthyInstanceError('nenhuma instância saudável');
    const total = healthy.reduce((sum, [, state]) => sum + state.weight, 0);
    let bestId = null;
    let best = null;
    for (const [id, state] of healthy) {
      state.current += state.weight;
      if (best === null || state.current > best.current) {
        bestId = id;
        best = state;
      }
    }
    best.current -= total;
    return bestId;
  }

  reportFailure(id) {
    const state = this.#get(id);
    if (!state.healthy) {
      state.successes = 0;
      return;
    }
    state.failures++;
    if (state.failures >= FAILURES_TO_EJECT) Object.assign(state, { healthy: false, failures: 0, successes: 0, current: 0 });
  }

  reportSuccess(id) {
    const state = this.#get(id);
    if (state.healthy) {
      state.failures = 0;
      return;
    }
    state.successes++;
    if (state.successes >= SUCCESSES_TO_RECOVER) Object.assign(state, { healthy: true, failures: 0, successes: 0, current: 0 });
  }

  status() {
    return [...this.#instances].map(([id, state]) => ({ id, weight: state.weight, healthy: state.healthy }));
  }
}
`,
    php: `<?php

class InvalidWeightError extends InvalidArgumentException {}
class DuplicateInstanceError extends InvalidArgumentException {}
class UnknownInstanceError extends OutOfBoundsException {}
class NoHealthyInstanceError extends RuntimeException {}

final class LoadBalancer
{
    private const FAILURES_TO_EJECT = 3;
    private const SUCCESSES_TO_RECOVER = 2;

    /** @var array<string, array{weight: int, current: int, healthy: bool, failures: int, successes: int}> */
    private array $instances = [];

    private function ensureKnown(string $id): void
    {
        if (!array_key_exists($id, $this->instances)) {
            throw new UnknownInstanceError("instância desconhecida: {$id}");
        }
    }

    public function addInstance(string $id, int|float $weight): void
    {
        if (!is_int($weight) || $weight < 1) {
            throw new InvalidWeightError('peso deve ser inteiro >= 1');
        }
        if (array_key_exists($id, $this->instances)) {
            throw new DuplicateInstanceError("instância repetida: {$id}");
        }
        $this->instances[$id] = ['weight' => $weight, 'current' => 0, 'healthy' => true, 'failures' => 0, 'successes' => 0];
    }

    public function removeInstance(string $id): void
    {
        $this->ensureKnown($id);
        unset($this->instances[$id]);
    }

    public function next(): string
    {
        $total = 0;
        foreach ($this->instances as $state) {
            if ($state['healthy']) {
                $total += $state['weight'];
            }
        }
        if ($total === 0) {
            throw new NoHealthyInstanceError('nenhuma instância saudável');
        }
        $bestId = null;
        foreach ($this->instances as $id => &$state) {
            if (!$state['healthy']) {
                continue;
            }
            $state['current'] += $state['weight'];
            if ($bestId === null || $state['current'] > $this->instances[$bestId]['current']) {
                $bestId = $id;
            }
        }
        unset($state);
        $this->instances[$bestId]['current'] -= $total;
        return (string) $bestId;
    }

    public function reportFailure(string $id): void
    {
        $this->ensureKnown($id);
        $state = &$this->instances[$id];
        if (!$state['healthy']) {
            $state['successes'] = 0;
            return;
        }
        $state['failures']++;
        if ($state['failures'] >= self::FAILURES_TO_EJECT) {
            $state = array_merge($state, ['healthy' => false, 'failures' => 0, 'successes' => 0, 'current' => 0]);
        }
    }

    public function reportSuccess(string $id): void
    {
        $this->ensureKnown($id);
        $state = &$this->instances[$id];
        if ($state['healthy']) {
            $state['failures'] = 0;
            return;
        }
        $state['successes']++;
        if ($state['successes'] >= self::SUCCESSES_TO_RECOVER) {
            $state = array_merge($state, ['healthy' => true, 'failures' => 0, 'successes' => 0, 'current' => 0]);
        }
    }

    public function status(): array
    {
        $result = [];
        foreach ($this->instances as $id => $state) {
            $result[] = ['id' => (string) $id, 'weight' => $state['weight'], 'healthy' => $state['healthy']];
        }
        return $result;
    }
}
`,
  },
  solutionExplanation: `O **smooth weighted round robin** mantém um "crédito" (\`atual\`) por instância. A cada escolha, todas ganham crédito igual ao próprio peso; a de maior crédito é escolhida e "paga" a soma dos pesos. Em um ciclo completo (soma dos pesos escolhas), cada instância é escolhida exatamente \`peso\` vezes, mas de forma **intercalada**: a instância pesada não recebe uma rajada de requisições seguidas, o que suaviza a carga.

O health check **passivo** usa as próprias respostas como sinal. Exigir **3 falhas consecutivas** para tirar uma instância evita reagir a um erro isolado; exigir **2 sucessos consecutivos** para trazê-la de volta evita o efeito sanfona (entra e sai a cada requisição). Uma instância fora de rotação não participa do cálculo e volta com crédito zerado, para não receber uma rajada acumulada ao retornar.

Em produção, os sucessos de uma instância fora de rotação vêm de **health checks ativos** (\`GET /health\` periódico), já que ela não recebe tráfego real.`,
  tests: [
    { name: 'Pesos 5, 1 e 1 intercalados', hidden: false, steps: [...lb([['a', 5], ['b', 1], ['c', 1]]), ...picks(['a', 'a', 'b', 'a', 'c', 'a', 'a'])] },
    { name: 'Pesos iguais viram round robin', hidden: false, steps: [...lb([['a', 1], ['b', 1], ['c', 1]]), ...picks(['a', 'b', 'c', 'a', 'b', 'c'])] },
    {
      name: 'Três falhas tiram a instância de rotação',
      hidden: false,
      steps: [...lb([['a', 1], ['b', 1]]), fail3('a'), ...picks(['b', 'b', 'b'])],
    },
    {
      name: 'Sucesso zera a sequência de falhas',
      steps: [
        ...lb([['a', 1], ['b', 1]]),
        { call: 'lb.reportFailure', args: ['a'], repeat: 2 },
        { call: 'lb.reportSuccess', args: ['a'] },
        { call: 'lb.reportFailure', args: ['a'], repeat: 2 },
        { call: 'lb.status', expect: [{ id: 'a', weight: 1, healthy: true }, { id: 'b', weight: 1, healthy: true }] },
        ...picks(['a', 'b']),
      ],
    },
    {
      name: 'Recuperação exige dois sucessos seguidos',
      steps: [
        ...lb([['a', 1], ['b', 1]]),
        fail3('a'),
        { call: 'lb.reportSuccess', args: ['a'] },
        { call: 'lb.reportFailure', args: ['a'] },
        { call: 'lb.reportSuccess', args: ['a'] },
        { call: 'lb.status', expect: [{ id: 'a', weight: 1, healthy: false }, { id: 'b', weight: 1, healthy: true }] },
        { call: 'lb.reportSuccess', args: ['a'] },
        { call: 'lb.status', expect: [{ id: 'a', weight: 1, healthy: true }, { id: 'b', weight: 1, healthy: true }] },
      ],
    },
    {
      name: 'Sem instâncias saudáveis',
      steps: [
        { new: 'LoadBalancer', as: 'lb' },
        { call: 'lb.next', throws: 'NoHealthyInstanceError' },
        { call: 'lb.addInstance', args: ['a', 2] },
        fail3('a'),
        { call: 'lb.next', throws: 'NoHealthyInstanceError' },
      ],
    },
    {
      name: 'Validações de instância',
      steps: [
        ...lb([['a', 1]]),
        { call: 'lb.addInstance', args: ['b', 0], throws: 'InvalidWeightError' },
        { call: 'lb.addInstance', args: ['b', -1], throws: 'InvalidWeightError' },
        { call: 'lb.addInstance', args: ['b', 1.5], throws: 'InvalidWeightError' },
        { call: 'lb.addInstance', args: ['a', 3], throws: 'DuplicateInstanceError' },
        { call: 'lb.removeInstance', args: ['z'], throws: 'UnknownInstanceError' },
        { call: 'lb.reportFailure', args: ['z'], throws: 'UnknownInstanceError' },
        { call: 'lb.reportSuccess', args: ['z'], throws: 'UnknownInstanceError' },
        { call: 'lb.status', expect: [{ id: 'a', weight: 1, healthy: true }] },
      ],
    },
    { name: 'Pesos 3 e 2', steps: [...lb([['a', 3], ['b', 2]]), ...picks(['a', 'b', 'a', 'b', 'a', 'a', 'b', 'a', 'b', 'a'])] },
    {
      name: 'Remover instância no meio do caminho',
      steps: [...lb([['a', 2], ['b', 1]]), ...picks(['a']), { call: 'lb.removeInstance', args: ['a'] }, ...picks(['b', 'b'])],
    },
    {
      name: 'Instância recuperada volta com crédito zerado',
      steps: [
        ...lb([['a', 1], ['b', 1], ['c', 1]]),
        ...picks(['a', 'b']),
        fail3('a'),
        ...picks(['c', 'c', 'b']),
        { call: 'lb.reportSuccess', args: ['a'], repeat: 2 },
        ...picks(['c', 'a', 'b', 'c', 'a', 'b']),
      ],
    },
    {
      name: 'Instância pesada fora e de volta',
      steps: [
        ...lb([['a', 5], ['b', 1], ['c', 1]]),
        ...picks(['a', 'a', 'b']),
        fail3('a'),
        ...picks(['c', 'c', 'c', 'c']),
        { call: 'lb.reportSuccess', args: ['a'], repeat: 2 },
        ...picks(['a', 'a', 'b', 'a', 'a', 'c', 'a']),
      ],
    },
    {
      name: 'Falhas em instância fora de rotação zeram a recuperação',
      steps: [
        ...lb([['a', 1], ['b', 1]]),
        fail3('a'),
        { call: 'lb.reportSuccess', args: ['a'] },
        { call: 'lb.reportFailure', args: ['a'] },
        { call: 'lb.reportSuccess', args: ['a'] },
        ...picks(['b', 'b']),
        { call: 'lb.reportSuccess', args: ['a'] },
        ...picks(['a', 'b']),
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson41: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'System Design',
  summary: 'Balanceamento de carga (Load Balancers), CDN, Rate Limiting, particionamento (Sharding) e Teorema CAP.',
  content: {
    introduction: `**System design** é a disciplina de organizar componentes — servidores, bancos, caches, filas, redes — para que um sistema continue rápido, disponível e correto quando o número de usuários cresce 10, 100 ou 1000 vezes. Não existe uma arquitetura certa: existem **trade-offs** entre custo, latência, consistência e complexidade.

Nesta aula você vai estudar os blocos mais comuns de sistemas em escala: **balanceadores de carga** que distribuem tráfego e isolam falhas, **CDNs** que aproximam o conteúdo do usuário, **rate limiting** que protege a capacidade, **particionamento (sharding)** com consistent hashing, e o **Teorema CAP**, que explica o que acontece quando a rede falha entre partes do sistema.`,
    sections: [
      {
        heading: 'Escalar vertical e horizontalmente',
        explanation: `Há duas formas de ganhar capacidade:

- **Vertical (scale up)**: máquina maior — mais CPU, memória, disco. Simples, sem mudar o código, mas tem teto e o servidor continua sendo um ponto único de falha.
- **Horizontal (scale out)**: mais máquinas iguais atrás de um balanceador. Escala quase sem limite e tolera falhas, mas exige que a aplicação seja **stateless**: nada de sessão em memória local; o estado vai para banco, cache ou token assinado.

Um caminho típico de crescimento: um servidor → app e banco separados → várias instâncias da app atrás de um load balancer → réplicas de leitura do banco → cache → filas para trabalho assíncrono → particionamento dos dados. Cada passo só se justifica quando o anterior vira gargalo **medido**.`,
        realWorldExample: `Um SaaS de agendamento aguentou os primeiros 50 mil clientes com um único servidor grande e um PostgreSQL. O primeiro gargalo real foram os relatórios pesados competindo com o tráfego normal; uma réplica de leitura só para relatórios resolveu por mais dois anos, sem nenhum sharding.`,
      },
      {
        heading: 'Load balancers e CDN',
        explanation: `Um **load balancer** recebe as requisições e as distribui entre instâncias. Pode operar na **camada 4** (TCP, muito rápido, sem olhar o conteúdo) ou na **camada 7** (HTTP: roteia por caminho, cabeçalho, cookie; faz TLS e compressão).

Algoritmos comuns:
- **Round robin** e **weighted round robin** (instâncias maiores recebem mais).
- **Least connections**: manda para quem tem menos conexões abertas — bom quando as requisições têm duração muito variável.
- **Hash do IP ou do usuário**: mantém afinidade (útil para caches locais).

O balanceador também faz **health checks**: ativos (consulta \`/health\` periodicamente) e passivos (observa erros nas respostas), tirando instâncias doentes de rotação.

Uma **CDN** (Content Delivery Network) é uma rede de servidores espalhados pelo mundo que guarda cópias de conteúdo estático (imagens, JS, CSS, vídeos) e até respostas de API cacheáveis perto do usuário. Reduz latência e tira carga da origem. O controle é feito por cabeçalhos como \`Cache-Control: public, max-age=31536000, immutable\` para arquivos versionados.`,
        realWorldExample: `Um portal de notícias passou a servir as páginas de matérias pela CDN com \`max-age=60\`. No pico de uma eleição, 98% das requisições foram atendidas pela borda e a origem recebeu só 1 requisição por minuto por página, mesmo com milhões de leitores.`,
        diagramSvg: loadBalancerDiagram,
        codeExample: {
          python: `# nginx.conf (o algoritmo padrão do upstream do nginx é o smooth weighted round robin)
upstream api {
    server app-1:8000 weight=5 max_fails=3 fail_timeout=30s;
    server app-2:8000 weight=1 max_fails=3 fail_timeout=30s;
    server app-3:8000 backup;          # só recebe tráfego se os outros caírem
}

server {
    listen 443 ssl;
    location /api/ {
        proxy_pass http://api;
        proxy_next_upstream error timeout http_502 http_503;
    }
    location /static/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        root /var/www;
    }
}`,
          javascript: `// Health check que o balanceador consulta: verifica dependências críticas, rápido e sem efeitos colaterais
import express from 'express';

const app = express();

app.get('/health', async (_req, res) => {
  const checks = await Promise.allSettled([db.query('SELECT 1'), redis.ping()]);
  const healthy = checks.every((c) => c.status === 'fulfilled');
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degradado',
    db: checks[0].status,
    cache: checks[1].status,
  });
});`,
          php: `<?php
// routes/web.php (Laravel): rota de saúde para o balanceador
Route::get('/health', function () {
    $checks = [
        'db' => rescue(fn () => DB::select('SELECT 1') !== null, false),
        'cache' => rescue(fn () => Cache::store('redis')->put('health', 1, 5), false),
    ];
    $healthy = !in_array(false, $checks, true);

    return response()->json(
        ['status' => $healthy ? 'ok' : 'degradado'] + $checks,
        $healthy ? 200 : 503,
    );
});`,
        },
      },
      {
        heading: 'Rate limiting',
        explanation: `**Rate limiting** protege a capacidade do sistema e garante justiça entre clientes. Os algoritmos mais usados:

- **Janela fixa**: conta requisições por minuto cheio. Simples, mas permite o dobro do limite na virada (59s e 61s).
- **Sliding window log**: guarda o instante de cada requisição aceita; exato, mas usa mais memória.
- **Sliding window counter**: aproxima a janela deslizante com dois contadores de janelas fixas ponderados.
- **Token bucket**: fichas repostas a uma taxa constante; permite rajadas até a capacidade do balde e controla a média. É o mais usado em APIs (AWS, Stripe).

Boas práticas: limite por **chave de API ou usuário** (não só por IP), responda \`429 Too Many Requests\` com \`Retry-After\`, exponha os cabeçalhos \`RateLimit-Limit\`, \`RateLimit-Remaining\` e \`RateLimit-Reset\`, e guarde o estado em um armazenamento compartilhado (Redis) para que todas as instâncias apliquem o mesmo limite.`,
        realWorldExample: `A API do GitHub limita usuários autenticados a 5000 requisições por hora e devolve \`x-ratelimit-remaining\` em toda resposta. Clientes bem escritos leem esse cabeçalho e desaceleram antes de receber um 429.`,
        codeExample: {
          python: `import time

import redis

r = redis.Redis()

# Token bucket atômico no Redis: o script Lua roda sem interrupção
TOKEN_BUCKET = """
local capacity, rate, now = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local state = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(state[1]) or capacity
local ts = tonumber(state[2]) or now
tokens = math.min(capacity, tokens + (now - ts) * rate / 1000)
local allowed = tokens >= 1
if allowed then tokens = tokens - 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], 60000)
return allowed and 1 or 0
"""
allow = r.register_script(TOKEN_BUCKET)


def permitido(api_key):
    return allow(keys=[f"rl:{api_key}"], args=[100, 50, int(time.time() * 1000)]) == 1`,
          javascript: `import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';

// 100 requisições por minuto por chave de API, estado compartilhado no Redis
app.use(
  '/api/',
  rateLimit({
    windowMs: 60_000,
    limit: 100,
    keyGenerator: (req) => req.get('X-Api-Key') ?? req.ip,
    standardHeaders: 'draft-7', // RateLimit-* nas respostas
    store: new RedisStore({ sendCommand: (...args) => redis.sendCommand(args) }),
    handler: (_req, res, _next, options) =>
      res.status(429).json({ error: 'limite excedido', retryAfterSeconds: Math.ceil(options.windowMs / 1000) }),
  }),
);`,
          php: `<?php
// app/Providers/AppServiceProvider.php (Laravel)
use Illuminate\\Cache\\RateLimiting\\Limit;
use Illuminate\\Support\\Facades\\RateLimiter;

public function boot(): void
{
    RateLimiter::for('api', function (Request $request) {
        return Limit::perMinute(100)
            ->by($request->header('X-Api-Key') ?? $request->ip())
            ->response(fn (Request $request, array $headers) => response()->json(
                ['error' => 'limite excedido'],
                429,
                $headers, // inclui Retry-After e X-RateLimit-*
            ));
    });
}

// routes/api.php
Route::middleware('throttle:api')->group(function () { /* ... */ });`,
        },
      },
      {
        heading: 'Particionamento (sharding) e consistent hashing',
        explanation: `Quando um banco não cabe mais em uma máquina (em volume ou em escrita), os dados são **particionados** entre vários nós. A escolha da **chave de partição** é a decisão mais importante:

- Deve distribuir bem a carga (evitar **hot spots**, como particionar por data e ter todo o tráfego no shard de hoje).
- Deve manter juntos os dados consultados juntos (pedidos de um cliente no mesmo shard que o cliente).

Estratégias de atribuição:
- **Por intervalo** (A–F, G–M…): boa para consultas por faixa, ruim para distribuição.
- **\`hash(chave) % N\`**: distribui bem, mas mudar N remapeia quase tudo.
- **Consistent hashing**: chaves e nós no mesmo anel; adicionar ou remover um nó move só ~1/N das chaves. Usado por DynamoDB, Cassandra, Riak e por clientes de cache distribuído. **Nós virtuais** equilibram a carga e permitem dar peso a máquinas maiores.

O custo do sharding é real: consultas entre shards, transações distribuídas e rebalanceamento. Por isso, esgote antes índices, cache e réplicas de leitura.`,
        realWorldExample: `O Discord particiona mensagens por \`(canal, janela de tempo)\`: as mensagens de um canal ficam juntas e em ordem, e canais muito ativos não sobrecarregam um único nó para sempre porque cada janela de tempo pode cair em outro lugar do anel.`,
        diagramSvg: hashRingDiagram,
      },
      {
        heading: 'Teorema CAP e PACELC',
        explanation: `O **Teorema CAP** diz que, durante uma **partição de rede** (P) — quando partes do sistema não conseguem se comunicar —, um sistema distribuído precisa escolher entre:

- **Consistência (C)**: toda leitura vê a escrita mais recente, ou recebe erro. Ex.: recusar a transferência se não for possível confirmar o saldo em todas as réplicas.
- **Disponibilidade (A)**: toda requisição recebe resposta, mesmo que com dados possivelmente desatualizados. Ex.: mostrar o carrinho da última réplica disponível.

Como partições acontecem de verdade, a escolha prática é **CP ou AP** para cada tipo de dado: saldo bancário e estoque tendem a CP; carrinho, feed e contadores tendem a AP com **consistência eventual**.

O **PACELC** completa a ideia: mesmo **sem partição** (Else), há uma troca entre **Latência** e **Consistência** — replicar sincronamente para todas as réplicas antes de responder é mais consistente e mais lento.`,
        realWorldExample: `O carrinho da Amazon (paper do Dynamo, 2007) foi desenhado como AP: durante falhas, o cliente sempre consegue adicionar itens, e versões divergentes do carrinho são mescladas depois. Na pior hipótese, um item removido reaparece — preferível a perder uma venda.`,
      },
    ],
    keyTakeaways: [
      'Escale verticalmente até onde der; escale horizontalmente com aplicações stateless atrás de um load balancer.',
      'Load balancers distribuem por peso e tiram instâncias doentes de rotação; CDNs servem conteúdo cacheável perto do usuário.',
      'Token bucket permite rajadas e controla a média; sliding window é exato; responda 429 com Retry-After.',
      'Consistent hashing com nós virtuais move só ~1/N das chaves quando o cluster muda.',
      'CAP: durante uma partição, escolha consistência ou disponibilidade para cada tipo de dado.',
    ],
  },
  exercises: [ex411, ex412, ex413],
};
