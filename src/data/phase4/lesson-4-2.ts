import { defineExercise } from '../../harness/build';
import { fail, ok, spy, fake, type Json, type Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { circuitBreakerDiagram, sagaDiagram } from '../diagrams';

const LESSON = 'l4-2';
const PHASE = 'phase-4';

/* ------------------------------------------------------------------ */
/* 4.2.1 — Circuit breaker                                             */
/* ------------------------------------------------------------------ */

const breaker = (failureThreshold = 3, resetTimeoutMs = 1000, successThreshold = 2, listener = true): Step => ({
  new: 'CircuitBreaker',
  args: [
    listener
      ? { failureThreshold, resetTimeoutMs, successThreshold, onStateChange: spy('listener') }
      : { failureThreshold, resetTimeoutMs, successThreshold },
  ],
  as: 'cb',
});
const succeed = (now: number, value: Json): Step => ({ call: 'cb.call', args: [spy('svc', [ok(value)]), now], expect: value });
const failAt = (now: number): Step => ({ call: 'cb.call', args: [spy('svc', [fail('timeout no serviço de frete')]), now], throws: true });
const rejectedAt = (now: number): Step => ({ call: 'cb.call', args: [spy('svc', [ok('nunca')]), now], throws: 'CircuitOpenError' });
const stateAt = (now: number, state: string): Step => ({ call: 'cb.state', args: [now], expect: state });
const cbMetrics = (calls: number, successes: number, failures: number, rejections: number): Step => ({
  call: 'cb.metrics',
  expect: { calls, successes, failures, rejections },
});

const ex421 = defineExercise({
  id: 'ex-4-2-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Circuit breaker',
  difficulty: 'Intermediário',
  description: `O serviço de frete ficou lento e começou a responder em 30 segundos. O checkout esperava por ele em cada pedido, as threads se esgotaram e o site inteiro caiu — uma **falha em cascata** causada por uma dependência secundária.

Implemente \`CircuitBreaker(options)\` com \`{ failureThreshold, resetTimeoutMs, successThreshold, onStateChange? }\` (os três números são inteiros ≥ 1, senão \`InvalidConfigError\`).

**Estados**
- \`CLOSED\`: chamadas passam. Cada falha soma uma **falha consecutiva**; um sucesso zera a sequência. Ao atingir \`failureThreshold\` falhas seguidas → \`OPEN\`.
- \`OPEN\`: nenhuma chamada passa; \`call\` lança \`CircuitOpenError\` **sem chamar a função**. Quando \`now − instanteDaAbertura >= resetTimeoutMs\`, o circuito vai para \`HALF_OPEN\`.
- \`HALF_OPEN\`: chamadas de teste passam. \`successThreshold\` sucessos seguidos → \`CLOSED\`; **qualquer** falha → \`OPEN\` de novo (o tempo de espera recomeça a contar).

**Métodos**
- \`call(fn, nowMs)\`: aplica as regras acima, chama \`fn()\` sem argumentos e devolve o resultado. Se \`fn\` lançar erro, registra a falha e **relança o mesmo erro**.
- \`state(nowMs)\`: o estado atual (passar de \`OPEN\` para \`HALF_OPEN\` pelo tempo acontece aqui também).
- \`metrics()\` → \`{ calls, successes, failures, rejections }\` (\`calls\` conta as vezes que \`fn\` foi chamada; \`rejections\`, as recusadas no estado \`OPEN\`).
- Se \`onStateChange\` foi informado, chame \`onStateChange(de, para)\` a cada mudança de estado.`,
  examples: [
    { input: 'failureThreshold 3: três chamadas que falham em t=0', output: "state(10) → 'OPEN'; call(fn, 40) → CircuitOpenError (fn não é chamada)" },
    { input: 'resetTimeoutMs 1000, aberto em t=100', output: "state(1099) → 'OPEN'; state(1100) → 'HALF_OPEN'" },
  ],
  constraints: ['O tempo vem sempre por parâmetro: não use o relógio do sistema.', 'O erro original de fn deve chegar a quem chamou.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class CircuitOpenError(Exception):
    pass


class InvalidConfigError(ValueError):
    pass


class CircuitBreaker:
    def __init__(self, options):
        raise NotImplementedError

    def call(self, fn, now_ms):
        raise NotImplementedError

    def state(self, now_ms):
        raise NotImplementedError

    def metrics(self):
        raise NotImplementedError
`,
    javascript: `class CircuitOpenError extends Error {}
class InvalidConfigError extends Error {}

class CircuitBreaker {
  constructor({ failureThreshold, resetTimeoutMs, successThreshold, onStateChange }) {}

  call(fn, nowMs) {}

  state(nowMs) {}

  metrics() {}
}
`,
    php: `<?php

class CircuitOpenError extends RuntimeException {}
class InvalidConfigError extends InvalidArgumentException {}

final class CircuitBreaker
{
    public function __construct(array $options)
    {
        throw new Exception('Não implementado');
    }

    public function call(callable $fn, int $nowMs): mixed
    {
        throw new Exception('Não implementado');
    }

    public function state(int $nowMs): string
    {
        throw new Exception('Não implementado');
    }

    public function metrics(): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class CircuitOpenError(Exception):
    pass


class InvalidConfigError(ValueError):
    pass


CLOSED, OPEN, HALF_OPEN = "CLOSED", "OPEN", "HALF_OPEN"


def _positive_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 1


class CircuitBreaker:
    def __init__(self, options):
        self._failure_threshold = options.get("failureThreshold")
        self._reset_timeout = options.get("resetTimeoutMs")
        self._success_threshold = options.get("successThreshold")
        for value in (self._failure_threshold, self._reset_timeout, self._success_threshold):
            if not _positive_int(value):
                raise InvalidConfigError("limites e tempo de espera devem ser inteiros >= 1")
        self._listener = options.get("onStateChange")
        self._state = CLOSED
        self._consecutive_failures = 0
        self._half_open_successes = 0
        self._opened_at = 0
        self._metrics = {"calls": 0, "successes": 0, "failures": 0, "rejections": 0}

    def _transition(self, target):
        previous, self._state = self._state, target
        if self._listener is not None:
            self._listener(previous, target)

    def _open(self, now_ms):
        self._opened_at = now_ms
        self._consecutive_failures = 0
        self._half_open_successes = 0
        self._transition(OPEN)

    def state(self, now_ms):
        if self._state == OPEN and now_ms - self._opened_at >= self._reset_timeout:
            self._half_open_successes = 0
            self._transition(HALF_OPEN)
        return self._state

    def call(self, fn, now_ms):
        if self.state(now_ms) == OPEN:
            self._metrics["rejections"] += 1
            remaining = self._opened_at + self._reset_timeout - now_ms
            raise CircuitOpenError(f"circuito aberto: tente de novo em {remaining} ms")
        self._metrics["calls"] += 1
        try:
            result = fn()
        except Exception:
            self._on_failure(now_ms)
            raise
        self._on_success()
        return result

    def _on_failure(self, now_ms):
        self._metrics["failures"] += 1
        if self._state == HALF_OPEN:
            self._open(now_ms)
            return
        self._consecutive_failures += 1
        if self._consecutive_failures >= self._failure_threshold:
            self._open(now_ms)

    def _on_success(self):
        self._metrics["successes"] += 1
        if self._state == HALF_OPEN:
            self._half_open_successes += 1
            if self._half_open_successes >= self._success_threshold:
                self._consecutive_failures = 0
                self._transition(CLOSED)
        else:
            self._consecutive_failures = 0

    def metrics(self):
        return dict(self._metrics)
`,
    javascript: `class CircuitOpenError extends Error {}
class InvalidConfigError extends Error {}

const CLOSED = 'CLOSED';
const OPEN = 'OPEN';
const HALF_OPEN = 'HALF_OPEN';

class CircuitBreaker {
  #failureThreshold;
  #resetTimeout;
  #successThreshold;
  #listener;
  #state = CLOSED;
  #consecutiveFailures = 0;
  #halfOpenSuccesses = 0;
  #openedAt = 0;
  #metrics = { calls: 0, successes: 0, failures: 0, rejections: 0 };

  constructor({ failureThreshold, resetTimeoutMs, successThreshold, onStateChange }) {
    for (const value of [failureThreshold, resetTimeoutMs, successThreshold]) {
      if (!Number.isInteger(value) || value < 1) {
        throw new InvalidConfigError('limites e tempo de espera devem ser inteiros >= 1');
      }
    }
    this.#failureThreshold = failureThreshold;
    this.#resetTimeout = resetTimeoutMs;
    this.#successThreshold = successThreshold;
    this.#listener = onStateChange ?? null;
  }

  #transition(target) {
    const previous = this.#state;
    this.#state = target;
    if (this.#listener) this.#listener(previous, target);
  }

  #open(nowMs) {
    this.#openedAt = nowMs;
    this.#consecutiveFailures = 0;
    this.#halfOpenSuccesses = 0;
    this.#transition(OPEN);
  }

  state(nowMs) {
    if (this.#state === OPEN && nowMs - this.#openedAt >= this.#resetTimeout) {
      this.#halfOpenSuccesses = 0;
      this.#transition(HALF_OPEN);
    }
    return this.#state;
  }

  call(fn, nowMs) {
    if (this.state(nowMs) === OPEN) {
      this.#metrics.rejections++;
      const remaining = this.#openedAt + this.#resetTimeout - nowMs;
      throw new CircuitOpenError('circuito aberto: tente de novo em ' + remaining + ' ms');
    }
    this.#metrics.calls++;
    let result;
    try {
      result = fn();
    } catch (error) {
      this.#onFailure(nowMs);
      throw error;
    }
    this.#onSuccess();
    return result;
  }

  #onFailure(nowMs) {
    this.#metrics.failures++;
    if (this.#state === HALF_OPEN) {
      this.#open(nowMs);
      return;
    }
    this.#consecutiveFailures++;
    if (this.#consecutiveFailures >= this.#failureThreshold) this.#open(nowMs);
  }

  #onSuccess() {
    this.#metrics.successes++;
    if (this.#state === HALF_OPEN) {
      this.#halfOpenSuccesses++;
      if (this.#halfOpenSuccesses >= this.#successThreshold) {
        this.#consecutiveFailures = 0;
        this.#transition(CLOSED);
      }
    } else {
      this.#consecutiveFailures = 0;
    }
  }

  metrics() {
    return { ...this.#metrics };
  }
}
`,
    php: `<?php

class CircuitOpenError extends RuntimeException {}
class InvalidConfigError extends InvalidArgumentException {}

final class CircuitBreaker
{
    private int $failureThreshold;
    private int $resetTimeout;
    private int $successThreshold;
    /** @var callable|null */
    private $listener;
    private string $state = 'CLOSED';
    private int $consecutiveFailures = 0;
    private int $halfOpenSuccesses = 0;
    private int $openedAt = 0;
    private array $metrics = ['calls' => 0, 'successes' => 0, 'failures' => 0, 'rejections' => 0];

    public function __construct(array $options)
    {
        $values = [$options['failureThreshold'] ?? null, $options['resetTimeoutMs'] ?? null, $options['successThreshold'] ?? null];
        foreach ($values as $value) {
            if (!is_int($value) || $value < 1) {
                throw new InvalidConfigError('limites e tempo de espera devem ser inteiros >= 1');
            }
        }
        [$this->failureThreshold, $this->resetTimeout, $this->successThreshold] = $values;
        $this->listener = $options['onStateChange'] ?? null;
    }

    private function transition(string $target): void
    {
        $previous = $this->state;
        $this->state = $target;
        if ($this->listener !== null) {
            ($this->listener)($previous, $target);
        }
    }

    private function open(int $nowMs): void
    {
        $this->openedAt = $nowMs;
        $this->consecutiveFailures = 0;
        $this->halfOpenSuccesses = 0;
        $this->transition('OPEN');
    }

    public function state(int $nowMs): string
    {
        if ($this->state === 'OPEN' && $nowMs - $this->openedAt >= $this->resetTimeout) {
            $this->halfOpenSuccesses = 0;
            $this->transition('HALF_OPEN');
        }
        return $this->state;
    }

    public function call(callable $fn, int $nowMs): mixed
    {
        if ($this->state($nowMs) === 'OPEN') {
            $this->metrics['rejections']++;
            $remaining = $this->openedAt + $this->resetTimeout - $nowMs;
            throw new CircuitOpenError("circuito aberto: tente de novo em {$remaining} ms");
        }
        $this->metrics['calls']++;
        try {
            $result = $fn();
        } catch (Throwable $error) {
            $this->onFailure($nowMs);
            throw $error;
        }
        $this->onSuccess();
        return $result;
    }

    private function onFailure(int $nowMs): void
    {
        $this->metrics['failures']++;
        if ($this->state === 'HALF_OPEN') {
            $this->open($nowMs);
            return;
        }
        $this->consecutiveFailures++;
        if ($this->consecutiveFailures >= $this->failureThreshold) {
            $this->open($nowMs);
        }
    }

    private function onSuccess(): void
    {
        $this->metrics['successes']++;
        if ($this->state === 'HALF_OPEN') {
            $this->halfOpenSuccesses++;
            if ($this->halfOpenSuccesses >= $this->successThreshold) {
                $this->consecutiveFailures = 0;
                $this->transition('CLOSED');
            }
        } else {
            $this->consecutiveFailures = 0;
        }
    }

    public function metrics(): array
    {
        return $this->metrics;
    }
}
`,
  },
  solutionExplanation: `O circuit breaker é uma **máquina de estados** na frente de uma dependência. Fechado, ele só observa. Depois de N falhas seguidas ele **abre** e passa a recusar na hora, sem chamar o serviço: quem chama recebe um erro em microssegundos (e pode usar um fallback, como "frete a calcular") em vez de prender uma thread por 30 segundos. Isso corta a cascata e dá fôlego para a dependência se recuperar.

Depois do tempo de espera, o circuito fica **meio aberto** e deixa passar chamadas de teste. Exigir alguns sucessos seguidos antes de fechar evita voltar ao tráfego total com um serviço que ainda está instável; uma única falha reabre e reinicia a espera.

Contar falhas **consecutivas** (e não um total) faz um erro isolado não acumular para sempre. Implementações de produção (resilience4j, Polly, opossum) usam janelas deslizantes de taxa de erro e também tratam chamadas lentas como falhas. O \`onStateChange\` é o gancho para métricas e alertas: um circuito que abre é um sinal operacional importante.`,
  tests: [
    {
      name: 'Fechado repassa as chamadas',
      hidden: false,
      steps: [breaker(), succeed(0, 42), stateAt(0, 'CLOSED'), cbMetrics(1, 1, 0, 0)],
    },
    {
      name: 'Abre após falhas seguidas e recusa sem chamar o serviço',
      hidden: false,
      steps: [breaker(), failAt(0), failAt(10), failAt(20), stateAt(30, 'OPEN'), rejectedAt(40), { spy: 'svc', calls: [[], [], []] }],
    },
    {
      name: 'Meio aberto após o tempo de espera e fecha com sucessos',
      hidden: false,
      steps: [
        breaker(),
        failAt(0),
        failAt(0),
        failAt(100),
        stateAt(1099, 'OPEN'),
        stateAt(1100, 'HALF_OPEN'),
        succeed(1100, 'ok'),
        stateAt(1100, 'HALF_OPEN'),
        succeed(1101, 'ok'),
        stateAt(1101, 'CLOSED'),
      ],
    },
    {
      name: 'Sucesso zera a sequência de falhas',
      steps: [breaker(), failAt(0), failAt(1), succeed(2, 1), failAt(3), failAt(4), stateAt(5, 'CLOSED'), failAt(6), stateAt(7, 'OPEN')],
    },
    {
      name: 'Falha no meio aberto reabre e reinicia a espera',
      steps: [
        breaker(),
        failAt(0),
        failAt(0),
        failAt(0),
        failAt(1000),
        stateAt(1001, 'OPEN'),
        rejectedAt(1500),
        stateAt(1999, 'OPEN'),
        stateAt(2000, 'HALF_OPEN'),
      ],
    },
    {
      name: 'Avisa cada mudança de estado',
      steps: [
        breaker(),
        failAt(0),
        failAt(0),
        failAt(0),
        succeed(1000, 'a'),
        succeed(1000, 'b'),
        { spy: 'listener', calls: [['CLOSED', 'OPEN'], ['OPEN', 'HALF_OPEN'], ['HALF_OPEN', 'CLOSED']] },
      ],
    },
    {
      name: 'Avisa a reabertura',
      steps: [
        breaker(),
        failAt(0),
        failAt(0),
        failAt(0),
        failAt(1000),
        { spy: 'listener', calls: [['CLOSED', 'OPEN'], ['OPEN', 'HALF_OPEN'], ['HALF_OPEN', 'OPEN']] },
      ],
    },
    {
      name: 'Métricas',
      steps: [breaker(), failAt(0), failAt(0), failAt(0), rejectedAt(10), rejectedAt(20), succeed(1000, 1), succeed(1000, 2), cbMetrics(5, 2, 3, 2)],
    },
    {
      name: 'Configuração inválida',
      steps: [
        { new: 'CircuitBreaker', args: [{ failureThreshold: 0, resetTimeoutMs: 1000, successThreshold: 1 }], as: 'x1', throws: 'InvalidConfigError' },
        { new: 'CircuitBreaker', args: [{ failureThreshold: 3, resetTimeoutMs: -1, successThreshold: 1 }], as: 'x2', throws: 'InvalidConfigError' },
        { new: 'CircuitBreaker', args: [{ failureThreshold: 3, resetTimeoutMs: 1000, successThreshold: 1.5 }], as: 'x3', throws: 'InvalidConfigError' },
      ],
    },
    {
      name: 'Funciona sem ouvinte',
      steps: [breaker(2, 500, 1, false), failAt(0), failAt(0), rejectedAt(499), succeed(500, 'volta'), stateAt(500, 'CLOSED')],
    },
    {
      name: 'Valores de retorno são repassados',
      steps: [breaker(), succeed(0, { id: 7, itens: [1, 2] }), succeed(1, null), succeed(2, 'texto')],
    },
    {
      name: 'Chamada após a espera vira teste automaticamente',
      steps: [
        breaker(),
        failAt(0),
        failAt(0),
        failAt(0),
        succeed(5000, 'x'),
        stateAt(5000, 'HALF_OPEN'),
        { spy: 'listener', calls: [['CLOSED', 'OPEN'], ['OPEN', 'HALF_OPEN']] },
      ],
    },
    {
      name: 'Limites de 1',
      steps: [breaker(1, 1000, 1), failAt(0), stateAt(0, 'OPEN'), succeed(1000, 'ok'), stateAt(1000, 'CLOSED'), failAt(1001), stateAt(1001, 'OPEN')],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 4.2.2 — Saga orquestrada com compensação                            */
/* ------------------------------------------------------------------ */

const CTX: Json = { pedidoId: 'P-100', clienteId: 'C-1', total: 250 };
const RESERVA: Json = { reservaId: 'R-1' };
const PAGAMENTO: Json = { pagamentoId: 'PG-1' };
const NOTA: Json = { nota: 'NF-1' };

type ScriptArg = Parameters<typeof spy>[1];
const step = (name: string, actionId: string, action: ScriptArg, compensationId: string | null, compensation?: ScriptArg, retries?: number): Step => ({
  call: 's.addStep',
  args: [
    name,
    spy(actionId, action),
    compensationId === null ? null : spy(compensationId, compensation),
    ...(retries === undefined ? [] : [retries]),
  ],
});
const newSaga: Step = { new: 'SagaOrchestrator', as: 's' };
const reservar = (script: ScriptArg = [ok(RESERVA)], undo?: ScriptArg) => step('reservar', 'estoque.reservar', script, 'estoque.liberar', undo);
const cobrar = (script: ScriptArg = [ok(PAGAMENTO)], undo?: ScriptArg, retries?: number) =>
  step('cobrar', 'pagamento.cobrar', script, 'pagamento.estornar', undo, retries);
const emitir = (script: ScriptArg = [ok(NOTA)]) => step('emitir', 'fiscal.emitir', script, 'fiscal.cancelar');
const outcome = (
  status: string,
  results: Json,
  failedStep: string | null = null,
  error: string | null = null,
  compensated: string[] = [],
  compensationFailures: string[] = [],
): Json => ({ status, results, failedStep, error, compensated, compensationFailures });
const execute = (expected: Json): Step => ({ call: 's.execute', args: [CTX], expect: expected });

const ex422 = defineExercise({
  id: 'ex-4-2-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Saga orquestrada com compensação',
  difficulty: 'Avançado',
  description: `No checkout em microsserviços, um pedido passa por três serviços: estoque reserva os itens, pagamentos cobra o cartão e o fiscal emite a nota. Não existe transação de banco entre eles. Quando a emissão da nota falhou, o cliente foi cobrado e o estoque ficou preso — e alguém precisou estornar à mão.

Implemente \`SagaOrchestrator\`:

**\`addStep(name, action, compensation, retries = 0)\`**
- \`action(context)\` executa o passo e devolve um resultado; \`compensation(context, resultadoDoPasso)\` desfaz o passo. \`compensation\` pode ser \`null\` (passo sem desfazer, como enviar um e-mail).
- \`retries\`: quantas vezes **a mais** tentar a ação antes de considerar o passo falho (inteiro ≥ 0, senão \`InvalidRetriesError\`).
- Nome repetido → \`DuplicateStepError\`.

**\`execute(context)\`** executa os passos na ordem de inclusão e devolve
\`{ status, results, failedStep, error, compensated, compensationFailures }\`:
- Tudo certo → \`status: 'COMPLETED'\`, \`results\` com o resultado de cada passo pelo nome, \`failedStep\` e \`error\` nulos, listas vazias.
- Um passo falhou (depois das novas tentativas) → pare e rode as compensações dos passos **já concluídos**, em **ordem reversa**. O passo que falhou **não** é compensado. \`failedStep\` é o nome dele e \`error\` a mensagem do último erro. \`results\` mantém os resultados dos passos concluídos.
- Se uma compensação lançar erro, **continue** com as demais e registre o nome do passo em \`compensationFailures\`; os compensados com sucesso vão em \`compensated\` (na ordem em que rodaram).
- \`status\`: \`'COMPENSATED'\` se todas as compensações funcionaram (mesmo que nenhuma fosse necessária) ou \`'COMPENSATION_FAILED'\` caso contrário.

Cada chamada de \`execute\` é independente.`,
  examples: [
    {
      input: "passos reservar → cobrar → emitir; emitir lança 'SEFAZ indisponível'",
      output: "{ status: 'COMPENSATED', failedStep: 'emitir', error: 'SEFAZ indisponível', compensated: ['cobrar', 'reservar'], ... }",
      explanation: 'O estorno do cartão roda antes da liberação do estoque.',
    },
  ],
  constraints: ['Compensações sempre em ordem reversa à execução.', 'Uma compensação que falha não impede as seguintes.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class DuplicateStepError(ValueError):
    pass


class InvalidRetriesError(ValueError):
    pass


class SagaOrchestrator:
    def __init__(self):
        raise NotImplementedError

    def add_step(self, name, action, compensation=None, retries=0):
        raise NotImplementedError

    def execute(self, context):
        raise NotImplementedError
`,
    javascript: `class DuplicateStepError extends Error {}
class InvalidRetriesError extends Error {}

class SagaOrchestrator {
  addStep(name, action, compensation = null, retries = 0) {}

  execute(context) {}
}
`,
    php: `<?php

class DuplicateStepError extends InvalidArgumentException {}
class InvalidRetriesError extends InvalidArgumentException {}

final class SagaOrchestrator
{
    public function addStep(string $name, callable $action, ?callable $compensation = null, int|float $retries = 0): void
    {
        throw new Exception('Não implementado');
    }

    public function execute(array $context): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class DuplicateStepError(ValueError):
    pass


class InvalidRetriesError(ValueError):
    pass


class SagaOrchestrator:
    def __init__(self):
        self._steps = []

    def add_step(self, name, action, compensation=None, retries=0):
        if isinstance(retries, bool) or not isinstance(retries, int) or retries < 0:
            raise InvalidRetriesError("retries deve ser um inteiro >= 0")
        if any(step["name"] == name for step in self._steps):
            raise DuplicateStepError(f"passo repetido: {name}")
        self._steps.append({"name": name, "action": action, "compensation": compensation, "retries": retries})

    def execute(self, context):
        results, completed = {}, []
        for step in self._steps:
            attempts = 0
            while True:
                try:
                    results[step["name"]] = step["action"](context)
                    break
                except Exception as error:
                    attempts += 1
                    if attempts > step["retries"]:
                        return self._compensate(context, results, completed, step["name"], str(error))
            completed.append(step)
        return {
            "status": "COMPLETED",
            "results": results,
            "failedStep": None,
            "error": None,
            "compensated": [],
            "compensationFailures": [],
        }

    def _compensate(self, context, results, completed, failed_step, message):
        compensated, failures = [], []
        for step in reversed(completed):
            if step["compensation"] is None:
                continue
            try:
                step["compensation"](context, results[step["name"]])
                compensated.append(step["name"])
            except Exception:
                failures.append(step["name"])
        return {
            "status": "COMPENSATION_FAILED" if failures else "COMPENSATED",
            "results": results,
            "failedStep": failed_step,
            "error": message,
            "compensated": compensated,
            "compensationFailures": failures,
        }
`,
    javascript: `class DuplicateStepError extends Error {}
class InvalidRetriesError extends Error {}

class SagaOrchestrator {
  #steps = [];

  addStep(name, action, compensation = null, retries = 0) {
    if (!Number.isInteger(retries) || retries < 0) throw new InvalidRetriesError('retries deve ser um inteiro >= 0');
    if (this.#steps.some((step) => step.name === name)) throw new DuplicateStepError('passo repetido: ' + name);
    this.#steps.push({ name, action, compensation, retries });
  }

  execute(context) {
    const results = {};
    const completed = [];
    for (const step of this.#steps) {
      let attempts = 0;
      for (;;) {
        try {
          results[step.name] = step.action(context);
          break;
        } catch (error) {
          attempts++;
          if (attempts > step.retries) {
            return this.#compensate(context, results, completed, step.name, error.message);
          }
        }
      }
      completed.push(step);
    }
    return { status: 'COMPLETED', results, failedStep: null, error: null, compensated: [], compensationFailures: [] };
  }

  #compensate(context, results, completed, failedStep, message) {
    const compensated = [];
    const failures = [];
    for (const step of [...completed].reverse()) {
      if (!step.compensation) continue;
      try {
        step.compensation(context, results[step.name]);
        compensated.push(step.name);
      } catch {
        failures.push(step.name);
      }
    }
    return {
      status: failures.length > 0 ? 'COMPENSATION_FAILED' : 'COMPENSATED',
      results,
      failedStep,
      error: message,
      compensated,
      compensationFailures: failures,
    };
  }
}
`,
    php: `<?php

class DuplicateStepError extends InvalidArgumentException {}
class InvalidRetriesError extends InvalidArgumentException {}

final class SagaOrchestrator
{
    /** @var list<array{name: string, action: callable, compensation: ?callable, retries: int}> */
    private array $steps = [];

    public function addStep(string $name, callable $action, ?callable $compensation = null, int|float $retries = 0): void
    {
        if (!is_int($retries) || $retries < 0) {
            throw new InvalidRetriesError('retries deve ser um inteiro >= 0');
        }
        foreach ($this->steps as $step) {
            if ($step['name'] === $name) {
                throw new DuplicateStepError("passo repetido: {$name}");
            }
        }
        $this->steps[] = ['name' => $name, 'action' => $action, 'compensation' => $compensation, 'retries' => $retries];
    }

    public function execute(array $context): array
    {
        $results = [];
        $completed = [];
        foreach ($this->steps as $step) {
            $attempts = 0;
            while (true) {
                try {
                    $results[$step['name']] = ($step['action'])($context);
                    break;
                } catch (Throwable $error) {
                    $attempts++;
                    if ($attempts > $step['retries']) {
                        return $this->compensate($context, $results, $completed, $step['name'], $error->getMessage());
                    }
                }
            }
            $completed[] = $step;
        }
        return [
            'status' => 'COMPLETED',
            'results' => $results,
            'failedStep' => null,
            'error' => null,
            'compensated' => [],
            'compensationFailures' => [],
        ];
    }

    private function compensate(array $context, array $results, array $completed, string $failedStep, string $message): array
    {
        $compensated = [];
        $failures = [];
        foreach (array_reverse($completed) as $step) {
            if ($step['compensation'] === null) {
                continue;
            }
            try {
                ($step['compensation'])($context, $results[$step['name']]);
                $compensated[] = $step['name'];
            } catch (Throwable) {
                $failures[] = $step['name'];
            }
        }
        return [
            'status' => $failures === [] ? 'COMPENSATED' : 'COMPENSATION_FAILED',
            'results' => $results,
            'failedStep' => $failedStep,
            'error' => $message,
            'compensated' => $compensated,
            'compensationFailures' => $failures,
        ];
    }
}
`,
  },
  solutionExplanation: `Sem transação distribuída, a saga troca **atomicidade** por **compensação**: cada passo é uma transação local, e cada um tem uma ação inversa de negócio (estornar, liberar, cancelar). Se o passo N falha, as compensações dos passos 1..N−1 rodam do mais recente para o mais antigo — a mesma ordem em que você desmontaria uma pilha, porque passos posteriores costumam depender dos anteriores (o estorno usa o id do pagamento; só depois a reserva é liberada).

O orquestrador centraliza o fluxo: quem lê o código vê a sequência inteira e o que acontece em cada falha. Novas tentativas absorvem falhas transitórias antes de desistir. Uma compensação que falha não pode interromper as outras — o pior cenário é deixar várias coisas pela metade —, então ela é registrada para tratamento manual ou reprocessamento (\`COMPENSATION_FAILED\` costuma abrir um alerta).

Em produção, o estado da saga é persistido a cada passo para sobreviver a reinícios, e as ações e compensações precisam ser **idempotentes**, porque podem ser repetidas.`,
  tests: [
    {
      name: 'Todos os passos concluídos',
      hidden: false,
      steps: [
        newSaga,
        reservar(),
        cobrar(),
        emitir(),
        execute(outcome('COMPLETED', { reservar: RESERVA, cobrar: PAGAMENTO, emitir: NOTA })),
        { log: ['estoque.reservar', 'pagamento.cobrar', 'fiscal.emitir'] },
      ],
    },
    {
      name: 'Falha no último passo compensa em ordem reversa',
      hidden: false,
      steps: [
        newSaga,
        reservar(),
        cobrar(),
        emitir([fail('SEFAZ indisponível')]),
        execute(outcome('COMPENSATED', { reservar: RESERVA, cobrar: PAGAMENTO }, 'emitir', 'SEFAZ indisponível', ['cobrar', 'reservar'])),
        { log: ['estoque.reservar', 'pagamento.cobrar', 'fiscal.emitir', 'pagamento.estornar', 'estoque.liberar'] },
      ],
    },
    {
      name: 'Falha no primeiro passo não compensa nada',
      hidden: false,
      steps: [
        newSaga,
        reservar([fail('sem estoque')]),
        cobrar(),
        execute(outcome('COMPENSATED', {}, 'reservar', 'sem estoque')),
        { log: ['estoque.reservar'] },
      ],
    },
    {
      name: 'Compensação recebe o contexto e o resultado do passo',
      steps: [
        newSaga,
        reservar(),
        cobrar(),
        emitir([fail('erro')]),
        { call: 's.execute', args: [CTX] },
        { spy: 'pagamento.estornar', calls: [[CTX, PAGAMENTO]] },
        { spy: 'estoque.liberar', calls: [[CTX, RESERVA]] },
        { spy: 'fiscal.cancelar', calls: [] },
      ],
    },
    {
      name: 'Compensação que falha não impede as outras',
      steps: [
        newSaga,
        reservar(),
        cobrar([ok(PAGAMENTO)], [fail('gateway fora do ar')]),
        emitir([fail('SEFAZ indisponível')]),
        execute(outcome('COMPENSATION_FAILED', { reservar: RESERVA, cobrar: PAGAMENTO }, 'emitir', 'SEFAZ indisponível', ['reservar'], ['cobrar'])),
        { log: ['estoque.reservar', 'pagamento.cobrar', 'fiscal.emitir', 'pagamento.estornar', 'estoque.liberar'] },
      ],
    },
    {
      name: 'Novas tentativas absorvem falhas temporárias',
      steps: [
        newSaga,
        reservar(),
        cobrar([fail('timeout'), fail('timeout'), ok(PAGAMENTO)], undefined, 2),
        execute(outcome('COMPLETED', { reservar: RESERVA, cobrar: PAGAMENTO })),
        { spy: 'pagamento.cobrar', calls: [[CTX], [CTX], [CTX]] },
      ],
    },
    {
      name: 'Tentativas esgotadas',
      steps: [
        newSaga,
        reservar(),
        cobrar([fail('timeout 1'), fail('timeout 2'), fail('timeout 3'), ok(PAGAMENTO)], undefined, 2),
        execute(outcome('COMPENSATED', { reservar: RESERVA }, 'cobrar', 'timeout 3', ['reservar'])),
        { spy: 'pagamento.cobrar', calls: [[CTX], [CTX], [CTX]] },
        { spy: 'pagamento.estornar', calls: [] },
      ],
    },
    {
      name: 'Passo sem compensação é pulado',
      steps: [
        newSaga,
        reservar(),
        step('notificar', 'email.enviar', [ok(null)], null),
        cobrar([fail('cartão recusado')]),
        execute(outcome('COMPENSATED', { reservar: RESERVA, notificar: null }, 'cobrar', 'cartão recusado', ['reservar'])),
        { log: ['estoque.reservar', 'email.enviar', 'pagamento.cobrar', 'estoque.liberar'] },
      ],
    },
    {
      name: 'Validações ao montar a saga',
      steps: [
        newSaga,
        reservar(),
        { call: 's.addStep', args: ['reservar', spy('outro'), null], throws: 'DuplicateStepError' },
        { call: 's.addStep', args: ['cobrar', spy('pagamento.cobrar'), null, -1], throws: 'InvalidRetriesError' },
        { call: 's.addStep', args: ['cobrar', spy('pagamento.cobrar'), null, 1.5], throws: 'InvalidRetriesError' },
        execute(outcome('COMPLETED', { reservar: RESERVA })),
      ],
    },
    {
      name: 'Execuções são independentes',
      steps: [
        newSaga,
        reservar([ok(RESERVA), ok({ reservaId: 'R-2' })]),
        execute(outcome('COMPLETED', { reservar: RESERVA })),
        execute(outcome('COMPLETED', { reservar: { reservaId: 'R-2' } })),
        { spy: 'estoque.reservar', calls: [[CTX], [CTX]] },
      ],
    },
    {
      name: 'Saga vazia',
      steps: [newSaga, execute(outcome('COMPLETED', {}))],
    },
    {
      name: 'Falha no meio da saga',
      steps: [
        newSaga,
        reservar(),
        cobrar([fail('saldo insuficiente')]),
        emitir(),
        execute(outcome('COMPENSATED', { reservar: RESERVA }, 'cobrar', 'saldo insuficiente', ['reservar'])),
        { spy: 'fiscal.emitir', calls: [] },
        { spy: 'pagamento.estornar', calls: [] },
        { log: ['estoque.reservar', 'pagamento.cobrar', 'estoque.liberar'] },
      ],
    },
    {
      name: 'Todas as compensações falham',
      steps: [
        newSaga,
        reservar([ok(RESERVA)], [fail('estoque fora do ar')]),
        cobrar([ok(PAGAMENTO)], [fail('gateway fora do ar')]),
        emitir([fail('SEFAZ indisponível')]),
        execute(outcome('COMPENSATION_FAILED', { reservar: RESERVA, cobrar: PAGAMENTO }, 'emitir', 'SEFAZ indisponível', [], ['cobrar', 'reservar'])),
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 4.2.3 — Transactional outbox e inbox idempotente                    */
/* ------------------------------------------------------------------ */

const ev = (id: string, aggregateId: string, type = 'PedidoAtualizado'): Json => ({ id, aggregateId, type, payload: { pedido: aggregateId, seq: id } });
const E1 = ev('e1', 'pedido-A', 'PedidoCriado');
const E2 = ev('e2', 'pedido-A', 'PedidoPago');
const E3 = ev('e3', 'pedido-B', 'PedidoCriado');
const E4 = ev('e4', 'pedido-A', 'PedidoEnviado');

const relay = (broker: Parameters<typeof fake>[1]['publish'], batchSize = 10, maxAttempts = 3): Step => ({
  new: 'OutboxRelay',
  args: [fake('broker', { publish: broker }), { batchSize, maxAttempts }],
  as: 'outbox',
});
const enqueue = (...events: Json[]): Step[] => events.map((e): Step => ({ call: 'outbox.enqueue', args: [e] }));
const round = (published: string[], failed: string[] = [], skipped: string[] = []): Step => ({
  call: 'outbox.relay',
  expect: { published, failed, skipped },
});
const inbox = (handler: Parameters<typeof spy>[1]): Step => ({ new: 'Inbox', args: [spy('handler', handler)], as: 'inbox' });
const receive = (id: string, payload: Json, expected: string): Step => ({ call: 'inbox.receive', args: [{ id, payload }], expect: expected });

const ex423 = defineExercise({
  id: 'ex-4-2-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Transactional outbox e inbox idempotente',
  difficulty: 'Avançado',
  description: `O serviço de pedidos salvava o pedido no banco e **depois** publicava \`PedidoPago\` no broker. Num deploy, o processo morreu entre as duas coisas: o pedido estava pago, mas a logística nunca soube. Em outro dia aconteceu o contrário: o broker entregou a mesma mensagem duas vezes e o cliente recebeu dois produtos.

A solução tem duas metades. O **outbox**: o evento é gravado numa tabela na **mesma transação** do pedido, e um *relay* publica depois. O **inbox**: o consumidor registra os ids já processados e ignora repetições.

**\`OutboxRelay(broker, { batchSize, maxAttempts })\`** — eventos são \`{ id, aggregateId, type, payload }\`.
- \`enqueue(event)\`: guarda com status \`PENDING\` (id repetido → \`DuplicateEventError\`).
- \`relay()\` percorre os eventos **na ordem de inclusão** e publica com \`broker.publish(event.id, event)\`:
  - Ignora \`PUBLISHED\`. Um evento \`DEAD\` **bloqueia** o seu \`aggregateId\` (não é listado).
  - Evento \`PENDING\` de um agregado bloqueado nesta rodada → vai para \`skipped\` (a ordem por agregado precisa ser preservada).
  - Sucesso → \`PUBLISHED\`. Erro → soma uma tentativa, vai para \`failed\` e bloqueia o agregado; ao chegar a \`maxAttempts\` tentativas o evento vira \`DEAD\`.
  - A rodada termina assim que \`batchSize\` publicações foram **tentadas**.
  - Devolve \`{ published, failed, skipped }\` com os ids.
- \`status(id)\` → \`'PENDING' | 'PUBLISHED' | 'DEAD'\` (desconhecido → \`UnknownEventError\`).
- \`deadLetters()\` → ids \`DEAD\` na ordem de inclusão. \`stats()\` → \`{ pending, published, dead }\`.

**\`Inbox(handler)\`**
- \`receive({ id, payload })\`: id já processado → \`'DUPLICATE'\` sem chamar o handler. Senão chama \`handler(payload)\`: se lançar erro → \`'FAILED'\` (o id **não** fica marcado, para a reentrega tentar de novo); se der certo → \`'PROCESSED'\`.
- \`processedIds()\` → ids processados, na ordem.`,
  examples: [
    {
      input: 'eventos e1 (pedido-A), e2 (pedido-A), e3 (pedido-B), e4 (pedido-A); o broker falha só em e2',
      output: "relay() → { published: ['e1', 'e3'], failed: ['e2'], skipped: ['e4'] }",
      explanation: 'e4 não pode sair antes de e2: os dois são do mesmo pedido.',
    },
    { input: "inbox.receive({ id: 'm1', … }) duas vezes", output: "'PROCESSED' e depois 'DUPLICATE'" },
  ],
  constraints: ['Ordem por agregado sempre preservada.', 'O inbox não chama o handler para mensagens repetidas.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class DuplicateEventError(ValueError):
    pass


class UnknownEventError(LookupError):
    pass


class OutboxRelay:
    def __init__(self, broker, options):
        raise NotImplementedError

    def enqueue(self, event):
        raise NotImplementedError

    def relay(self):
        raise NotImplementedError

    def status(self, event_id):
        raise NotImplementedError

    def dead_letters(self):
        raise NotImplementedError

    def stats(self):
        raise NotImplementedError


class Inbox:
    def __init__(self, handler):
        raise NotImplementedError

    def receive(self, message):
        raise NotImplementedError

    def processed_ids(self):
        raise NotImplementedError
`,
    javascript: `class DuplicateEventError extends Error {}
class UnknownEventError extends Error {}

class OutboxRelay {
  constructor(broker, { batchSize, maxAttempts }) {}

  enqueue(event) {}

  relay() {}

  status(eventId) {}

  deadLetters() {}

  stats() {}
}

class Inbox {
  constructor(handler) {}

  receive(message) {}

  processedIds() {}
}
`,
    php: `<?php

class DuplicateEventError extends InvalidArgumentException {}
class UnknownEventError extends OutOfBoundsException {}

final class OutboxRelay
{
    public function __construct(object $broker, array $options)
    {
        throw new Exception('Não implementado');
    }

    public function enqueue(array $event): void
    {
        throw new Exception('Não implementado');
    }

    public function relay(): array
    {
        throw new Exception('Não implementado');
    }

    public function status(string $eventId): string
    {
        throw new Exception('Não implementado');
    }

    public function deadLetters(): array
    {
        throw new Exception('Não implementado');
    }

    public function stats(): array
    {
        throw new Exception('Não implementado');
    }
}

final class Inbox
{
    public function __construct(callable $handler)
    {
        throw new Exception('Não implementado');
    }

    public function receive(array $message): string
    {
        throw new Exception('Não implementado');
    }

    public function processedIds(): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class DuplicateEventError(ValueError):
    pass


class UnknownEventError(LookupError):
    pass


class OutboxRelay:
    def __init__(self, broker, options):
        self._broker = broker
        self._batch_size = options["batchSize"]
        self._max_attempts = options["maxAttempts"]
        self._records = []      # ordem de inclusão
        self._by_id = {}

    def enqueue(self, event):
        if event["id"] in self._by_id:
            raise DuplicateEventError(f"evento repetido: {event['id']}")
        record = {"event": event, "status": "PENDING", "attempts": 0}
        self._records.append(record)
        self._by_id[event["id"]] = record

    def relay(self):
        report = {"published": [], "failed": [], "skipped": []}
        blocked, attempted = set(), 0
        for record in self._records:
            if attempted == self._batch_size:
                break
            event = record["event"]
            aggregate = event["aggregateId"]
            if record["status"] == "DEAD":
                blocked.add(aggregate)
                continue
            if record["status"] != "PENDING":
                continue
            if aggregate in blocked:
                report["skipped"].append(event["id"])
                continue
            attempted += 1
            try:
                self._broker.publish(event["id"], event)
            except Exception:
                record["attempts"] += 1
                if record["attempts"] >= self._max_attempts:
                    record["status"] = "DEAD"
                report["failed"].append(event["id"])
                blocked.add(aggregate)
                continue
            record["status"] = "PUBLISHED"
            report["published"].append(event["id"])
        return report

    def status(self, event_id):
        if event_id not in self._by_id:
            raise UnknownEventError(f"evento desconhecido: {event_id}")
        return self._by_id[event_id]["status"]

    def dead_letters(self):
        return [r["event"]["id"] for r in self._records if r["status"] == "DEAD"]

    def stats(self):
        counts = {"pending": 0, "published": 0, "dead": 0}
        for record in self._records:
            counts[record["status"].lower()] += 1
        return counts


class Inbox:
    def __init__(self, handler):
        self._handler = handler
        self._processed = []
        self._seen = set()

    def receive(self, message):
        message_id = message["id"]
        if message_id in self._seen:
            return "DUPLICATE"
        try:
            self._handler(message["payload"])
        except Exception:
            return "FAILED"
        self._seen.add(message_id)
        self._processed.append(message_id)
        return "PROCESSED"

    def processed_ids(self):
        return list(self._processed)
`,
    javascript: `class DuplicateEventError extends Error {}
class UnknownEventError extends Error {}

class OutboxRelay {
  #broker;
  #batchSize;
  #maxAttempts;
  #records = []; // ordem de inclusão
  #byId = new Map();

  constructor(broker, { batchSize, maxAttempts }) {
    this.#broker = broker;
    this.#batchSize = batchSize;
    this.#maxAttempts = maxAttempts;
  }

  enqueue(event) {
    if (this.#byId.has(event.id)) throw new DuplicateEventError('evento repetido: ' + event.id);
    const record = { event, status: 'PENDING', attempts: 0 };
    this.#records.push(record);
    this.#byId.set(event.id, record);
  }

  relay() {
    const report = { published: [], failed: [], skipped: [] };
    const blocked = new Set();
    let attempted = 0;
    for (const record of this.#records) {
      if (attempted === this.#batchSize) break;
      const { event } = record;
      if (record.status === 'DEAD') {
        blocked.add(event.aggregateId);
        continue;
      }
      if (record.status !== 'PENDING') continue;
      if (blocked.has(event.aggregateId)) {
        report.skipped.push(event.id);
        continue;
      }
      attempted++;
      try {
        this.#broker.publish(event.id, event);
      } catch {
        record.attempts++;
        if (record.attempts >= this.#maxAttempts) record.status = 'DEAD';
        report.failed.push(event.id);
        blocked.add(event.aggregateId);
        continue;
      }
      record.status = 'PUBLISHED';
      report.published.push(event.id);
    }
    return report;
  }

  status(eventId) {
    const record = this.#byId.get(eventId);
    if (!record) throw new UnknownEventError('evento desconhecido: ' + eventId);
    return record.status;
  }

  deadLetters() {
    return this.#records.filter((r) => r.status === 'DEAD').map((r) => r.event.id);
  }

  stats() {
    const counts = { pending: 0, published: 0, dead: 0 };
    for (const record of this.#records) counts[record.status.toLowerCase()]++;
    return counts;
  }
}

class Inbox {
  #handler;
  #processed = [];
  #seen = new Set();

  constructor(handler) {
    this.#handler = handler;
  }

  receive(message) {
    if (this.#seen.has(message.id)) return 'DUPLICATE';
    try {
      this.#handler(message.payload);
    } catch {
      return 'FAILED';
    }
    this.#seen.add(message.id);
    this.#processed.push(message.id);
    return 'PROCESSED';
  }

  processedIds() {
    return [...this.#processed];
  }
}
`,
    php: `<?php

class DuplicateEventError extends InvalidArgumentException {}
class UnknownEventError extends OutOfBoundsException {}

final class OutboxRelay
{
    private int $batchSize;
    private int $maxAttempts;
    /** @var list<array{event: array, status: string, attempts: int}> */
    private array $records = [];
    /** @var array<string, int> posição de cada evento em $records */
    private array $positions = [];

    public function __construct(private object $broker, array $options)
    {
        $this->batchSize = $options['batchSize'];
        $this->maxAttempts = $options['maxAttempts'];
    }

    public function enqueue(array $event): void
    {
        if (array_key_exists($event['id'], $this->positions)) {
            throw new DuplicateEventError("evento repetido: {$event['id']}");
        }
        $this->positions[$event['id']] = count($this->records);
        $this->records[] = ['event' => $event, 'status' => 'PENDING', 'attempts' => 0];
    }

    public function relay(): array
    {
        $report = ['published' => [], 'failed' => [], 'skipped' => []];
        $blocked = [];
        $attempted = 0;
        foreach ($this->records as $index => $record) {
            if ($attempted === $this->batchSize) {
                break;
            }
            $event = $record['event'];
            $aggregate = $event['aggregateId'];
            if ($record['status'] === 'DEAD') {
                $blocked[$aggregate] = true;
                continue;
            }
            if ($record['status'] !== 'PENDING') {
                continue;
            }
            if (isset($blocked[$aggregate])) {
                $report['skipped'][] = $event['id'];
                continue;
            }
            $attempted++;
            try {
                $this->broker->publish($event['id'], $event);
            } catch (Throwable) {
                $this->records[$index]['attempts']++;
                if ($this->records[$index]['attempts'] >= $this->maxAttempts) {
                    $this->records[$index]['status'] = 'DEAD';
                }
                $report['failed'][] = $event['id'];
                $blocked[$aggregate] = true;
                continue;
            }
            $this->records[$index]['status'] = 'PUBLISHED';
            $report['published'][] = $event['id'];
        }
        return $report;
    }

    public function status(string $eventId): string
    {
        if (!array_key_exists($eventId, $this->positions)) {
            throw new UnknownEventError("evento desconhecido: {$eventId}");
        }
        return $this->records[$this->positions[$eventId]]['status'];
    }

    public function deadLetters(): array
    {
        $ids = [];
        foreach ($this->records as $record) {
            if ($record['status'] === 'DEAD') {
                $ids[] = $record['event']['id'];
            }
        }
        return $ids;
    }

    public function stats(): array
    {
        $counts = ['pending' => 0, 'published' => 0, 'dead' => 0];
        foreach ($this->records as $record) {
            $counts[strtolower($record['status'])]++;
        }
        return $counts;
    }
}

final class Inbox
{
    /** @var callable */
    private $handler;
    private array $processed = [];
    /** @var array<string, true> */
    private array $seen = [];

    public function __construct(callable $handler)
    {
        $this->handler = $handler;
    }

    public function receive(array $message): string
    {
        $id = $message['id'];
        if (isset($this->seen[$id])) {
            return 'DUPLICATE';
        }
        try {
            ($this->handler)($message['payload']);
        } catch (Throwable) {
            return 'FAILED';
        }
        $this->seen[$id] = true;
        $this->processed[] = $id;
        return 'PROCESSED';
    }

    public function processedIds(): array
    {
        return $this->processed;
    }
}
`,
  },
  solutionExplanation: `O problema de fundo é o **dual write**: gravar no banco e publicar no broker são duas operações em sistemas diferentes, e nenhuma ordem entre elas é segura sem uma transação que abranja os dois. O **outbox** transforma o problema em uma única escrita: o evento entra numa tabela do próprio banco, na mesma transação do pedido. Ou os dois existem, ou nenhum existe. O relay lê essa tabela e publica — e se morrer no meio, publica de novo na próxima rodada.

Isso dá entrega **pelo menos uma vez**, nunca "exatamente uma vez". Por isso o outro lado precisa do **inbox**: guardar os ids processados torna o consumidor idempotente, e o efeito final é "exatamente uma vez". O id só é marcado depois que o handler termina, para que uma falha permita a reentrega. Em produção, a marcação e o efeito do handler ficam na mesma transação local do consumidor.

O relay preserva a **ordem por agregado**: \`PedidoEnviado\` não pode ser publicado antes de \`PedidoPago\` do mesmo pedido, então uma falha bloqueia apenas os eventos daquele agregado e os demais seguem. Um evento que falha sempre (veneno) vira \`DEAD\` depois de algumas tentativas, para não consumir o lote para sempre — e continua bloqueando o seu agregado até alguém investigar.`,
  tests: [
    {
      name: 'Publica os eventos em ordem',
      hidden: false,
      steps: [
        relay([ok(null)]),
        ...enqueue(E1, E3, E2),
        round(['e1', 'e3', 'e2']),
        { spy: 'broker.publish', calls: [['e1', E1], ['e3', E3], ['e2', E2]] },
      ],
    },
    {
      name: 'Falha bloqueia só o mesmo agregado',
      hidden: false,
      steps: [relay([ok(null), fail('broker fora do ar'), ok(null)]), ...enqueue(E1, E2, E3, E4), round(['e1', 'e3'], ['e2'], ['e4'])],
    },
    {
      name: 'Inbox ignora mensagens repetidas',
      hidden: false,
      steps: [
        inbox([ok(null)]),
        receive('m1', { pedido: 'A' }, 'PROCESSED'),
        receive('m1', { pedido: 'A' }, 'DUPLICATE'),
        receive('m2', { pedido: 'B' }, 'PROCESSED'),
        { spy: 'handler', calls: [[{ pedido: 'A' }], [{ pedido: 'B' }]] },
      ],
    },
    {
      name: 'Próxima rodada publica o que falhou, na ordem',
      steps: [
        relay([ok(null), fail('broker fora do ar'), ok(null)]),
        ...enqueue(E1, E2, E3, E4),
        round(['e1', 'e3'], ['e2'], ['e4']),
        round(['e2', 'e4']),
        round([]),
        { spy: 'broker.publish', calls: [['e1', E1], ['e2', E2], ['e3', E3], ['e2', E2], ['e4', E4]] },
        { call: 'outbox.stats', expect: { pending: 0, published: 4, dead: 0 } },
      ],
    },
    {
      name: 'Evento veneno vira DEAD e bloqueia o agregado',
      steps: [
        relay({ map: { e2: fail('payload inválido') }, default: ok(null) }, 10, 2),
        ...enqueue(E1, E2, E3, E4),
        round(['e1', 'e3'], ['e2'], ['e4']),
        { call: 'outbox.status', args: ['e2'], expect: 'PENDING' },
        round([], ['e2'], ['e4']),
        { call: 'outbox.status', args: ['e2'], expect: 'DEAD' },
        round([], [], ['e4']),
        { call: 'outbox.deadLetters', expect: ['e2'] },
        { call: 'outbox.stats', expect: { pending: 1, published: 2, dead: 1 } },
      ],
    },
    {
      name: 'Tamanho do lote',
      steps: [
        relay([ok(null)], 2),
        ...enqueue(ev('a1', 'x1'), ev('a2', 'x2'), ev('a3', 'x3'), ev('a4', 'x4'), ev('a5', 'x5')),
        round(['a1', 'a2']),
        round(['a3', 'a4']),
        round(['a5']),
        round([]),
      ],
    },
    {
      name: 'Tentativas com falha contam no lote',
      steps: [
        relay([fail('fora'), ok(null)], 2),
        ...enqueue(ev('a1', 'x1'), ev('a2', 'x2'), ev('a3', 'x3')),
        round(['a2'], ['a1']),
        round(['a1', 'a3']),
      ],
    },
    {
      name: 'Erros de id',
      steps: [
        relay([ok(null)]),
        ...enqueue(E1),
        { call: 'outbox.enqueue', args: [E1], throws: 'DuplicateEventError' },
        { call: 'outbox.status', args: ['zzz'], throws: 'UnknownEventError' },
        { call: 'outbox.status', args: ['e1'], expect: 'PENDING' },
      ],
    },
    {
      name: 'Inbox não marca mensagem que falhou',
      steps: [
        inbox([fail('banco indisponível'), ok(null)]),
        receive('m1', { valor: 10 }, 'FAILED'),
        { call: 'inbox.processedIds', expect: [] },
        receive('m1', { valor: 10 }, 'PROCESSED'),
        receive('m1', { valor: 10 }, 'DUPLICATE'),
        { call: 'inbox.processedIds', expect: ['m1'] },
        { spy: 'handler', calls: [[{ valor: 10 }], [{ valor: 10 }]] },
      ],
    },
    {
      name: 'Sem eventos pendentes',
      steps: [
        relay([ok(null)]),
        round([]),
        { spy: 'broker.publish', calls: [] },
        { call: 'outbox.stats', expect: { pending: 0, published: 0, dead: 0 } },
        { call: 'outbox.deadLetters', expect: [] },
      ],
    },
    {
      name: 'Publicados não são republicados',
      steps: [
        relay([ok(null)]),
        ...enqueue(E1),
        round(['e1']),
        ...enqueue(E2),
        round(['e2']),
        { call: 'outbox.status', args: ['e1'], expect: 'PUBLISHED' },
        { spy: 'broker.publish', calls: [['e1', E1], ['e2', E2]] },
      ],
    },
    {
      name: 'Inbox em sequência longa com reentregas',
      steps: [
        inbox([ok(null)]),
        { call: 'inbox.receive', args: [{ id: 'msg-{i}', payload: { n: '$i' } }], expect: 'PROCESSED', repeat: 50 },
        { call: 'inbox.receive', args: [{ id: 'msg-{i}', payload: { n: '$i' } }], expect: 'DUPLICATE', repeat: 50 },
        { call: 'inbox.processedIds', expect: Array.from({ length: 50 }, (_, i) => 'msg-' + i) },
      ],
    },
    {
      name: 'Bloqueio por agregado com vários pedidos',
      steps: [
        relay({ map: { b1: fail('timeout') }, default: ok(null) }, 10, 5),
        ...enqueue(ev('a1', 'A'), ev('b1', 'B'), ev('a2', 'A'), ev('b2', 'B'), ev('c1', 'C'), ev('b3', 'B')),
        round(['a1', 'a2', 'c1'], ['b1'], ['b2', 'b3']),
        { call: 'outbox.stats', expect: { pending: 3, published: 3, dead: 0 } },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson42: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Estilos Distribuídos',
  summary: 'Monólito Modular vs. Microsserviços e Arquitetura Orientada a Eventos (EDA).',
  content: {
    introduction: `Dividir um sistema em serviços resolve problemas de **organização** (times independentes, deploys independentes, escala por parte) e cria problemas de **sistemas distribuídos**: a rede falha, mensagens chegam duplicadas ou fora de ordem, e não existe mais uma transação que garanta tudo ou nada.

Nesta aula você vai comparar o **monólito modular** com **microsserviços**, entender a **arquitetura orientada a eventos** e estudar os padrões que tornam a comunicação entre serviços confiável: **circuit breaker** contra falhas em cascata, **sagas** no lugar de transações distribuídas, e **outbox/inbox** para publicar e consumir eventos sem perder nem duplicar nada.`,
    sections: [
      {
        heading: 'Monólito modular vs. microsserviços',
        explanation: `Um **monólito modular** é uma única aplicação (um deploy, um processo) dividida em módulos com fronteiras rígidas: cada módulo tem sua API interna, seus dados e não acessa as tabelas dos outros. É o ponto de partida recomendado para a maioria dos produtos: chamadas entre módulos são chamadas de função (rápidas e transacionais), e refatorar uma fronteira é mudar código, não renegociar contratos de rede.

**Microsserviços** levam essas fronteiras para processos separados, cada um com seu banco. Ganham-se deploys e escala independentes e isolamento de falhas; paga-se com latência de rede, consistência eventual, observabilidade distribuída, versionamento de contratos e muito mais infraestrutura.

Sinais de que vale extrair um serviço: um módulo com necessidade de escala muito diferente (processamento de vídeo), times diferentes bloqueando os deploys uns dos outros, requisitos de isolamento (pagamentos com PCI) ou tecnologia diferente. Sinal de alerta: serviços que precisam ser publicados juntos ou que compartilham o mesmo banco — um **monólito distribuído**, com os custos dos dois mundos.`,
        realWorldExample: `O Shopify continua sendo um dos maiores monólitos Ruby do mundo, organizado em componentes com fronteiras verificadas por ferramentas automáticas. O time do Prime Video, por outro lado, publicou como juntou um sistema de monitoramento de vídeo feito em microsserviços em um único processo e reduziu o custo de infraestrutura em 90%.`,
      },
      {
        heading: 'Arquitetura orientada a eventos',
        explanation: `Em **EDA**, serviços publicam **eventos** — fatos que já aconteceram, no passado: \`PedidoPago\`, \`EstoqueReservado\` — e outros serviços reagem a eles. Quem publica não sabe quem consome, o que reduz o acoplamento: adicionar um serviço de fidelidade que dá pontos a cada \`PedidoPago\` não exige mudar o serviço de pedidos.

Dois estilos de coordenação:
- **Coreografia**: cada serviço reage a eventos e publica os seus. Simples para fluxos curtos; difícil de enxergar quando o fluxo cresce ("quem cancela o pedido se o pagamento falhar?").
- **Orquestração**: um orquestrador comanda os passos e decide o que fazer em cada falha. O fluxo fica explícito em um só lugar.

Cuidados inevitáveis: brokers entregam **pelo menos uma vez** (consumidores precisam ser idempotentes), a ordem só é garantida por partição/chave, e eventos são contratos públicos — evolua o esquema de forma compatível (só adicionar campos opcionais).`,
        realWorldExample: `Num marketplace, o evento \`PedidoPago\` é consumido por cinco serviços: logística, nota fiscal, e-mail, antifraude e fidelidade. Quando o time de dados quis calcular receita em tempo real, bastou criar um sexto consumidor, sem nenhum deploy no serviço de pedidos.`,
        codeExample: {
          python: `import json
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from uuid import uuid4


@dataclass(frozen=True)
class PedidoPago:
    pedido_id: str
    valor_centavos: int
    pago_em: str
    event_id: str
    versao: int = 1          # contrato do evento evolui de forma compatível


def publicar_pedido_pago(producer, pedido_id, valor_centavos):
    evento = PedidoPago(
        pedido_id=pedido_id,
        valor_centavos=valor_centavos,
        pago_em=datetime.now(timezone.utc).isoformat(),
        event_id=str(uuid4()),
    )
    # chave = pedido: eventos do mesmo pedido caem na mesma partição, em ordem
    producer.send("pedidos", key=pedido_id.encode(), value=json.dumps(asdict(evento)).encode())`,
          javascript: `import { Kafka } from 'kafkajs';

const kafka = new Kafka({ clientId: 'fidelidade', brokers: ['kafka:9092'] });
const consumer = kafka.consumer({ groupId: 'fidelidade' });

await consumer.connect();
await consumer.subscribe({ topic: 'pedidos' });
await consumer.run({
  eachMessage: async ({ message }) => {
    const evento = JSON.parse(message.value.toString());
    if (evento.type !== 'PedidoPago') return; // ignora o que não interessa
    // idempotente: o event_id vira chave única na tabela de pontos
    await db.query(
      'INSERT INTO pontos (event_id, cliente_id, pontos) VALUES ($1, $2, $3) ON CONFLICT (event_id) DO NOTHING',
      [evento.eventId, evento.clienteId, Math.floor(evento.valorCentavos / 100)],
    );
  },
});`,
          php: `<?php
// Consumidor idempotente com php-amqplib (RabbitMQ)
$channel->basic_consume('pedidos.pagos', '', false, false, false, false, function ($msg) use ($pdo) {
    $evento = json_decode($msg->getBody(), true, flags: JSON_THROW_ON_ERROR);

    $pdo->beginTransaction();
    $inserido = $pdo->prepare('INSERT INTO inbox (event_id) VALUES (?) ON CONFLICT DO NOTHING');
    $inserido->execute([$evento['eventId']]);
    if ($inserido->rowCount() === 1) {            // primeira vez que vemos este evento
        $pdo->prepare('UPDATE clientes SET pontos = pontos + ? WHERE id = ?')
            ->execute([intdiv($evento['valorCentavos'], 100), $evento['clienteId']]);
    }
    $pdo->commit();

    $msg->ack();                                  // só confirma depois de gravar
});`,
        },
      },
      {
        heading: 'Resiliência: timeouts, retries e circuit breaker',
        explanation: `Em um sistema distribuído, a pergunta não é **se** uma dependência vai falhar, mas **como** o seu serviço se comporta quando ela falhar. As defesas se complementam:

- **Timeout** em toda chamada de rede. Sem ele, uma dependência lenta prende threads e conexões até esgotá-las.
- **Retry com backoff exponencial e jitter** para falhas transitórias, só em operações idempotentes. Sem jitter, milhares de clientes tentam de novo no mesmo instante e derrubam o serviço que estava voltando.
- **Circuit breaker**: depois de falhas seguidas, para de chamar por um tempo e falha rápido; depois testa com poucas chamadas antes de voltar ao normal.
- **Bulkhead**: pools separados por dependência, para que uma lenta não consuma todos os recursos.
- **Fallback**: resposta degradada aceitável (frete estimado, recomendações genéricas, dados do cache).`,
        realWorldExample: `A Netflix popularizou o circuit breaker com o Hystrix: quando o serviço de recomendações personalizadas falha, a página inicial mostra uma lista genérica de títulos populares em vez de um erro. O usuário quase não percebe, e o serviço com problema não é martelado enquanto se recupera.`,
        diagramSvg: circuitBreakerDiagram,
        codeExample: {
          python: `import random
import time

import httpx


def com_retry(fn, tentativas=4, base=0.2, teto=5.0):
    """Backoff exponencial com jitter completo, só para erros transitórios."""
    for tentativa in range(tentativas):
        try:
            return fn()
        except (httpx.TimeoutException, httpx.ConnectError):
            if tentativa == tentativas - 1:
                raise
            espera = random.uniform(0, min(teto, base * 2 ** tentativa))
            time.sleep(espera)


def cotar_frete(cep):
    # timeout explícito: nunca espere para sempre por uma dependência
    return com_retry(lambda: httpx.get(f"https://frete.internal/cotacao/{cep}", timeout=2.0).json())`,
          javascript: `import CircuitBreaker from 'opossum';

async function cotarFrete(cep) {
  const res = await fetch('https://frete.internal/cotacao/' + cep, { signal: AbortSignal.timeout(2000) });
  if (!res.ok) throw new Error('frete respondeu ' + res.status);
  return res.json();
}

const breaker = new CircuitBreaker(cotarFrete, {
  errorThresholdPercentage: 50, // abre com 50% de erro na janela
  resetTimeout: 10_000,          // tenta de novo depois de 10 s
});
breaker.fallback(() => ({ valor: null, mensagem: 'Frete calculado no pagamento' }));
breaker.on('open', () => metrics.increment('circuit.frete.open'));

const cotacao = await breaker.fire('01310-100');`,
          php: `<?php
// Retry com backoff e jitter usando o cliente HTTP do Symfony
use Symfony\\Component\\HttpClient\\HttpClient;
use Symfony\\Component\\HttpClient\\RetryableHttpClient;
use Symfony\\Component\\HttpClient\\Retry\\GenericRetryStrategy;

$client = new RetryableHttpClient(
    HttpClient::create(['timeout' => 2.0]),
    new GenericRetryStrategy(
        statusCodes: [429, 502, 503, 504],
        delayMs: 200,
        multiplier: 2.0,
        maxDelayMs: 5000,
        jitter: 0.3,
    ),
    maxRetries: 3,
);

$cotacao = $client->request('GET', 'https://frete.internal/cotacao/01310-100')->toArray();`,
        },
      },
      {
        heading: 'Sagas: transações que atravessam serviços',
        explanation: `Quando um fluxo de negócio envolve vários serviços, cada um com seu banco, não dá para usar uma transação ACID. Two-phase commit existe, mas trava recursos e não combina com brokers e APIs HTTP. A alternativa é a **saga**: uma sequência de transações locais em que cada passo tem uma **compensação** — uma ação de negócio que desfaz o efeito (estornar, liberar, cancelar).

Regras práticas:
- Compensações rodam em **ordem reversa** e precisam ser **idempotentes** (podem ser repetidas com segurança).
- Coloque por último os passos que não podem ser desfeitos (enviar e-mail, despachar o caminhão): o **pivô** da saga.
- O estado da saga é persistido a cada passo, para que o orquestrador retome de onde parou depois de um reinício.
- Compensações que falham vão para uma fila de tratamento e geram alerta: não existe rollback mágico.
- Durante a saga, outros podem ver estados intermediários (estoque reservado, pagamento pendente). Modele isso explicitamente com estados como \`PENDENTE\`.`,
        realWorldExample: `Uma agência de viagens online reserva voo, hotel e carro em fornecedores diferentes. Se o carro não estiver disponível, o orquestrador cancela o hotel e depois o voo, e o cliente recebe uma mensagem clara em vez de uma viagem pela metade.`,
        diagramSvg: sagaDiagram,
      },
      {
        heading: 'Outbox e inbox: mensageria confiável',
        explanation: `Gravar no banco e publicar uma mensagem são duas operações que podem falhar separadamente — o problema do **dual write**. O padrão **transactional outbox** resolve gravando o evento em uma tabela \`outbox\` **na mesma transação** da mudança de estado. Um processo relay (ou o CDC, como o Debezium lendo o log do banco) publica os eventos pendentes e marca como publicados.

A garantia resultante é **pelo menos uma vez**: se o relay cair depois de publicar e antes de marcar, o evento sai de novo. Do lado consumidor, o **inbox** (uma tabela de ids processados, gravada na mesma transação do efeito) descarta duplicatas. Juntos, entregam o efeito de **exatamente uma vez**.

Detalhes que importam: publique respeitando a **ordem por agregado** (use o id do agregado como chave de partição), limite tentativas de eventos que sempre falham (dead letter) e limpe periodicamente as linhas antigas das duas tabelas.`,
        realWorldExample: `Uma fintech perdia cerca de 0,01% das notificações de transferência por causa de reinícios entre o commit e a publicação no Kafka. Depois do outbox lido via Debezium, a perda foi a zero, e o inbox nos consumidores eliminou os e-mails duplicados que apareciam a cada rebalanceamento do Kafka.`,
        codeExample: {
          python: `# Gravação atômica do pedido e do evento (SQLAlchemy)
import json
from uuid import uuid4

from sqlalchemy import text


def pagar_pedido(session, pedido_id):
    with session.begin():                     # uma única transação
        session.execute(
            text("UPDATE pedidos SET status = 'PAGO' WHERE id = :id"),
            {"id": pedido_id},
        )
        session.execute(
            text("INSERT INTO outbox (id, aggregate_id, type, payload) VALUES (:id, :agg, :type, :payload)"),
            {
                "id": str(uuid4()),
                "agg": pedido_id,
                "type": "PedidoPago",
                "payload": json.dumps({"pedidoId": pedido_id}),
            },
        )
    # o relay publica depois; se o processo morrer aqui, o evento continua salvo`,
          javascript: `// Relay do outbox: lê pendentes em lote, publica e marca (PostgreSQL + Kafka)
async function relayOutbox() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      "SELECT * FROM outbox WHERE status = 'PENDING' ORDER BY created_at LIMIT 100 FOR UPDATE SKIP LOCKED",
    );
    for (const evento of rows) {
      await producer.send({
        topic: 'pedidos',
        messages: [{ key: evento.aggregate_id, value: JSON.stringify(evento), headers: { 'event-id': evento.id } }],
      });
      await client.query("UPDATE outbox SET status = 'PUBLISHED', published_at = now() WHERE id = $1", [evento.id]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK'); // eventos voltam a ficar pendentes
    throw error;
  } finally {
    client.release();
  }
}`,
          php: `<?php
// Laravel: pedido e evento na mesma transação
DB::transaction(function () use ($pedido) {
    $pedido->update(['status' => 'PAGO']);

    DB::table('outbox')->insert([
        'id' => (string) Str::uuid(),
        'aggregate_id' => $pedido->id,
        'type' => 'PedidoPago',
        'payload' => json_encode(['pedidoId' => $pedido->id, 'valor' => $pedido->total]),
        'status' => 'PENDING',
        'created_at' => now(),
    ]);
});
// Um comando agendado (php artisan outbox:relay) publica os pendentes no broker.`,
        },
      },
    ],
    keyTakeaways: [
      'Comece com um monólito modular de fronteiras rígidas; extraia serviços quando houver um motivo concreto.',
      'Eventos descrevem fatos passados e desacoplam produtores de consumidores; consumidores precisam ser idempotentes.',
      'Timeouts, retries com jitter e circuit breakers impedem que a falha de uma dependência derrube o sistema todo.',
      'Sagas substituem transações distribuídas por compensações em ordem reversa.',
      'Outbox resolve o dual write; inbox elimina duplicatas: juntos, entregam efeito de exatamente uma vez.',
    ],
  },
  exercises: [ex421, ex422, ex423],
};
