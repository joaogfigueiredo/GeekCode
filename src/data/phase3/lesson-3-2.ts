import { defineExercise } from '../../harness/build';
import { fail, ok, spy, type Json, type Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { queueDiagram } from '../diagrams';

const LESSON = 'l3-2';
const PHASE = 'phase-3';

/* ------------------------------------------------------------------ */
/* 3.2.1 — Idempotency Key Handler                                     */
/* ------------------------------------------------------------------ */

const PAGAMENTO: Json = { valor: 15990, cartao: 'tok_visa_4242', pedido: 'ped-77' };
const CRIADO: Json = { status: 201, body: { id: 'pay_1', status: 'aprovado' } };
const CRIADO_2: Json = { status: 201, body: { id: 'pay_2', status: 'aprovado' } };

const handlerOk = spy('handler', [ok(CRIADO), ok(CRIADO_2)]);
const novoHandler: Step = { new: 'IdempotencyHandler', args: [60000], as: 'h' };

const ex321 = defineExercise({
  id: 'ex-3-2-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Middleware de Idempotency Key',
  difficulty: 'Intermediário',
  description: `O app mobile reenvia \`POST /pagamentos\` quando a rede oscila. Sem proteção, um cliente com 4G instável foi **cobrado três vezes** pela mesma compra.

A solução usada por Stripe, Adyen e Mercado Pago é o cabeçalho \`Idempotency-Key\`: o cliente gera uma chave única por intenção de compra e a reenvia em cada tentativa. O servidor executa a operação **uma única vez** e devolve a mesma resposta nas repetições.

Implemente \`IdempotencyHandler(ttlMs)\` com o método \`handle(key, body, handler, now)\`, que devolve \`{ status, body, replayed }\`:

1. **Sem chave** (\`null\` ou \`''\`) → \`{ status: 400, body: { error: 'Idempotency-Key obrigatória' }, replayed: false }\`. O handler não é chamado.
2. **Chave nova** (ou expirada: \`now >= gravadoEm + ttlMs\`) → chama \`handler(body)\`, que devolve \`{ status, body }\`, e responde com \`replayed: false\`.
   - Respostas com \`status < 500\` são **guardadas** junto com a impressão digital do corpo da requisição.
   - Status \`>= 500\` **não** é guardado (o cliente pode tentar de novo).
   - Se o handler **lançar erro**, nada é guardado e a resposta é \`{ status: 500, body: { error: 'erro interno' }, replayed: false }\`.
3. **Chave conhecida com o mesmo corpo** → devolve a resposta guardada com \`replayed: true\`, sem chamar o handler.
4. **Chave conhecida com corpo diferente** → \`{ status: 422, body: { error: 'Idempotency-Key reutilizada com outro corpo' }, replayed: false }\`.

Dois corpos são "o mesmo" se têm o mesmo conteúdo JSON, **independentemente da ordem das chaves** dos objetos (a ordem dos itens de listas importa).

\`stats()\` → \`{ executions, replays, rejections }\` (execuções do handler, repetições servidas e respostas 400/422).`,
  examples: [
    {
      input: "h.handle('k-1', { valor: 15990, ... }, handler, 0)  // 1ª tentativa",
      output: "{ status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: false }",
    },
    {
      input: "h.handle('k-1', { valor: 15990, ... }, handler, 3000)  // retry",
      output: "{ status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true }",
      explanation: 'O handler não roda de novo: o cliente não é cobrado duas vezes.',
    },
  ],
  constraints: ['O handler deve ser executado no máximo uma vez por chave válida dentro do TTL.', 'Respostas de erro do servidor (5xx) nunca são reproduzidas.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class IdempotencyHandler:
    def __init__(self, ttl_ms):
        self._ttl_ms = ttl_ms

    def handle(self, key, body, handler, now):
        raise NotImplementedError

    def stats(self):
        raise NotImplementedError
`,
    javascript: `class IdempotencyHandler {
  constructor(ttlMs) {
    this.ttlMs = ttlMs;
  }

  handle(key, body, handler, now) {}

  stats() {}
}
`,
    php: `<?php

final class IdempotencyHandler
{
    public function __construct(private int $ttlMs) {}

    public function handle(?string $key, mixed $body, callable $handler, int $now): array
    {
        throw new Exception('Não implementado');
    }

    public function stats(): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import copy
import json


class IdempotencyHandler:
    def __init__(self, ttl_ms):
        self._ttl_ms = ttl_ms
        self._entries = {}   # chave -> {"fingerprint", "status", "body", "stored_at"}
        self._stats = {"executions": 0, "replays": 0, "rejections": 0}

    @staticmethod
    def _fingerprint(body):
        return json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False)

    def _reject(self, status, message):
        self._stats["rejections"] += 1
        return {"status": status, "body": {"error": message}, "replayed": False}

    def handle(self, key, body, handler, now):
        if not key:
            return self._reject(400, "Idempotency-Key obrigatória")

        fingerprint = self._fingerprint(body)
        entry = self._entries.get(key)
        if entry is not None and now >= entry["stored_at"] + self._ttl_ms:
            del self._entries[key]
            entry = None

        if entry is not None:
            if entry["fingerprint"] != fingerprint:
                return self._reject(422, "Idempotency-Key reutilizada com outro corpo")
            self._stats["replays"] += 1
            return {"status": entry["status"], "body": copy.deepcopy(entry["body"]), "replayed": True}

        self._stats["executions"] += 1
        try:
            response = handler(body)
        except Exception:
            return {"status": 500, "body": {"error": "erro interno"}, "replayed": False}

        if response["status"] < 500:
            self._entries[key] = {
                "fingerprint": fingerprint,
                "status": response["status"],
                "body": copy.deepcopy(response["body"]),
                "stored_at": now,
            }
        return {"status": response["status"], "body": response["body"], "replayed": False}

    def stats(self):
        return dict(self._stats)
`,
    javascript: `function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

class IdempotencyHandler {
  #ttlMs;
  #entries = new Map(); // chave -> { fingerprint, status, body, storedAt }
  #stats = { executions: 0, replays: 0, rejections: 0 };

  constructor(ttlMs) {
    this.#ttlMs = ttlMs;
  }

  #reject(status, message) {
    this.#stats.rejections++;
    return { status, body: { error: message }, replayed: false };
  }

  handle(key, body, handler, now) {
    if (!key) return this.#reject(400, 'Idempotency-Key obrigatória');

    const fingerprint = canonical(body);
    let entry = this.#entries.get(key);
    if (entry && now >= entry.storedAt + this.#ttlMs) {
      this.#entries.delete(key);
      entry = undefined;
    }

    if (entry) {
      if (entry.fingerprint !== fingerprint) return this.#reject(422, 'Idempotency-Key reutilizada com outro corpo');
      this.#stats.replays++;
      return { status: entry.status, body: structuredClone(entry.body), replayed: true };
    }

    this.#stats.executions++;
    let response;
    try {
      response = handler(body);
    } catch {
      return { status: 500, body: { error: 'erro interno' }, replayed: false };
    }

    if (response.status < 500) {
      this.#entries.set(key, { fingerprint, status: response.status, body: structuredClone(response.body), storedAt: now });
    }
    return { status: response.status, body: response.body, replayed: false };
  }

  stats() {
    return { ...this.#stats };
  }
}
`,
    php: `<?php

final class IdempotencyHandler
{
    /** @var array<string, array{fingerprint: string, status: int, body: mixed, storedAt: int}> */
    private array $entries = [];
    private array $stats = ['executions' => 0, 'replays' => 0, 'rejections' => 0];

    public function __construct(private int $ttlMs) {}

    private static function canonical(mixed $value): mixed
    {
        if (!is_array($value)) {
            return $value;
        }
        if (!array_is_list($value)) {
            ksort($value, SORT_STRING);
        }
        return array_map([self::class, 'canonical'], $value);
    }

    private function reject(int $status, string $message): array
    {
        $this->stats['rejections']++;
        return ['status' => $status, 'body' => ['error' => $message], 'replayed' => false];
    }

    public function handle(?string $key, mixed $body, callable $handler, int $now): array
    {
        if ($key === null || $key === '') {
            return $this->reject(400, 'Idempotency-Key obrigatória');
        }

        $fingerprint = json_encode(self::canonical($body));
        $entry = $this->entries[$key] ?? null;
        if ($entry !== null && $now >= $entry['storedAt'] + $this->ttlMs) {
            unset($this->entries[$key]);
            $entry = null;
        }

        if ($entry !== null) {
            if ($entry['fingerprint'] !== $fingerprint) {
                return $this->reject(422, 'Idempotency-Key reutilizada com outro corpo');
            }
            $this->stats['replays']++;
            return ['status' => $entry['status'], 'body' => $entry['body'], 'replayed' => true];
        }

        $this->stats['executions']++;
        try {
            $response = $handler($body);
        } catch (Throwable) {
            return ['status' => 500, 'body' => ['error' => 'erro interno'], 'replayed' => false];
        }

        if ($response['status'] < 500) {
            $this->entries[$key] = [
                'fingerprint' => $fingerprint,
                'status' => $response['status'],
                'body' => $response['body'],
                'storedAt' => $now,
            ];
        }
        return ['status' => $response['status'], 'body' => $response['body'], 'replayed' => false];
    }

    public function stats(): array
    {
        return $this->stats;
    }
}
`,
  },
  solutionExplanation: `O handler guarda, por chave, a **impressão digital** do corpo da requisição e a resposta produzida. Uma repetição com o mesmo corpo recebe exatamente a mesma resposta (\`replayed: true\`) sem que a operação rode de novo — é isso que impede a cobrança dupla. A impressão digital é o JSON **canônico** (chaves de objetos ordenadas), porque \`{ a: 1, b: 2 }\` e \`{ b: 2, a: 1 }\` são a mesma requisição enviada por bibliotecas diferentes.

Reutilizar a chave com outro corpo é quase sempre bug no cliente, por isso vira \`422\` em vez de executar ou reproduzir algo errado. Já falhas do servidor (exceção ou \`5xx\`) **não são memorizadas**: se o pagamento não foi concluído, a próxima tentativa precisa realmente executar. Respostas \`4xx\` são determinísticas (cartão recusado continua recusado) e podem ser reproduzidas.

O TTL limita a memória: depois dele, a chave é tratada como nova. Em produção, o armazenamento é compartilhado entre instâncias (Redis ou tabela no banco), e uma marca de "em processamento" devolve \`409\` para requisições simultâneas com a mesma chave.`,
  tests: [
    {
      name: 'Primeira requisição executa o handler',
      hidden: false,
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 0], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: false } },
        { spy: 'handler', calls: [[PAGAMENTO]] },
      ],
    },
    {
      name: 'Retry devolve a mesma resposta sem executar de novo',
      hidden: false,
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 0] },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 3000], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true } },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 9000], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true } },
        { spy: 'handler', calls: [[PAGAMENTO]] },
      ],
    },
    {
      name: 'Requisição sem chave é rejeitada',
      hidden: false,
      steps: [
        novoHandler,
        { call: 'h.handle', args: [null, PAGAMENTO, handlerOk, 0], expect: { status: 400, body: { error: 'Idempotency-Key obrigatória' }, replayed: false } },
        { call: 'h.handle', args: ['', PAGAMENTO, handlerOk, 0], expect: { status: 400, body: { error: 'Idempotency-Key obrigatória' }, replayed: false } },
        { spy: 'handler', calls: [] },
      ],
    },
    {
      name: 'Mesma chave com outro corpo',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 0] },
        {
          call: 'h.handle',
          args: ['k-1', { valor: 99990, cartao: 'tok_visa_4242', pedido: 'ped-77' }, handlerOk, 10],
          expect: { status: 422, body: { error: 'Idempotency-Key reutilizada com outro corpo' }, replayed: false },
        },
        { spy: 'handler', calls: [[PAGAMENTO]] },
      ],
    },
    {
      name: 'Ordem das chaves do JSON não importa',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', { valor: 100, cliente: { nome: 'Ana', id: 7 } }, handlerOk, 0] },
        {
          call: 'h.handle',
          args: ['k-1', { cliente: { id: 7, nome: 'Ana' }, valor: 100 }, handlerOk, 1],
          expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true },
        },
      ],
    },
    {
      name: 'Ordem dos itens de lista importa',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', { itens: ['a', 'b'] }, handlerOk, 0] },
        {
          call: 'h.handle',
          args: ['k-1', { itens: ['b', 'a'] }, handlerOk, 1],
          expect: { status: 422, body: { error: 'Idempotency-Key reutilizada com outro corpo' }, replayed: false },
        },
      ],
    },
    {
      name: 'Chaves diferentes executam separadamente',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 0], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: false } },
        { call: 'h.handle', args: ['k-2', PAGAMENTO, handlerOk, 0], expect: { status: 201, body: { id: 'pay_2', status: 'aprovado' }, replayed: false } },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 5], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true } },
      ],
    },
    {
      name: 'Chave expirada é tratada como nova',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 1000] },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 60999], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true } },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 61000], expect: { status: 201, body: { id: 'pay_2', status: 'aprovado' }, replayed: false } },
      ],
    },
    {
      name: 'Exceção no handler não é memorizada',
      steps: [
        novoHandler,
        {
          call: 'h.handle',
          args: ['k-1', PAGAMENTO, spy('instavel', [fail('timeout no adquirente'), ok(CRIADO)]), 0],
          expect: { status: 500, body: { error: 'erro interno' }, replayed: false },
        },
        {
          call: 'h.handle',
          args: ['k-1', PAGAMENTO, spy('instavel', [fail('timeout no adquirente'), ok(CRIADO)]), 100],
          expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: false },
        },
        { spy: 'instavel', calls: [[PAGAMENTO], [PAGAMENTO]] },
      ],
    },
    {
      name: 'Resposta 5xx não é memorizada, 4xx é',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-5', PAGAMENTO, spy('h5', [ok({ status: 503, body: { error: 'indisponível' } }), ok(CRIADO)]), 0], expect: { status: 503, body: { error: 'indisponível' }, replayed: false } },
        { call: 'h.handle', args: ['k-5', PAGAMENTO, spy('h5', [ok({ status: 503, body: { error: 'indisponível' } }), ok(CRIADO)]), 1], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: false } },
        { call: 'h.handle', args: ['k-4', PAGAMENTO, spy('h4', [ok({ status: 402, body: { error: 'cartão recusado' } })]), 2], expect: { status: 402, body: { error: 'cartão recusado' }, replayed: false } },
        { call: 'h.handle', args: ['k-4', PAGAMENTO, spy('h4', [ok({ status: 402, body: { error: 'cartão recusado' } })]), 3], expect: { status: 402, body: { error: 'cartão recusado' }, replayed: true } },
        { spy: 'h4', calls: [[PAGAMENTO]] },
      ],
    },
    {
      name: 'Estatísticas',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 0] },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 1] },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 2] },
        { call: 'h.handle', args: ['k-1', { outro: true }, handlerOk, 3] },
        { call: 'h.handle', args: [null, PAGAMENTO, handlerOk, 4] },
        { call: 'h.handle', args: ['k-2', PAGAMENTO, handlerOk, 5] },
        { call: 'h.stats', expect: { executions: 2, replays: 2, rejections: 2 } },
      ],
    },
    {
      name: 'Corpos aninhados equivalentes',
      steps: [
        novoHandler,
        { call: 'h.handle', args: ['k-9', { pedido: { itens: [{ sku: 'A', qtd: 1 }], entrega: { cep: '01001000', tipo: 'expressa' } } }, handlerOk, 0] },
        {
          call: 'h.handle',
          args: ['k-9', { pedido: { entrega: { tipo: 'expressa', cep: '01001000' }, itens: [{ qtd: 1, sku: 'A' }] } }, handlerOk, 1],
          expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true },
        },
      ],
    },
    {
      name: 'Resposta reproduzida não muda com o tempo',
      steps: [
        { new: 'IdempotencyHandler', args: [500], as: 'h' },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 0] },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 499], expect: { status: 201, body: { id: 'pay_1', status: 'aprovado' }, replayed: true } },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 500], expect: { status: 201, body: { id: 'pay_2', status: 'aprovado' }, replayed: false } },
        { call: 'h.handle', args: ['k-1', PAGAMENTO, handlerOk, 600], expect: { status: 201, body: { id: 'pay_2', status: 'aprovado' }, replayed: true } },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 3.2.2 — Broker com ack/nack e Dead Letter Queue                     */
/* ------------------------------------------------------------------ */

const broker = (maxAttempts = 3): Step => ({ new: 'MessageBroker', args: [maxAttempts], as: 'b' });
const EMAIL_1: Json = { para: 'ana@loja.com', modelo: 'boas-vindas' };
const EMAIL_2: Json = { para: 'rui@loja.com', modelo: 'recibo' };

const ex322 = defineExercise({
  id: 'ex-3-2-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Broker de mensageria com ack/nack e DLQ',
  difficulty: 'Avançado',
  description: `O serviço de e-mails consome uma fila. Uma única mensagem com endereço malformado faz o consumidor falhar, a mensagem volta para a fila, falha de novo… e a fila inteira para atrás dela. É a famosa **poison message**.

Implemente \`MessageBroker(maxAttempts)\`, um broker em memória com confirmação explícita e **Dead Letter Queue** por fila:

- \`publish(queue, payload)\` → id da mensagem (\`'msg-1'\`, \`'msg-2'\`… sequência global).
- \`consume(queue)\` → próxima mensagem **pronta** em ordem FIFO, como \`{ id, payload, attempts }\`, ou \`null\`. \`attempts\` conta as entregas, incluindo esta. A mensagem fica **em processamento** (invisível) até \`ack\` ou \`nack\`.
- \`ack(id)\` → confirma e remove a mensagem.
- \`nack(id, requeue = true)\` → devolve a mensagem para o **final** da fila. Se \`requeue\` for \`false\`, ou se a mensagem já atingiu \`maxAttempts\` entregas, ela vai para a DLQ da fila.
- \`ack\`/\`nack\` de mensagem que não está em processamento → \`UnknownMessageError\`.
- \`deadLetters(queue)\` → \`[{ id, payload, attempts, reason }]\` com \`reason\` = \`'max_attempts'\` ou \`'rejected'\`, na ordem em que chegaram.
- \`redrive(queue)\` → devolve todas as mensagens da DLQ para o final da fila com \`attempts\` zerado e retorna quantas foram.
- \`stats(queue)\` → \`{ ready, inFlight, dead, acked }\`.`,
  examples: [
    {
      input: "b = MessageBroker(3); b.publish('emails', p); m = b.consume('emails'); b.nack(m.id) // ×3",
      output: "b.deadLetters('emails') → [{ id: 'msg-1', payload: p, attempts: 3, reason: 'max_attempts' }]",
    },
  ],
  constraints: ['Filas são independentes: cada uma tem sua DLQ e suas estatísticas.', 'Uma mensagem em processamento não pode ser entregue a outro consumidor.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class UnknownMessageError(LookupError):
    pass


class MessageBroker:
    def __init__(self, max_attempts):
        self._max_attempts = max_attempts

    def publish(self, queue, payload):
        raise NotImplementedError

    def consume(self, queue):
        raise NotImplementedError

    def ack(self, message_id):
        raise NotImplementedError

    def nack(self, message_id, requeue=True):
        raise NotImplementedError

    def dead_letters(self, queue):
        raise NotImplementedError

    def redrive(self, queue):
        raise NotImplementedError

    def stats(self, queue):
        raise NotImplementedError
`,
    javascript: `class UnknownMessageError extends Error {}

class MessageBroker {
  constructor(maxAttempts) {
    this.maxAttempts = maxAttempts;
  }

  publish(queue, payload) {}

  consume(queue) {}

  ack(id) {}

  nack(id, requeue = true) {}

  deadLetters(queue) {}

  redrive(queue) {}

  stats(queue) {}
}
`,
    php: `<?php

class UnknownMessageError extends OutOfBoundsException {}

final class MessageBroker
{
    public function __construct(private int $maxAttempts) {}

    public function publish(string $queue, mixed $payload): string
    {
        throw new Exception('Não implementado');
    }

    public function consume(string $queue): ?array
    {
        throw new Exception('Não implementado');
    }

    public function ack(string $id): void
    {
        throw new Exception('Não implementado');
    }

    public function nack(string $id, bool $requeue = true): void
    {
        throw new Exception('Não implementado');
    }

    public function deadLetters(string $queue): array
    {
        throw new Exception('Não implementado');
    }

    public function redrive(string $queue): int
    {
        throw new Exception('Não implementado');
    }

    public function stats(string $queue): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import copy
from collections import deque


class UnknownMessageError(LookupError):
    pass


class MessageBroker:
    def __init__(self, max_attempts):
        self._max_attempts = max_attempts
        self._next_id = 1
        self._ready = {}       # fila -> deque de mensagens prontas
        self._in_flight = {}   # id -> mensagem em processamento
        self._dead = {}        # fila -> lista de mensagens mortas
        self._acked = {}       # fila -> total confirmado

    def _enqueue(self, message):
        self._ready.setdefault(message["queue"], deque()).append(message)

    def publish(self, queue, payload):
        message_id = f"msg-{self._next_id}"
        self._next_id += 1
        self._enqueue({"id": message_id, "queue": queue, "payload": copy.deepcopy(payload), "attempts": 0})
        return message_id

    def consume(self, queue):
        ready = self._ready.get(queue)
        if not ready:
            return None
        message = ready.popleft()
        message["attempts"] += 1
        self._in_flight[message["id"]] = message
        return {"id": message["id"], "payload": copy.deepcopy(message["payload"]), "attempts": message["attempts"]}

    def _take(self, message_id):
        if message_id not in self._in_flight:
            raise UnknownMessageError(f"{message_id} não está em processamento")
        return self._in_flight.pop(message_id)

    def ack(self, message_id):
        message = self._take(message_id)
        self._acked[message["queue"]] = self._acked.get(message["queue"], 0) + 1

    def nack(self, message_id, requeue=True):
        message = self._take(message_id)
        if not requeue:
            self._bury(message, "rejected")
        elif message["attempts"] >= self._max_attempts:
            self._bury(message, "max_attempts")
        else:
            self._enqueue(message)

    def _bury(self, message, reason):
        self._dead.setdefault(message["queue"], []).append({**message, "reason": reason})

    def dead_letters(self, queue):
        return [
            {"id": m["id"], "payload": copy.deepcopy(m["payload"]), "attempts": m["attempts"], "reason": m["reason"]}
            for m in self._dead.get(queue, [])
        ]

    def redrive(self, queue):
        dead = self._dead.pop(queue, [])
        for message in dead:
            self._enqueue({"id": message["id"], "queue": queue, "payload": message["payload"], "attempts": 0})
        return len(dead)

    def stats(self, queue):
        return {
            "ready": len(self._ready.get(queue, ())),
            "inFlight": sum(1 for m in self._in_flight.values() if m["queue"] == queue),
            "dead": len(self._dead.get(queue, [])),
            "acked": self._acked.get(queue, 0),
        }
`,
    javascript: `class UnknownMessageError extends Error {}

class MessageBroker {
  #maxAttempts;
  #nextId = 1;
  #ready = new Map(); // fila -> mensagens prontas (FIFO)
  #inFlight = new Map(); // id -> mensagem em processamento
  #dead = new Map(); // fila -> mensagens mortas
  #acked = new Map(); // fila -> total confirmado

  constructor(maxAttempts) {
    this.#maxAttempts = maxAttempts;
  }

  #enqueue(message) {
    if (!this.#ready.has(message.queue)) this.#ready.set(message.queue, []);
    this.#ready.get(message.queue).push(message);
  }

  publish(queue, payload) {
    const id = 'msg-' + this.#nextId++;
    this.#enqueue({ id, queue, payload: structuredClone(payload), attempts: 0 });
    return id;
  }

  consume(queue) {
    const ready = this.#ready.get(queue);
    if (!ready || ready.length === 0) return null;
    const message = ready.shift();
    message.attempts++;
    this.#inFlight.set(message.id, message);
    return { id: message.id, payload: structuredClone(message.payload), attempts: message.attempts };
  }

  #take(id) {
    const message = this.#inFlight.get(id);
    if (!message) throw new UnknownMessageError(id + ' não está em processamento');
    this.#inFlight.delete(id);
    return message;
  }

  ack(id) {
    const message = this.#take(id);
    this.#acked.set(message.queue, (this.#acked.get(message.queue) ?? 0) + 1);
  }

  nack(id, requeue = true) {
    const message = this.#take(id);
    if (!requeue) this.#bury(message, 'rejected');
    else if (message.attempts >= this.#maxAttempts) this.#bury(message, 'max_attempts');
    else this.#enqueue(message);
  }

  #bury(message, reason) {
    if (!this.#dead.has(message.queue)) this.#dead.set(message.queue, []);
    this.#dead.get(message.queue).push({ ...message, reason });
  }

  deadLetters(queue) {
    return (this.#dead.get(queue) ?? []).map(({ id, payload, attempts, reason }) => ({
      id,
      payload: structuredClone(payload),
      attempts,
      reason,
    }));
  }

  redrive(queue) {
    const dead = this.#dead.get(queue) ?? [];
    this.#dead.delete(queue);
    for (const { id, payload } of dead) this.#enqueue({ id, queue, payload, attempts: 0 });
    return dead.length;
  }

  stats(queue) {
    let inFlight = 0;
    for (const message of this.#inFlight.values()) if (message.queue === queue) inFlight++;
    return {
      ready: (this.#ready.get(queue) ?? []).length,
      inFlight,
      dead: (this.#dead.get(queue) ?? []).length,
      acked: this.#acked.get(queue) ?? 0,
    };
  }
}
`,
    php: `<?php

class UnknownMessageError extends OutOfBoundsException {}

final class MessageBroker
{
    private int $nextId = 1;
    /** @var array<string, SplQueue> */
    private array $ready = [];
    /** @var array<string, array> */
    private array $inFlight = [];
    /** @var array<string, array[]> */
    private array $dead = [];
    /** @var array<string, int> */
    private array $acked = [];

    public function __construct(private int $maxAttempts) {}

    private function enqueue(array $message): void
    {
        $this->ready[$message['queue']] ??= new SplQueue();
        $this->ready[$message['queue']]->enqueue($message);
    }

    public function publish(string $queue, mixed $payload): string
    {
        $id = 'msg-' . $this->nextId++;
        $this->enqueue(['id' => $id, 'queue' => $queue, 'payload' => $payload, 'attempts' => 0]);
        return $id;
    }

    public function consume(string $queue): ?array
    {
        $ready = $this->ready[$queue] ?? null;
        if ($ready === null || $ready->isEmpty()) {
            return null;
        }
        $message = $ready->dequeue();
        $message['attempts']++;
        $this->inFlight[$message['id']] = $message;
        return ['id' => $message['id'], 'payload' => $message['payload'], 'attempts' => $message['attempts']];
    }

    private function take(string $id): array
    {
        if (!array_key_exists($id, $this->inFlight)) {
            throw new UnknownMessageError("{$id} não está em processamento");
        }
        $message = $this->inFlight[$id];
        unset($this->inFlight[$id]);
        return $message;
    }

    public function ack(string $id): void
    {
        $message = $this->take($id);
        $this->acked[$message['queue']] = ($this->acked[$message['queue']] ?? 0) + 1;
    }

    public function nack(string $id, bool $requeue = true): void
    {
        $message = $this->take($id);
        if (!$requeue) {
            $this->bury($message, 'rejected');
        } elseif ($message['attempts'] >= $this->maxAttempts) {
            $this->bury($message, 'max_attempts');
        } else {
            $this->enqueue($message);
        }
    }

    private function bury(array $message, string $reason): void
    {
        $this->dead[$message['queue']][] = [
            'id' => $message['id'],
            'payload' => $message['payload'],
            'attempts' => $message['attempts'],
            'reason' => $reason,
        ];
    }

    public function deadLetters(string $queue): array
    {
        return $this->dead[$queue] ?? [];
    }

    public function redrive(string $queue): int
    {
        $dead = $this->dead[$queue] ?? [];
        unset($this->dead[$queue]);
        foreach ($dead as $message) {
            $this->enqueue(['id' => $message['id'], 'queue' => $queue, 'payload' => $message['payload'], 'attempts' => 0]);
        }
        return count($dead);
    }

    public function stats(string $queue): array
    {
        $inFlight = 0;
        foreach ($this->inFlight as $message) {
            if ($message['queue'] === $queue) {
                $inFlight++;
            }
        }
        return [
            'ready' => isset($this->ready[$queue]) ? count($this->ready[$queue]) : 0,
            'inFlight' => $inFlight,
            'dead' => count($this->dead[$queue] ?? []),
            'acked' => $this->acked[$queue] ?? 0,
        ];
    }
}
`,
  },
  solutionExplanation: `Cada mensagem vive em exatamente um de três lugares: **pronta** na fila, **em processamento** (entregue e aguardando confirmação) ou **morta** na DLQ. \`consume\` move de pronta para em processamento e incrementa \`attempts\`; \`ack\` encerra o ciclo; \`nack\` decide entre voltar para o final da fila ou ir para a DLQ.

Voltar para o **final** (e não para o início) é o que evita que uma poison message bloqueie as outras: enquanto ela é retentada, as mensagens saudáveis continuam fluindo. O limite \`maxAttempts\` garante que ela não fique girando para sempre, e \`nack(id, false)\` permite que o consumidor declare de imediato um erro que nunca vai se resolver sozinho (payload inválido).

A DLQ guarda o motivo e o número de tentativas para investigação. Depois de corrigir o bug, \`redrive\` devolve as mensagens para a fila com o contador zerado. Esse é o modelo de entrega **at-least-once** usado por RabbitMQ, SQS e Kafka: como uma mensagem pode ser entregue mais de uma vez, os consumidores precisam ser idempotentes.`,
  tests: [
    {
      name: 'Entrega em ordem FIFO',
      hidden: false,
      steps: [
        broker(),
        { call: 'b.publish', args: ['emails', EMAIL_1], expect: 'msg-1' },
        { call: 'b.publish', args: ['emails', EMAIL_2], expect: 'msg-2' },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-1', payload: EMAIL_1, attempts: 1 } },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-2', payload: EMAIL_2, attempts: 1 } },
        { call: 'b.consume', args: ['emails'], expect: null },
      ],
    },
    {
      name: 'ack remove a mensagem',
      hidden: false,
      steps: [
        broker(),
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.publish', args: ['emails', EMAIL_2] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.ack', args: ['msg-1'] },
        { call: 'b.stats', args: ['emails'], expect: { ready: 1, inFlight: 0, dead: 0, acked: 1 } },
      ],
    },
    {
      name: 'nack reentrega com tentativa incrementada',
      hidden: false,
      steps: [
        broker(),
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-1', payload: EMAIL_1, attempts: 2 } },
      ],
    },
    {
      name: 'Mensagem rejeitada vai para o final da fila',
      steps: [
        broker(),
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.publish', args: ['emails', EMAIL_2] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-2', payload: EMAIL_2, attempts: 1 } },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-1', payload: EMAIL_1, attempts: 2 } },
      ],
    },
    {
      name: 'Esgotar tentativas leva à DLQ',
      steps: [
        broker(3),
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'], expect: null },
        { call: 'b.deadLetters', args: ['emails'], expect: [{ id: 'msg-1', payload: EMAIL_1, attempts: 3, reason: 'max_attempts' }] },
      ],
    },
    {
      name: 'nack sem requeue vai direto para a DLQ',
      steps: [
        broker(5),
        { call: 'b.publish', args: ['emails', { para: 'sem-arroba' }] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1', false] },
        { call: 'b.deadLetters', args: ['emails'], expect: [{ id: 'msg-1', payload: { para: 'sem-arroba' }, attempts: 1, reason: 'rejected' }] },
        { call: 'b.stats', args: ['emails'], expect: { ready: 0, inFlight: 0, dead: 1, acked: 0 } },
      ],
    },
    {
      name: 'Mensagem em processamento fica invisível',
      steps: [
        broker(),
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.consume', args: ['emails'], expect: null },
        { call: 'b.stats', args: ['emails'], expect: { ready: 0, inFlight: 1, dead: 0, acked: 0 } },
      ],
    },
    {
      name: 'Confirmação de mensagem desconhecida',
      steps: [
        broker(),
        { call: 'b.ack', args: ['msg-99'], throws: 'UnknownMessageError' },
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.ack', args: ['msg-1'], throws: 'UnknownMessageError' },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.ack', args: ['msg-1'] },
        { call: 'b.ack', args: ['msg-1'], throws: 'UnknownMessageError' },
        { call: 'b.nack', args: ['msg-1'], throws: 'UnknownMessageError' },
      ],
    },
    {
      name: 'Filas e DLQs são independentes',
      steps: [
        broker(1),
        { call: 'b.publish', args: ['emails', EMAIL_1], expect: 'msg-1' },
        { call: 'b.publish', args: ['pagamentos', { pedido: 'p1' }], expect: 'msg-2' },
        { call: 'b.consume', args: ['pagamentos'], expect: { id: 'msg-2', payload: { pedido: 'p1' }, attempts: 1 } },
        { call: 'b.nack', args: ['msg-2'] },
        { call: 'b.deadLetters', args: ['emails'], expect: [] },
        { call: 'b.deadLetters', args: ['pagamentos'], expect: [{ id: 'msg-2', payload: { pedido: 'p1' }, attempts: 1, reason: 'max_attempts' }] },
        { call: 'b.stats', args: ['emails'], expect: { ready: 1, inFlight: 0, dead: 0, acked: 0 } },
      ],
    },
    {
      name: 'Redrive devolve as mensagens com contador zerado',
      steps: [
        broker(1),
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.publish', args: ['emails', EMAIL_2] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-2', false] },
        { call: 'b.redrive', args: ['emails'], expect: 2 },
        { call: 'b.deadLetters', args: ['emails'], expect: [] },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-1', payload: EMAIL_1, attempts: 1 } },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-2', payload: EMAIL_2, attempts: 1 } },
        { call: 'b.redrive', args: ['emails'], expect: 0 },
      ],
    },
    {
      name: 'Poison message não bloqueia as outras',
      steps: [
        broker(2),
        { call: 'b.publish', args: ['emails', { para: 'quebrado' }] },
        { call: 'b.publish', args: ['emails', EMAIL_1] },
        { call: 'b.publish', args: ['emails', EMAIL_2] },
        { call: 'b.consume', args: ['emails'] },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-2', payload: EMAIL_1, attempts: 1 } },
        { call: 'b.ack', args: ['msg-2'] },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-3', payload: EMAIL_2, attempts: 1 } },
        { call: 'b.ack', args: ['msg-3'] },
        { call: 'b.consume', args: ['emails'], expect: { id: 'msg-1', payload: { para: 'quebrado' }, attempts: 2 } },
        { call: 'b.nack', args: ['msg-1'] },
        { call: 'b.stats', args: ['emails'], expect: { ready: 0, inFlight: 0, dead: 1, acked: 2 } },
      ],
    },
    {
      name: 'Fila desconhecida ou vazia',
      steps: [
        broker(),
        { call: 'b.consume', args: ['nada'], expect: null },
        { call: 'b.deadLetters', args: ['nada'], expect: [] },
        { call: 'b.stats', args: ['nada'], expect: { ready: 0, inFlight: 0, dead: 0, acked: 0 } },
      ],
    },
    {
      name: 'Estatísticas durante o processamento',
      steps: [
        broker(2),
        { call: 'b.publish', args: ['q', { n: '$i' }], repeat: 5 },
        { call: 'b.consume', args: ['q'] },
        { call: 'b.consume', args: ['q'] },
        { call: 'b.ack', args: ['msg-1'] },
        { call: 'b.nack', args: ['msg-2', false] },
        { call: 'b.consume', args: ['q'] },
        { call: 'b.stats', args: ['q'], expect: { ready: 2, inFlight: 1, dead: 1, acked: 1 } },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 3.2.3 — Paginação por cursor                                        */
/* ------------------------------------------------------------------ */

interface Post {
  id: string;
  createdAt: number;
  autor: string;
}

const BASE_TS = 1700000000000;
const post = (n: number, createdAt = BASE_TS + n * 1000): Post => ({
  id: 'p' + String(n).padStart(2, '0'),
  createdAt,
  autor: 'user' + (n % 4),
});
const POSTS: Post[] = Array.from({ length: 25 }, (_, i) => post(i + 1));
const newestFirst = (list: Post[]) =>
  [...list].sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
const FEED = newestFirst(POSTS);
const cursorOf = (p: Post) => btoa(p.createdAt + ':' + p.id);
const asJson = (list: Post[]) => list as unknown as Json;

const page = (items: Post[], hasMore: boolean): Json => ({
  items: asJson(items),
  nextCursor: hasMore ? cursorOf(items[items.length - 1]) : null,
  hasMore,
});

// posts com o mesmo createdAt para testar o desempate por id
const TIED: Post[] = [post(1, BASE_TS), post(3, BASE_TS), post(2, BASE_TS), post(4, BASE_TS + 5)];
const TIED_FEED = newestFirst(TIED);

const shuffled = [...POSTS.slice(0, 6)].reverse().concat(POSTS.slice(6, 12));

const ex323 = defineExercise({
  id: 'ex-3-2-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Paginação baseada em cursor',
  difficulty: 'Intermediário',
  description: `O feed da rede social usa \`LIMIT 10 OFFSET 20\`. Quando alguém publica enquanto você rola a tela, todo o feed "desliza" uma posição e você vê **o mesmo post duas vezes**; quando um post é apagado, você **pula** um. Além disso, \`OFFSET 100000\` obriga o banco a ler e descartar 100 mil linhas.

Implemente \`paginate(items, limit, cursor)\` com **paginação por cursor** (keyset pagination):

- \`items\`: lista de objetos com pelo menos \`id\` (texto) e \`createdAt\` (inteiro, ms). Pode chegar desordenada.
- Ordem do feed: \`createdAt\` **decrescente**; empate → \`id\` decrescente (comparação de texto).
- \`limit\`: inteiro de 1 a 100; senão \`InvalidLimitError\`.
- \`cursor\`: \`null\` para a primeira página, ou o \`nextCursor\` recebido antes.
- Devolve \`{ items, nextCursor, hasMore }\`:
  - \`items\`: até \`limit\` itens que vêm **depois** do cursor na ordem do feed.
  - \`hasMore\`: se existem mais itens depois desta página.
  - \`nextCursor\`: \`null\` se \`hasMore\` for falso; senão, **Base64** (padrão, com \`=\`) do texto \`"createdAt:id"\` do último item da página.
- Um item vem depois do cursor \`(c, i)\` se \`createdAt < c\`, ou \`createdAt == c\` e \`id < i\`.
- Cursor que não é Base64 válido ou não tem o formato \`<dígitos>:<id não vazio>\` → \`InvalidCursorError\`.

Como o cursor guarda **valores** (e não uma posição), novos posts no topo ou posts apagados não causam duplicatas nem saltos.`,
  examples: [
    {
      input: 'paginate(posts, 10, null)  // 25 posts, p25 é o mais novo',
      output: "{ items: [p25 … p16], nextCursor: base64('1700000016000:p16'), hasMore: true }",
    },
    {
      input: 'paginate(posts, 10, nextCursor)',
      output: '{ items: [p15 … p06], nextCursor: …, hasMore: true }',
    },
  ],
  constraints: ['Nenhum item pode aparecer em duas páginas, mesmo que novos itens sejam inseridos entre as chamadas.', 'Não modifique a lista recebida.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidCursorError(ValueError):
    pass


class InvalidLimitError(ValueError):
    pass


def paginate(items, limit, cursor=None):
    raise NotImplementedError
`,
    javascript: `class InvalidCursorError extends Error {}
class InvalidLimitError extends Error {}

function paginate(items, limit, cursor = null) {}
`,
    php: `<?php

class InvalidCursorError extends InvalidArgumentException {}
class InvalidLimitError extends InvalidArgumentException {}

function paginate(array $items, int|float $limit, ?string $cursor = null): array
{
    throw new Exception('Não implementado');
}
`,
  },
  officialSolutions: {
    python: `import base64
import binascii
import re


class InvalidCursorError(ValueError):
    pass


class InvalidLimitError(ValueError):
    pass


_CURSOR = re.compile(r"([0-9]+):(.+)", re.DOTALL)


def _encode(item):
    return base64.b64encode(f"{item['createdAt']}:{item['id']}".encode("utf-8")).decode("ascii")


def _decode(cursor):
    try:
        raw = base64.b64decode(cursor, validate=True).decode("utf-8")
    except (binascii.Error, ValueError, UnicodeDecodeError):
        raise InvalidCursorError("cursor inválido") from None
    match = _CURSOR.fullmatch(raw)
    if not match:
        raise InvalidCursorError("cursor inválido")
    return int(match.group(1)), match.group(2)


def _sort_key(item):
    return (item["createdAt"], item["id"])


def paginate(items, limit, cursor=None):
    if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 100:
        raise InvalidLimitError("limit deve ser um inteiro entre 1 e 100")
    ordered = sorted(items, key=_sort_key, reverse=True)
    if cursor is not None:
        after = _decode(cursor)
        ordered = [item for item in ordered if _sort_key(item) < after]
    page = ordered[:limit]
    has_more = len(ordered) > limit
    return {
        "items": [dict(item) for item in page],
        "nextCursor": _encode(page[-1]) if has_more else None,
        "hasMore": has_more,
    }
`,
    javascript: `class InvalidCursorError extends Error {}
class InvalidLimitError extends Error {}

const CURSOR = /^([0-9]+):(.+)$/s;

function compareFeed(a, b) {
  if (a.createdAt !== b.createdAt) return b.createdAt - a.createdAt;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

function encodeCursor(item) {
  return btoa(item.createdAt + ':' + item.id);
}

function decodeCursor(cursor) {
  let raw;
  try {
    raw = atob(cursor);
  } catch {
    throw new InvalidCursorError('cursor inválido');
  }
  const match = CURSOR.exec(raw);
  if (!match) throw new InvalidCursorError('cursor inválido');
  return { createdAt: Number(match[1]), id: match[2] };
}

function paginate(items, limit, cursor = null) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new InvalidLimitError('limit deve ser um inteiro entre 1 e 100');
  }
  let ordered = [...items].sort(compareFeed);
  if (cursor !== null && cursor !== undefined) {
    const after = decodeCursor(cursor);
    ordered = ordered.filter((item) => compareFeed(after, item) < 0);
  }
  const page = ordered.slice(0, limit).map((item) => ({ ...item }));
  const hasMore = ordered.length > limit;
  return { items: page, nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null, hasMore };
}
`,
    php: `<?php

class InvalidCursorError extends InvalidArgumentException {}
class InvalidLimitError extends InvalidArgumentException {}

function compareFeed(array $a, array $b): int
{
    if ($a['createdAt'] !== $b['createdAt']) {
        return $b['createdAt'] <=> $a['createdAt'];
    }
    return strcmp($b['id'], $a['id']);
}

function decodeCursor(string $cursor): array
{
    $raw = base64_decode($cursor, true);
    if ($raw === false || !preg_match('/^([0-9]+):(.+)$/s', $raw, $match)) {
        throw new InvalidCursorError('cursor inválido');
    }
    return ['createdAt' => (int) $match[1], 'id' => $match[2]];
}

function paginate(array $items, int|float $limit, ?string $cursor = null): array
{
    if (!is_int($limit) || $limit < 1 || $limit > 100) {
        throw new InvalidLimitError('limit deve ser um inteiro entre 1 e 100');
    }
    usort($items, 'compareFeed');
    if ($cursor !== null) {
        $after = decodeCursor($cursor);
        $items = array_values(array_filter($items, fn ($item) => compareFeed($after, $item) < 0));
    }
    $page = array_slice($items, 0, $limit);
    $hasMore = count($items) > $limit;
    $last = end($page);
    return [
        'items' => $page,
        'nextCursor' => $hasMore ? base64_encode($last['createdAt'] . ':' . $last['id']) : null,
        'hasMore' => $hasMore,
    ];
}
`,
  },
  solutionExplanation: `O cursor guarda a **posição por valor**: "o último item que você viu tinha \`createdAt = X\` e \`id = Y\`". A próxima página são os itens estritamente menores que \`(X, Y)\` na ordem do feed. Como a condição depende só de valores, posts novos (com \`createdAt\` maior) nunca entram nas páginas seguintes, e posts apagados simplesmente não aparecem — sem duplicatas nem saltos.

O \`id\` como critério de desempate é essencial: sem ele, dois posts com o mesmo \`createdAt\` poderiam ficar em lados diferentes do cursor de forma imprevisível. A ordenação total \`(createdAt, id)\` torna a paginação **determinística**.

No banco, isso vira \`WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT ?\` com um índice em \`(created_at, id)\`: o custo de qualquer página é o mesmo, enquanto \`OFFSET\` fica mais lento a cada página. O cursor é codificado em Base64 para ser **opaco**: o cliente não deve montar nem interpretar o cursor, o que permite mudar o formato depois.`,
  tests: [
    {
      name: 'Primeira página',
      hidden: false,
      steps: [{ call: 'paginate', args: [asJson(POSTS), 10, null], expect: page(FEED.slice(0, 10), true) }],
    },
    {
      name: 'Segunda página segue o cursor',
      hidden: false,
      steps: [{ call: 'paginate', args: [asJson(POSTS), 10, cursorOf(FEED[9])], expect: page(FEED.slice(10, 20), true) }],
    },
    {
      name: 'Última página',
      hidden: false,
      steps: [{ call: 'paginate', args: [asJson(POSTS), 10, cursorOf(FEED[19])], expect: page(FEED.slice(20), false) }],
    },
    {
      name: 'Entrada desordenada',
      steps: [{ call: 'paginate', args: [asJson(shuffled), 5, null], expect: page(newestFirst(shuffled).slice(0, 5), true) }],
    },
    {
      name: 'Empate de createdAt desempata pelo id',
      steps: [
        { call: 'paginate', args: [asJson(TIED), 2, null], expect: page(TIED_FEED.slice(0, 2), true) },
        { call: 'paginate', args: [asJson(TIED), 2, cursorOf(TIED_FEED[1])], expect: page(TIED_FEED.slice(2), false) },
      ],
    },
    {
      name: 'Novos posts não causam duplicatas',
      steps: [
        {
          call: 'paginate',
          args: [asJson([post(26), post(27), post(28), ...POSTS]), 10, cursorOf(FEED[9])],
          expect: page(FEED.slice(10, 20), true),
        },
      ],
    },
    {
      name: 'Posts apagados não causam saltos',
      steps: [
        {
          call: 'paginate',
          args: [asJson(POSTS.filter((p) => p.id !== 'p15' && p.id !== 'p16')), 10, cursorOf(FEED[9])],
          expect: page(FEED.filter((p) => p.id !== 'p15' && p.createdAt < FEED[9].createdAt).slice(0, 10), true),
        },
      ],
    },
    {
      name: 'Limit inválido',
      steps: [
        { call: 'paginate', args: [asJson(POSTS), 0, null], throws: 'InvalidLimitError' },
        { call: 'paginate', args: [asJson(POSTS), 101, null], throws: 'InvalidLimitError' },
        { call: 'paginate', args: [asJson(POSTS), 2.5, null], throws: 'InvalidLimitError' },
        { call: 'paginate', args: [asJson(POSTS), 100, null], expect: page(FEED, false) },
      ],
    },
    {
      name: 'Cursor inválido',
      steps: [
        { call: 'paginate', args: [asJson(POSTS), 10, 'nao-e-base64!!'], throws: 'InvalidCursorError' },
        { call: 'paginate', args: [asJson(POSTS), 10, btoa('lixo')], throws: 'InvalidCursorError' },
        { call: 'paginate', args: [asJson(POSTS), 10, btoa('abc:p01')], throws: 'InvalidCursorError' },
        { call: 'paginate', args: [asJson(POSTS), 10, btoa('1700000000000:')], throws: 'InvalidCursorError' },
      ],
    },
    {
      name: 'Lista vazia',
      steps: [{ call: 'paginate', args: [[], 10, null], expect: { items: [], nextCursor: null, hasMore: false } }],
    },
    {
      name: 'Página exata não tem próxima',
      steps: [
        { call: 'paginate', args: [asJson(POSTS.slice(0, 10)), 10, null], expect: page(newestFirst(POSTS.slice(0, 10)), false) },
        { call: 'paginate', args: [asJson(POSTS.slice(0, 11)), 10, null], expect: page(newestFirst(POSTS.slice(0, 11)).slice(0, 10), true) },
      ],
    },
    {
      name: 'Cursor de item que não existe mais',
      steps: [
        {
          call: 'paginate',
          args: [asJson(POSTS), 3, btoa(BASE_TS + 12500 + ':zzz')],
          expect: page(FEED.filter((p) => p.createdAt <= BASE_TS + 12000).slice(0, 3), true),
        },
      ],
    },
    {
      name: 'Percorre o feed inteiro sem repetir',
      steps: [
        { call: 'paginate', args: [asJson(POSTS), 7, null], expect: page(FEED.slice(0, 7), true) },
        { call: 'paginate', args: [asJson(POSTS), 7, cursorOf(FEED[6])], expect: page(FEED.slice(7, 14), true) },
        { call: 'paginate', args: [asJson(POSTS), 7, cursorOf(FEED[13])], expect: page(FEED.slice(14, 21), true) },
        { call: 'paginate', args: [asJson(POSTS), 7, cursorOf(FEED[20])], expect: page(FEED.slice(21), false) },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson32: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'APIs e Mensageria',
  summary: 'REST bem desenhado, gRPC, WebSockets e comunicação assíncrona com filas (RabbitMQ, Kafka).',
  content: {
    introduction: `Sistemas modernos são conversas entre programas: o app mobile chama a API, a API chama o serviço de pagamento, o serviço de pagamento avisa o de notas fiscais. Cada conversa pode ser **síncrona** (quem pede espera a resposta) ou **assíncrona** (quem pede deixa uma mensagem e segue em frente).

Nesta aula você vai aprender a desenhar **APIs REST** previsíveis, entender quando **gRPC** e **WebSockets** são melhores escolhas, e dominar os conceitos de **mensageria** — filas, confirmação, retentativas e dead letter queues. No caminho, três técnicas que aparecem em toda API séria: **idempotência**, **paginação por cursor** e **consumidores tolerantes a reentrega**.`,
    sections: [
      {
        heading: 'REST bem desenhado',
        explanation: `REST organiza a API em torno de **recursos** (substantivos) manipulados por **métodos HTTP** (verbos):

- \`GET /pedidos/42\` lê; \`GET /pedidos?status=pago\` lista com filtro.
- \`POST /pedidos\` cria; responde \`201 Created\` com o cabeçalho \`Location\`.
- \`PUT /pedidos/42\` substitui; \`PATCH /pedidos/42\` altera parcialmente.
- \`DELETE /pedidos/42\` remove; responde \`204 No Content\`.
- Ações que não são CRUD viram sub-recursos: \`POST /pedidos/42/cancelamento\`.

**Códigos de status** são parte do contrato: \`400\` (requisição malformada), \`401\` (não autenticado), \`403\` (sem permissão), \`404\`, \`409\` (conflito de estado), \`422\` (regra de negócio violada), \`429\` (rate limit), \`5xx\` (falha do servidor — o cliente pode tentar de novo).

**Idempotência** é a propriedade de que repetir a requisição tem o mesmo efeito que fazê-la uma vez. \`GET\`, \`PUT\` e \`DELETE\` são idempotentes por definição; \`POST\` não é, e por isso pagamentos usam o cabeçalho \`Idempotency-Key\`.`,
        realWorldExample: `A API pública do Stripe é referência de design: recursos claros (\`/v1/customers\`, \`/v1/payment_intents\`), erros com \`type\`, \`code\` e \`message\` legíveis, versionamento por data no cabeçalho, paginação por cursor (\`starting_after\`) e \`Idempotency-Key\` em todo \`POST\`.`,
        codeExample: {
          python: `from fastapi import FastAPI, Header, HTTPException, Response

app = FastAPI()


@app.post("/pagamentos", status_code=201)
def criar_pagamento(
    corpo: dict,
    response: Response,
    idempotency_key: str | None = Header(default=None),
):
    if not idempotency_key:
        raise HTTPException(status_code=400, detail="Idempotency-Key obrigatória")
    resultado = idempotencia.handle(idempotency_key, corpo, servico.cobrar, agora_ms())
    if resultado["replayed"]:
        response.headers["Idempotent-Replayed"] = "true"
    response.status_code = resultado["status"]
    return resultado["body"]`,
          javascript: `import express from 'express';

const app = express();
app.use(express.json());

app.post('/pagamentos', (req, res) => {
  const key = req.get('Idempotency-Key');
  const resultado = idempotencia.handle(key, req.body, (body) => servico.cobrar(body), Date.now());
  if (resultado.replayed) res.set('Idempotent-Replayed', 'true');
  res.status(resultado.status).json(resultado.body);
});

app.get('/pedidos/:id', async (req, res) => {
  const pedido = await pedidos.porId(req.params.id);
  if (!pedido) return res.status(404).json({ error: 'pedido não encontrado' });
  res.json(pedido);
});`,
          php: `<?php
// routes/api.php (Laravel)
Route::post('/pagamentos', function (Request $request) {
    $resultado = app(IdempotencyHandler::class)->handle(
        $request->header('Idempotency-Key'),
        $request->json()->all(),
        fn (array $corpo) => app(ServicoDePagamento::class)->cobrar($corpo),
        (int) (microtime(true) * 1000),
    );

    return response()
        ->json($resultado['body'], $resultado['status'])
        ->withHeaders($resultado['replayed'] ? ['Idempotent-Replayed' => 'true'] : []);
});

Route::get('/pedidos/{id}', fn (string $id) => Pedido::findOrFail($id)); // 404 automático`,
        },
      },
      {
        heading: 'gRPC e WebSockets: quando REST não é a melhor escolha',
        explanation: `**gRPC** usa HTTP/2 e **Protocol Buffers**: o contrato é um arquivo \`.proto\` que gera clientes e servidores tipados em várias linguagens. As mensagens são binárias e compactas, e há suporte nativo a **streaming**. É excelente para comunicação **entre serviços internos** com alto volume. Para navegadores e APIs públicas, REST/JSON continua mais simples.

**WebSockets** abrem uma conexão **bidirecional e persistente**: o servidor pode enviar dados a qualquer momento, sem o cliente perguntar. Use para chat, colaboração em tempo real, placares e painéis de monitoramento. Para notificações só do servidor para o cliente, **Server-Sent Events (SSE)** são mais simples e funcionam sobre HTTP comum.

Regra prática:
- API pública ou consumida pelo navegador → **REST**.
- Serviço a serviço, latência e contrato forte importam → **gRPC**.
- Atualizações em tempo real nos dois sentidos → **WebSocket**; só servidor → cliente → **SSE**.`,
        realWorldExample: `Uma plataforma de delivery usa REST para o app do cliente, gRPC entre os serviços de pedido, roteirização e preço (milhares de chamadas por segundo com contratos versionados), e WebSocket para mostrar o entregador se movendo no mapa.`,
      },
      {
        heading: 'Mensageria assíncrona: filas, ack e DLQ',
        explanation: `Com uma **fila**, o produtor publica uma mensagem e segue em frente; um ou mais consumidores processam no seu ritmo. Isso **desacopla** os serviços no tempo: se o serviço de e-mail cair por 10 minutos, os pedidos continuam sendo aceitos e os e-mails saem quando ele voltar.

O ciclo de vida de uma mensagem:
1. O consumidor recebe a mensagem; ela fica **invisível** para os outros consumidores.
2. Se processar com sucesso, envia **ack** e a mensagem é removida.
3. Se falhar, envia **nack** (ou deixa o tempo de visibilidade expirar) e a mensagem volta para a fila.
4. Depois de N tentativas, ela vai para a **Dead Letter Queue** (DLQ), onde alguém investiga.

Isso garante entrega **at-least-once**: nenhuma mensagem se perde, mas uma mesma mensagem pode ser processada mais de uma vez (o consumidor processou e caiu antes do ack). Por isso **todo consumidor deve ser idempotente**.

**RabbitMQ** é um broker de filas clássico, com roteamento flexível. **Kafka** é um log distribuído: as mensagens ficam guardadas, cada grupo de consumidores mantém seu próprio offset, e é possível reprocessar o histórico — ideal para streams de eventos de alto volume.`,
        realWorldExample: `Em um e-commerce, a fila de "pedido criado" alimenta estoque, nota fiscal, e-mail e antifraude. Quando o serviço de nota fiscal ficou fora do ar por 2 horas, 30 mil mensagens se acumularam e foram processadas em 15 minutos após a volta, sem nenhum pedido perdido.`,
        diagramSvg: queueDiagram,
        codeExample: {
          python: `import json

import pika

conexao = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
canal = conexao.channel()
canal.queue_declare(queue="emails.dlq", durable=True)
canal.queue_declare(
    queue="emails",
    durable=True,
    arguments={"x-dead-letter-exchange": "", "x-dead-letter-routing-key": "emails.dlq"},
)


def ao_receber(ch, method, properties, corpo):
    mensagem = json.loads(corpo)
    try:
        enviar_email(mensagem)                                  # deve ser idempotente
        ch.basic_ack(delivery_tag=method.delivery_tag)
    except EnderecoInvalido:
        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)  # direto para a DLQ
    except Exception:
        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=True)


canal.basic_qos(prefetch_count=10)
canal.basic_consume(queue="emails", on_message_callback=ao_receber)
canal.start_consuming()`,
          javascript: `import amqp from 'amqplib';

const conexao = await amqp.connect('amqp://localhost');
const canal = await conexao.createChannel();
await canal.assertQueue('emails.dlq', { durable: true });
await canal.assertQueue('emails', {
  durable: true,
  arguments: { 'x-dead-letter-exchange': '', 'x-dead-letter-routing-key': 'emails.dlq' },
});

await canal.prefetch(10);
await canal.consume('emails', async (msg) => {
  const mensagem = JSON.parse(msg.content.toString());
  try {
    await enviarEmail(mensagem); // deve ser idempotente
    canal.ack(msg);
  } catch (err) {
    const permanente = err.name === 'EnderecoInvalido';
    canal.nack(msg, false, !permanente); // requeue só se o erro for temporário
  }
});`,
          php: `<?php
use PhpAmqpLib\\Connection\\AMQPStreamConnection;
use PhpAmqpLib\\Wire\\AMQPTable;

$conexao = new AMQPStreamConnection('localhost', 5672, 'guest', 'guest');
$canal = $conexao->channel();
$canal->queue_declare('emails.dlq', false, true, false, false);
$canal->queue_declare('emails', false, true, false, false, false, new AMQPTable([
    'x-dead-letter-exchange' => '',
    'x-dead-letter-routing-key' => 'emails.dlq',
]));

$canal->basic_qos(0, 10, false);
$canal->basic_consume('emails', '', false, false, false, false, function ($msg) {
    $mensagem = json_decode($msg->getBody(), true);
    try {
        enviarEmail($mensagem);              // deve ser idempotente
        $msg->ack();
    } catch (EnderecoInvalido $e) {
        $msg->nack(false);                   // requeue = false: vai para a DLQ
    } catch (Throwable $e) {
        $msg->nack(true);                    // erro temporário: volta para a fila
    }
});

while ($canal->is_consuming()) {
    $canal->wait();
}`,
        },
      },
      {
        heading: 'Paginação: OFFSET vs. cursor',
        explanation: `\`LIMIT 20 OFFSET 40\` é a forma mais simples de paginar, mas tem dois problemas em listas que mudam:

- **Instabilidade**: se um item novo entra no topo entre uma página e outra, tudo desliza uma posição e o usuário vê um item repetido. Se um item é apagado, outro é pulado.
- **Custo crescente**: para entregar a página 5000, o banco precisa ler e descartar 100 mil linhas.

A **paginação por cursor** (keyset) usa o valor do último item visto: \`WHERE (created_at, id) < (:ultimo_created_at, :ultimo_id) ORDER BY created_at DESC, id DESC LIMIT 21\`. Pedir \`limit + 1\` itens revela se existe próxima página sem uma consulta extra de \`COUNT\`.

A ordenação precisa ser **total** (por isso o \`id\` desempata) e coberta por um índice composto. O cursor é codificado (Base64) para ser **opaco**. A contrapartida é que não dá para pular direto para "a página 37" — o que raramente é necessário em feeds e APIs.`,
        realWorldExample: `O feed de um app de notícias com OFFSET levava 1,8 s nas páginas profundas e mostrava duplicatas durante eventos ao vivo. Com cursor em \`(published_at, id)\`, toda página passou a responder em menos de 20 ms e as duplicatas sumiram.`,
        codeExample: {
          python: `def listar_posts(conn, limit, cursor=None):
    params = {"limit": limit + 1}
    filtro = ""
    if cursor:
        criado_em, post_id = decodificar(cursor)
        filtro = "WHERE (created_at, id) < (%(criado_em)s, %(post_id)s)"
        params.update(criado_em=criado_em, post_id=post_id)
    linhas = conn.execute(
        f"SELECT id, created_at, titulo FROM posts {filtro} "
        "ORDER BY created_at DESC, id DESC LIMIT %(limit)s",
        params,
    ).fetchall()
    tem_mais = len(linhas) > limit
    pagina = linhas[:limit]
    proximo = codificar(pagina[-1]) if tem_mais else None
    return {"items": pagina, "nextCursor": proximo, "hasMore": tem_mais}`,
          javascript: `export async function listarPosts(db, limit, cursor = null) {
  const params = [limit + 1];
  let filtro = '';
  if (cursor) {
    const { createdAt, id } = decodificar(cursor);
    filtro = 'WHERE (created_at, id) < ($2, $3)';
    params.push(new Date(createdAt), id);
  }
  const { rows } = await db.query(
    'SELECT id, created_at, titulo FROM posts ' + filtro + ' ORDER BY created_at DESC, id DESC LIMIT $1',
    params,
  );
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  return { items, nextCursor: hasMore ? codificar(items[items.length - 1]) : null, hasMore };
}`,
          php: `<?php
function listarPosts(PDO $db, int $limit, ?string $cursor = null): array
{
    $sql = 'SELECT id, created_at, titulo FROM posts';
    $params = ['limit' => $limit + 1];
    if ($cursor !== null) {
        [$criadoEm, $postId] = decodificar($cursor);
        $sql .= ' WHERE (created_at, id) < (:criado_em, :post_id)';
        $params += ['criado_em' => $criadoEm, 'post_id' => $postId];
    }
    $stmt = $db->prepare($sql . ' ORDER BY created_at DESC, id DESC LIMIT :limit');
    $stmt->execute($params);
    $linhas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $temMais = count($linhas) > $limit;
    $pagina = array_slice($linhas, 0, $limit);
    return [
        'items' => $pagina,
        'nextCursor' => $temMais ? codificar(end($pagina)) : null,
        'hasMore' => $temMais,
    ];
}`,
        },
      },
    ],
    keyTakeaways: [
      'REST bem desenhado usa recursos, verbos HTTP e códigos de status como contrato.',
      'POST não é idempotente: Idempotency-Key garante que retentativas não dupliquem efeitos.',
      'gRPC brilha entre serviços internos; WebSocket e SSE servem para tempo real.',
      'Filas dão desacoplamento e entrega at-least-once; ack, nack e DLQ controlam falhas e poison messages.',
      'Paginação por cursor é estável e tem custo constante; OFFSET duplica, pula e fica lento.',
    ],
  },
  exercises: [ex321, ex322, ex323],
};
