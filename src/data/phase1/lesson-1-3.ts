import { defineExercise } from '../../harness/build';
import { fail, ok, spy, type Json, type TestCase } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { testPyramidDiagram } from '../diagrams';

const LESSON = 'l1-3';
const PHASE = 'phase-1';

/* ------------------------------------------------------------------ */
/* 1.3.1 — Mini test runner                                            */
/* ------------------------------------------------------------------ */

const ex131 = defineExercise({
  id: 'ex-1-3-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Mini test runner com motor de asserções',
  difficulty: 'Intermediário',
  description: `Para entender de verdade o Jest, o Pytest e o Pest, construa o coração deles: um **motor de asserções** e um **runner** que executa testes isoladamente.

**\`expect(value)\`** devolve um objeto com matchers. Cada matcher devolve \`true\` quando passa e lança \`AssertionFailedError\` quando falha:
- \`toBe(expected)\` — igualdade estrita: mesmo tipo e mesmo valor (\`true\` não é \`1\`, \`'5'\` não é \`5\`).
- \`toEqual(expected)\` — igualdade profunda: listas na mesma ordem, objetos/dicionários com as mesmas chaves (ordem das chaves não importa), mesma regra de tipos do \`toBe\` nas folhas.
- \`toThrow(fragment?)\` — \`value\` é uma função; chama-a sem argumentos e passa se ela lançar. Com \`fragment\`, a mensagem do erro precisa contê-lo.
- \`toBeGreaterThan(n)\` — \`value > n\`.
- \`toContain(item)\` — lista contém um elemento igual a \`item\` (igualdade profunda) ou texto contém o trecho.

**\`TestRunner\`**
- \`test(name, fn)\` registra um teste; \`beforeEach(fn)\` registra um gancho executado antes de **cada** teste.
- \`run()\` executa na ordem de registro e devolve \`{ total, passed, failed, results: [{ name, passed, error }] }\`, onde \`error\` é a mensagem da exceção ou \`null\`.
- Se o \`beforeEach\` lançar, o teste conta como falho com aquela mensagem e a função do teste **não** é chamada.`,
  examples: [
    { input: "expect({ a: 1, b: [1, 2] }).toEqual({ b: [1, 2], a: 1 })", output: 'true' },
    { input: "expect(5).toBe('5')", output: 'lança AssertionFailedError' },
    {
      input: "runner.test('soma', ok); runner.test('falha', lançaErro); runner.run()",
      output: "{ total: 2, passed: 1, failed: 1, results: [...] }",
    },
  ],
  constraints: ['Não use bibliotecas de teste da linguagem.', 'Um teste com erro nunca interrompe os seguintes.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class AssertionFailedError(Exception):
    pass


class Expectation:
    def __init__(self, value):
        self._value = value

    def to_be(self, expected):
        raise NotImplementedError

    def to_equal(self, expected):
        raise NotImplementedError

    def to_throw(self, fragment=None):
        raise NotImplementedError

    def to_be_greater_than(self, n):
        raise NotImplementedError

    def to_contain(self, item):
        raise NotImplementedError


def expect(value):
    return Expectation(value)


class TestRunner:
    def test(self, name, fn):
        raise NotImplementedError

    def before_each(self, fn):
        raise NotImplementedError

    def run(self):
        raise NotImplementedError
`,
    javascript: `class AssertionFailedError extends Error {}

class Expectation {
  constructor(value) {
    this.value = value;
  }

  toBe(expected) {}

  toEqual(expected) {}

  toThrow(fragment) {}

  toBeGreaterThan(n) {}

  toContain(item) {}
}

function expect(value) {
  return new Expectation(value);
}

class TestRunner {
  test(name, fn) {}

  beforeEach(fn) {}

  run() {}
}
`,
    php: `<?php

class AssertionFailedError extends Exception {}

class Expectation
{
    public function __construct(private mixed $value) {}

    public function toBe(mixed $expected): bool
    {
        throw new Exception('Não implementado');
    }

    public function toEqual(mixed $expected): bool
    {
        throw new Exception('Não implementado');
    }

    public function toThrow(?string $fragment = null): bool
    {
        throw new Exception('Não implementado');
    }

    public function toBeGreaterThan(int|float $n): bool
    {
        throw new Exception('Não implementado');
    }

    public function toContain(mixed $item): bool
    {
        throw new Exception('Não implementado');
    }
}

function expect(mixed $value): Expectation
{
    return new Expectation($value);
}

class TestRunner
{
    public function test(string $name, callable $fn): void
    {
        throw new Exception('Não implementado');
    }

    public function beforeEach(callable $fn): void
    {
        throw new Exception('Não implementado');
    }

    public function run(): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class AssertionFailedError(Exception):
    pass


def _same(a, b):
    """Igualdade estrita: bool não se mistura com número."""
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return a == b
    return type(a) is type(b) and a == b


def _deep_equal(a, b):
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(_deep_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_deep_equal(a[k], b[k]) for k in a)
    if isinstance(a, (list, dict)) or isinstance(b, (list, dict)):
        return False
    return _same(a, b)


class Expectation:
    def __init__(self, value):
        self._value = value

    def _check(self, condition, message):
        if not condition:
            raise AssertionFailedError(message)
        return True

    def to_be(self, expected):
        return self._check(_same(self._value, expected), f"esperado {expected!r}, recebido {self._value!r}")

    def to_equal(self, expected):
        return self._check(_deep_equal(self._value, expected), f"esperado {expected!r}, recebido {self._value!r}")

    def to_throw(self, fragment=None):
        try:
            self._value()
        except Exception as err:
            if fragment is None or fragment in str(err):
                return True
            raise AssertionFailedError(f"mensagem {str(err)!r} não contém {fragment!r}")
        raise AssertionFailedError("a função deveria ter lançado um erro")

    def to_be_greater_than(self, n):
        return self._check(self._value > n, f"esperado > {n}, recebido {self._value!r}")

    def to_contain(self, item):
        if isinstance(self._value, str):
            return self._check(item in self._value, f"{self._value!r} não contém {item!r}")
        return self._check(any(_deep_equal(x, item) for x in self._value), f"lista não contém {item!r}")


def expect(value):
    return Expectation(value)


class TestRunner:
    def __init__(self):
        self._tests = []
        self._hooks = []

    def test(self, name, fn):
        self._tests.append((name, fn))

    def before_each(self, fn):
        self._hooks.append(fn)

    def run(self):
        results = []
        for name, fn in self._tests:
            try:
                for hook in self._hooks:
                    hook()
                fn()
                results.append({"name": name, "passed": True, "error": None})
            except Exception as err:
                results.append({"name": name, "passed": False, "error": str(err)})
        passed = sum(1 for r in results if r["passed"])
        return {"total": len(results), "passed": passed, "failed": len(results) - passed, "results": results}
`,
    javascript: `class AssertionFailedError extends Error {}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function deepEqual(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
  }
  return Object.is(a, b);
}

const show = (v) => JSON.stringify(v);

class Expectation {
  constructor(value) {
    this.value = value;
  }

  #check(condition, message) {
    if (!condition) throw new AssertionFailedError(message);
    return true;
  }

  toBe(expected) {
    return this.#check(Object.is(this.value, expected), \`esperado \${show(expected)}, recebido \${show(this.value)}\`);
  }

  toEqual(expected) {
    return this.#check(deepEqual(this.value, expected), \`esperado \${show(expected)}, recebido \${show(this.value)}\`);
  }

  toThrow(fragment) {
    try {
      this.value();
    } catch (err) {
      const message = String(err?.message ?? err);
      if (fragment === undefined || fragment === null || message.includes(fragment)) return true;
      throw new AssertionFailedError(\`mensagem "\${message}" não contém "\${fragment}"\`);
    }
    throw new AssertionFailedError('a função deveria ter lançado um erro');
  }

  toBeGreaterThan(n) {
    return this.#check(this.value > n, \`esperado > \${n}, recebido \${show(this.value)}\`);
  }

  toContain(item) {
    if (typeof this.value === 'string') return this.#check(this.value.includes(item), \`"\${this.value}" não contém "\${item}"\`);
    return this.#check(this.value.some((x) => deepEqual(x, item)), \`lista não contém \${show(item)}\`);
  }
}

function expect(value) {
  return new Expectation(value);
}

class TestRunner {
  #tests = [];
  #hooks = [];

  test(name, fn) {
    this.#tests.push({ name, fn });
  }

  beforeEach(fn) {
    this.#hooks.push(fn);
  }

  run() {
    const results = this.#tests.map(({ name, fn }) => {
      try {
        for (const hook of this.#hooks) hook();
        fn();
        return { name, passed: true, error: null };
      } catch (err) {
        return { name, passed: false, error: String(err?.message ?? err) };
      }
    });
    const passed = results.filter((r) => r.passed).length;
    return { total: results.length, passed, failed: results.length - passed, results };
  }
}
`,
    php: `<?php

class AssertionFailedError extends Exception {}

function deepEqual(mixed $a, mixed $b): bool
{
    if (is_array($a) && is_array($b)) {
        if (count($a) !== count($b) || array_is_list($a) !== array_is_list($b)) {
            return false;
        }
        foreach ($a as $k => $v) {
            if (!array_key_exists($k, $b) || !deepEqual($v, $b[$k])) {
                return false;
            }
        }
        return true;
    }
    return $a === $b;
}

final class Expectation
{
    public function __construct(private mixed $value) {}

    private function check(bool $condition, string $message): bool
    {
        if (!$condition) {
            throw new AssertionFailedError($message);
        }
        return true;
    }

    private static function show(mixed $v): string
    {
        return json_encode($v, JSON_UNESCAPED_UNICODE);
    }

    public function toBe(mixed $expected): bool
    {
        return $this->check($this->value === $expected, 'esperado ' . self::show($expected) . ', recebido ' . self::show($this->value));
    }

    public function toEqual(mixed $expected): bool
    {
        return $this->check(deepEqual($this->value, $expected), 'esperado ' . self::show($expected) . ', recebido ' . self::show($this->value));
    }

    public function toThrow(?string $fragment = null): bool
    {
        try {
            ($this->value)();
        } catch (Throwable $e) {
            if ($fragment === null || str_contains($e->getMessage(), $fragment)) {
                return true;
            }
            throw new AssertionFailedError("mensagem \\"{$e->getMessage()}\\" não contém \\"{$fragment}\\"");
        }
        throw new AssertionFailedError('a função deveria ter lançado um erro');
    }

    public function toBeGreaterThan(int|float $n): bool
    {
        return $this->check($this->value > $n, "esperado > {$n}, recebido " . self::show($this->value));
    }

    public function toContain(mixed $item): bool
    {
        if (is_string($this->value)) {
            return $this->check(str_contains($this->value, $item), "\\"{$this->value}\\" não contém \\"{$item}\\"");
        }
        foreach ($this->value as $x) {
            if (deepEqual($x, $item)) {
                return true;
            }
        }
        return $this->check(false, 'lista não contém ' . self::show($item));
    }
}

function expect(mixed $value): Expectation
{
    return new Expectation($value);
}

final class TestRunner
{
    private array $tests = [];
    private array $hooks = [];

    public function test(string $name, callable $fn): void
    {
        $this->tests[] = [$name, $fn];
    }

    public function beforeEach(callable $fn): void
    {
        $this->hooks[] = $fn;
    }

    public function run(): array
    {
        $results = [];
        foreach ($this->tests as [$name, $fn]) {
            try {
                foreach ($this->hooks as $hook) {
                    $hook();
                }
                $fn();
                $results[] = ['name' => $name, 'passed' => true, 'error' => null];
            } catch (Throwable $e) {
                $results[] = ['name' => $name, 'passed' => false, 'error' => $e->getMessage()];
            }
        }
        $passed = count(array_filter($results, fn ($r) => $r['passed']));
        return ['total' => count($results), 'passed' => $passed, 'failed' => count($results) - $passed, 'results' => $results];
    }
}
`,
  },
  solutionExplanation: `Toda asserção segue o mesmo molde: **avalie uma condição e, se falhar, lance um erro com uma mensagem útil** ("esperado X, recebido Y"). É exatamente isso que frameworks reais fazem — o runner só sabe que um teste falhou porque uma exceção escapou dele.

A igualdade profunda é recursiva: listas comparam posição a posição, dicionários comparam o conjunto de chaves e depois cada valor, e as folhas usam a mesma regra estrita do \`toBe\` (por isso \`true\` nunca é igual a \`1\`). O runner envolve **gancho + teste** num único \`try\`: uma falha no \`beforeEach\` reprova aquele teste sem executar o corpo, e o laço continua para os próximos — isolamento é a propriedade mais importante de um runner.`,
  tests: [
    { name: 'toBe com valores iguais', hidden: false, steps: [{ call: 'expect', args: [5], as: 'e' }, { call: 'e.toBe', args: [5], expect: true }] },
    { name: 'toBe distingue número e texto', hidden: false, steps: [{ call: 'expect', args: [5], as: 'e' }, { call: 'e.toBe', args: ['5'], throws: 'AssertionFailedError' }] },
    {
      name: 'Runner reporta sucesso e falha',
      hidden: false,
      steps: [
        { new: 'TestRunner', as: 'r' },
        { call: 'r.test', args: ['soma', spy('t1')] },
        { call: 'r.test', args: ['falha', spy('t2', [fail('esperado 3, recebido 4')])] },
        {
          call: 'r.run',
          expect: {
            total: 2,
            passed: 1,
            failed: 1,
            results: [
              { name: 'soma', passed: true, error: null },
              { name: 'falha', passed: false, error: 'esperado 3, recebido 4' },
            ],
          },
        },
      ],
    },
    {
      name: 'toEqual ignora a ordem das chaves',
      steps: [{ call: 'expect', args: [{ a: 1, b: [1, 2] }], as: 'e' }, { call: 'e.toEqual', args: [{ b: [1, 2], a: 1 }], expect: true }],
    },
    { name: 'toEqual respeita a ordem das listas', steps: [{ call: 'expect', args: [[1, 2]], as: 'e' }, { call: 'e.toEqual', args: [[2, 1]], throws: 'AssertionFailedError' }] },
    { name: 'toBe não confunde true com 1', steps: [{ call: 'expect', args: [true], as: 'e' }, { call: 'e.toBe', args: [1], throws: 'AssertionFailedError' }] },
    {
      name: 'toEqual detecta diferença aninhada',
      steps: [
        { call: 'expect', args: [{ user: { name: 'Ana', roles: ['admin'] } }], as: 'e' },
        { call: 'e.toEqual', args: [{ user: { name: 'Ana', roles: ['editor'] } }], throws: 'AssertionFailedError' },
      ],
    },
    {
      name: 'toThrow com função que lança e que não lança',
      steps: [
        { call: 'expect', args: [spy('boom', [fail('erro')])], as: 'e1' },
        { call: 'e1.toThrow', expect: true },
        { call: 'expect', args: [spy('calm', [ok(1)])], as: 'e2' },
        { call: 'e2.toThrow', throws: 'AssertionFailedError' },
      ],
    },
    {
      name: 'toThrow verifica trecho da mensagem',
      steps: [
        { call: 'expect', args: [spy('f', [fail('sem estoque para SKU-9')])], as: 'e' },
        { call: 'e.toThrow', args: ['estoque'], expect: true },
        { call: 'e.toThrow', args: ['pagamento'], throws: 'AssertionFailedError' },
      ],
    },
    {
      name: 'toBeGreaterThan',
      steps: [
        { call: 'expect', args: [10], as: 'a' },
        { call: 'a.toBeGreaterThan', args: [3], expect: true },
        { call: 'expect', args: [3], as: 'b' },
        { call: 'b.toBeGreaterThan', args: [3], throws: 'AssertionFailedError' },
      ],
    },
    {
      name: 'toContain em listas e textos',
      steps: [
        { call: 'expect', args: [[{ id: 1 }, { id: 2 }]], as: 'l' },
        { call: 'l.toContain', args: [{ id: 2 }], expect: true },
        { call: 'l.toContain', args: [{ id: 3 }], throws: 'AssertionFailedError' },
        { call: 'expect', args: ['pedido aprovado'], as: 's' },
        { call: 's.toContain', args: ['aprovado'], expect: true },
      ],
    },
    {
      name: 'beforeEach roda antes de cada teste',
      steps: [
        { new: 'TestRunner', as: 'r' },
        { call: 'r.beforeEach', args: [spy('setup')] },
        { call: 'r.test', args: ['um', spy('t1')] },
        { call: 'r.test', args: ['dois', spy('t2')] },
        { call: 'r.run' },
        { log: ['setup', 't1', 'setup', 't2'] },
      ],
    },
    {
      name: 'Falha no beforeEach reprova sem executar o teste',
      steps: [
        { new: 'TestRunner', as: 'r' },
        { call: 'r.beforeEach', args: [spy('setup', [fail('banco indisponível')])] },
        { call: 'r.test', args: ['consulta', spy('t1')] },
        { call: 'r.run', expect: { total: 1, passed: 0, failed: 1, results: [{ name: 'consulta', passed: false, error: 'banco indisponível' }] } },
        { spy: 't1', calls: [] },
      ],
    },
    { name: 'Runner vazio', steps: [{ new: 'TestRunner', as: 'r' }, { call: 'r.run', expect: { total: 0, passed: 0, failed: 0, results: [] } }] },
    {
      name: 'Erro em um teste não interrompe os seguintes',
      steps: [
        { new: 'TestRunner', as: 'r' },
        { call: 'r.test', args: ['a', spy('t1', [fail('x')])] },
        { call: 'r.test', args: ['b', spy('t2', [fail('y')])] },
        { call: 'r.test', args: ['c', spy('t3')] },
        {
          call: 'r.run',
          expect: {
            total: 3,
            passed: 1,
            failed: 2,
            results: [
              { name: 'a', passed: false, error: 'x' },
              { name: 'b', passed: false, error: 'y' },
              { name: 'c', passed: true, error: null },
            ],
          },
        },
      ],
    },
    { name: 'null é igual a null', steps: [{ call: 'expect', args: [null], as: 'e' }, { call: 'e.toBe', args: [null], expect: true }, { call: 'e.toEqual', args: [null], expect: true }] },
  ],
});

/* ------------------------------------------------------------------ */
/* 1.3.2 — Test doubles: Spy e Stub                                    */
/* ------------------------------------------------------------------ */

const ex132 = defineExercise({
  id: 'ex-1-3-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Test doubles: Spy e Stub do zero',
  difficulty: 'Essencial',
  description: `Testar um serviço que envia e-mails não pode enviar e-mails de verdade. Você precisa de **dublês de teste**: objetos que se passam pela dependência real e permitem **controlar respostas** (stub) e **verificar chamadas** (spy).

**\`Spy\`**
- \`call(...args)\` registra os argumentos e devolve o valor configurado (\`null\` por padrão).
- \`returns(value)\` configura o retorno; \`throws(message)\` faz \`call\` lançar um erro com essa mensagem (a chamada **ainda é registrada**). A última configuração vence.
- \`callCount()\`, \`calls()\` (lista com os argumentos de cada chamada), \`calledWith(...args)\` (alguma chamada teve exatamente esses argumentos).
- \`nthCall(n)\` devolve os argumentos da n-ésima chamada (começa em 1); fora do intervalo lança \`CallNotFoundError\`.
- \`reset()\` apaga o histórico, mas mantém a configuração.

**\`Stub\`**
- \`when(arg, value)\` define a resposta para um argumento (redefinir sobrescreve).
- \`otherwise(value)\` define a resposta padrão (inicialmente \`null\`).
- \`call(arg)\` devolve a resposta configurada.`,
  examples: [
    { input: "s.call('a', 1); s.call('b'); s.calls()", output: "[['a', 1], ['b']]" },
    { input: "stub.when('USD', 520); stub.call('USD')", output: '520' },
  ],
  constraints: ['calledWith compara argumentos com igualdade profunda.', 'Até 20.000 chamadas por spy.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class CallNotFoundError(IndexError):
    pass


class Spy:
    def call(self, *args):
        raise NotImplementedError

    def returns(self, value):
        raise NotImplementedError

    def throws(self, message):
        raise NotImplementedError

    def call_count(self):
        raise NotImplementedError

    def calls(self):
        raise NotImplementedError

    def called_with(self, *args):
        raise NotImplementedError

    def nth_call(self, n):
        raise NotImplementedError

    def reset(self):
        raise NotImplementedError


class Stub:
    def when(self, arg, value):
        raise NotImplementedError

    def otherwise(self, value):
        raise NotImplementedError

    def call(self, arg):
        raise NotImplementedError
`,
    javascript: `class CallNotFoundError extends Error {}

class Spy {
  call(...args) {}

  returns(value) {}

  throws(message) {}

  callCount() {}

  calls() {}

  calledWith(...args) {}

  nthCall(n) {}

  reset() {}
}

class Stub {
  when(arg, value) {}

  otherwise(value) {}

  call(arg) {}
}
`,
    php: `<?php

class CallNotFoundError extends OutOfRangeException {}

class Spy
{
    public function call(mixed ...$args): mixed
    {
        throw new Exception('Não implementado');
    }

    public function returns(mixed $value): void {}

    public function throws(string $message): void {}

    public function callCount(): int
    {
        throw new Exception('Não implementado');
    }

    public function calls(): array
    {
        throw new Exception('Não implementado');
    }

    public function calledWith(mixed ...$args): bool
    {
        throw new Exception('Não implementado');
    }

    public function nthCall(int $n): array
    {
        throw new Exception('Não implementado');
    }

    public function reset(): void {}
}

class Stub
{
    public function when(mixed $arg, mixed $value): void {}

    public function otherwise(mixed $value): void {}

    public function call(mixed $arg): mixed
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class CallNotFoundError(IndexError):
    pass


class Spy:
    def __init__(self):
        self._calls = []
        self._behavior = ("return", None)

    def call(self, *args):
        self._calls.append(list(args))
        kind, value = self._behavior
        if kind == "throw":
            raise RuntimeError(value)
        return value

    def returns(self, value):
        self._behavior = ("return", value)

    def throws(self, message):
        self._behavior = ("throw", message)

    def call_count(self):
        return len(self._calls)

    def calls(self):
        return [list(c) for c in self._calls]

    def called_with(self, *args):
        return list(args) in self._calls

    def nth_call(self, n):
        if not 1 <= n <= len(self._calls):
            raise CallNotFoundError(f"chamada {n} não existe (total: {len(self._calls)})")
        return list(self._calls[n - 1])

    def reset(self):
        self._calls.clear()


class Stub:
    def __init__(self):
        self._answers = []
        self._default = None

    def when(self, arg, value):
        self._answers = [(a, v) for a, v in self._answers if a != arg]
        self._answers.append((arg, value))

    def otherwise(self, value):
        self._default = value

    def call(self, arg):
        for a, v in self._answers:
            if a == arg:
                return v
        return self._default
`,
    javascript: `class CallNotFoundError extends Error {}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

class Spy {
  #calls = [];
  #behavior = { kind: 'return', value: null };

  call(...args) {
    this.#calls.push(args);
    if (this.#behavior.kind === 'throw') throw new Error(this.#behavior.value);
    return this.#behavior.value;
  }

  returns(value) {
    this.#behavior = { kind: 'return', value };
  }

  throws(message) {
    this.#behavior = { kind: 'throw', value: message };
  }

  callCount() {
    return this.#calls.length;
  }

  calls() {
    return this.#calls.map((c) => [...c]);
  }

  calledWith(...args) {
    return this.#calls.some((c) => same(c, args));
  }

  nthCall(n) {
    if (!(n >= 1 && n <= this.#calls.length)) {
      throw new CallNotFoundError(\`chamada \${n} não existe (total: \${this.#calls.length})\`);
    }
    return [...this.#calls[n - 1]];
  }

  reset() {
    this.#calls = [];
  }
}

class Stub {
  #answers = new Map();
  #default = null;

  when(arg, value) {
    this.#answers.set(JSON.stringify(arg), value);
  }

  otherwise(value) {
    this.#default = value;
  }

  call(arg) {
    const key = JSON.stringify(arg);
    return this.#answers.has(key) ? this.#answers.get(key) : this.#default;
  }
}
`,
    php: `<?php

class CallNotFoundError extends OutOfRangeException {}

final class Spy
{
    private array $calls = [];
    private array $behavior = ['return', null];

    public function call(mixed ...$args): mixed
    {
        $this->calls[] = $args;
        [$kind, $value] = $this->behavior;
        if ($kind === 'throw') {
            throw new RuntimeException($value);
        }
        return $value;
    }

    public function returns(mixed $value): void
    {
        $this->behavior = ['return', $value];
    }

    public function throws(string $message): void
    {
        $this->behavior = ['throw', $message];
    }

    public function callCount(): int
    {
        return count($this->calls);
    }

    public function calls(): array
    {
        return $this->calls;
    }

    public function calledWith(mixed ...$args): bool
    {
        return in_array($args, $this->calls, true);
    }

    public function nthCall(int $n): array
    {
        if ($n < 1 || $n > count($this->calls)) {
            throw new CallNotFoundError("chamada {$n} não existe (total: " . count($this->calls) . ')');
        }
        return $this->calls[$n - 1];
    }

    public function reset(): void
    {
        $this->calls = [];
    }
}

final class Stub
{
    private array $answers = [];
    private mixed $default = null;

    public function when(mixed $arg, mixed $value): void
    {
        $this->answers[json_encode($arg)] = $value;
    }

    public function otherwise(mixed $value): void
    {
        $this->default = $value;
    }

    public function call(mixed $arg): mixed
    {
        $key = json_encode($arg);
        return array_key_exists($key, $this->answers) ? $this->answers[$key] : $this->default;
    }
}
`,
  },
  solutionExplanation: `Um **spy** é apenas uma lista de chamadas mais um comportamento configurável. Guardar o comportamento como um par \`(tipo, valor)\` faz "a última configuração vence" acontecer naturalmente: \`returns\` e \`throws\` sobrescrevem o mesmo campo.

O registro acontece **antes** de decidir se lança — assim o teste consegue verificar que o serviço tentou chamar a dependência mesmo quando ela falhou, que é exatamente o caso que mais importa testar. \`calls()\` e \`nthCall()\` devolvem **cópias**, para que um teste não altere o histórico por acidente. O **stub** é um mapa \`argumento → resposta\` com valor padrão: ele não verifica nada, só controla o que a dependência responde.`,
  tests: [
    {
      name: 'Registra as chamadas',
      hidden: false,
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.call', args: ['a', 1] },
        { call: 's.call', args: ['b'] },
        { call: 's.callCount', expect: 2 },
        { call: 's.calls', expect: [['a', 1], ['b']] },
      ],
    },
    { name: 'Retorno configurado', hidden: false, steps: [{ new: 'Spy', as: 's' }, { call: 's.returns', args: [42] }, { call: 's.call', args: [], expect: 42 }] },
    {
      name: 'Stub responde por argumento',
      hidden: false,
      steps: [
        { new: 'Stub', as: 'fx' },
        { call: 'fx.when', args: ['BRL', 100] },
        { call: 'fx.when', args: ['USD', 520] },
        { call: 'fx.call', args: ['USD'], expect: 520 },
        { call: 'fx.call', args: ['EUR'], expect: null },
        { call: 'fx.otherwise', args: [0] },
        { call: 'fx.call', args: ['EUR'], expect: 0 },
      ],
    },
    { name: 'Retorno padrão é null', steps: [{ new: 'Spy', as: 's' }, { call: 's.call', args: ['x'], expect: null }] },
    {
      name: 'throws lança e ainda registra a chamada',
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.throws', args: ['timeout'] },
        { call: 's.call', args: ['pedido-1'], throws: true },
        { call: 's.callCount', expect: 1 },
        { call: 's.calls', expect: [['pedido-1']] },
      ],
    },
    {
      name: 'calledWith com argumentos simples',
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.call', args: ['ana@x.com', 'Bem-vinda'] },
        { call: 's.calledWith', args: ['ana@x.com', 'Bem-vinda'], expect: true },
        { call: 's.calledWith', args: ['ana@x.com'], expect: false },
      ],
    },
    {
      name: 'calledWith com objeto aninhado',
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.call', args: [{ to: 'ana', tags: ['vip'] }] },
        { call: 's.calledWith', args: [{ to: 'ana', tags: ['vip'] }], expect: true },
        { call: 's.calledWith', args: [{ to: 'ana', tags: [] }], expect: false },
      ],
    },
    {
      name: 'nthCall dentro e fora do intervalo',
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.call', args: ['a'] },
        { call: 's.call', args: ['b', 2] },
        { call: 's.nthCall', args: [2], expect: ['b', 2] },
        { call: 's.nthCall', args: [3], throws: 'CallNotFoundError' },
        { call: 's.nthCall', args: [0], throws: 'CallNotFoundError' },
      ],
    },
    {
      name: 'reset limpa histórico e mantém configuração',
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.returns', args: ['ok'] },
        { call: 's.call', args: [1] },
        { call: 's.reset' },
        { call: 's.callCount', expect: 0 },
        { call: 's.call', args: [2], expect: 'ok' },
        { call: 's.calls', expect: [[2]] },
      ],
    },
    {
      name: 'A última configuração vence',
      steps: [{ new: 'Spy', as: 's' }, { call: 's.throws', args: ['x'] }, { call: 's.returns', args: [7] }, { call: 's.call', expect: 7 }],
    },
    {
      name: 'when redefine a resposta',
      steps: [{ new: 'Stub', as: 'st' }, { call: 'st.when', args: ['a', 1] }, { call: 'st.when', args: ['a', 2] }, { call: 'st.call', args: ['a'], expect: 2 }],
    },
    { name: 'calledWith sem argumentos', steps: [{ new: 'Spy', as: 's' }, { call: 's.call' }, { call: 's.calledWith', expect: true }] },
    {
      name: 'Stub com chave numérica e resposta estruturada',
      steps: [
        { new: 'Stub', as: 'repo' },
        { call: 'repo.when', args: [7, { id: 7, name: 'Ana' }] },
        { call: 'repo.call', args: [7], expect: { id: 7, name: 'Ana' } },
        { call: 'repo.call', args: [8], expect: null },
      ],
    },
    {
      name: 'Performance: 20.000 chamadas',
      steps: [
        { new: 'Spy', as: 's' },
        { call: 's.call', args: ['$i'], repeat: 20000 },
        { call: 's.callCount', expect: 20000 },
        { call: 's.nthCall', args: [20000], expect: [19999] },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 1.3.3 — TDD: validador de cupom                                     */
/* ------------------------------------------------------------------ */

const COUPON = {
  code: 'NATAL10',
  type: 'percent',
  value: 10,
  minSubtotal: 5000,
  validFrom: '2026-12-01',
  validUntil: '2026-12-31',
  hours: null,
  maxUses: 100,
  uses: 3,
  maxDiscount: null,
} satisfies Record<string, Json>;
const CART = { items: [{ sku: 'A', price: 3000, qty: 2, stock: 10 }] };
const NOW = { date: '2026-12-15', hour: 14 };

const couponCase = (name: string, coupon: Json, cart: Json, now: Json, expected: Json, hidden = true): TestCase => ({
  name,
  hidden,
  steps: [{ call: 'validateCoupon', args: [coupon, cart, now], expect: expected }],
});

const invalid = (reasons: string[], subtotal: number) => ({ valid: false, reasons, subtotal, discount: 0, total: subtotal });

const ex133 = defineExercise({
  id: 'ex-1-3-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'TDD: validador de cupom, estoque e horário',
  difficulty: 'Intermediário',
  description: `O time de produto entregou a especificação de cupons como uma lista de exemplos. Use **TDD**: rode os exemplos (Run), faça passar um de cada vez e só então submeta.

Implemente \`validateCoupon(coupon, cart, now)\`:

- \`coupon\`: \`{ code, type: 'percent' | 'fixed', value, minSubtotal, validFrom, validUntil, hours: [início, fim] | null, maxUses, uses, maxDiscount: number | null }\`
- \`cart\`: \`{ items: [{ sku, price, qty, stock }] }\` — \`subtotal = Σ price × qty\` (centavos).
- \`now\`: \`{ date: 'AAAA-MM-DD', hour: 0..23 }\`

Avalie **todas** as regras e devolva os motivos de rejeição **nesta ordem**:
1. \`EMPTY_CART\` — carrinho sem itens.
2. \`NOT_STARTED\` — \`date < validFrom\`.
3. \`EXPIRED\` — \`date > validUntil\` (o último dia ainda vale).
4. \`OUTSIDE_HOURS\` — \`hours\` definido e \`hour\` fora de \`[início, fim)\`.
5. \`USAGE_LIMIT\` — \`uses >= maxUses\`.
6. \`MIN_SUBTOTAL\` — \`subtotal < minSubtotal\`.
7. \`OUT_OF_STOCK\` — algum item com \`qty > stock\`.

Retorno: \`{ valid, reasons, subtotal, discount, total }\`. Se válido: \`percent\` → \`floor(subtotal × value / 100)\` limitado por \`maxDiscount\` (quando não for \`null\`); \`fixed\` → \`min(value, subtotal)\`. Se inválido, \`discount = 0\`. \`total = subtotal − discount\`.

Cupons malformados lançam \`InvalidCouponError\`: \`type\` desconhecido, \`value <= 0\` ou percentual acima de 100.`,
  examples: [
    {
      input: "validateCoupon(NATAL10, carrinho de R$ 60,00, { date: '2026-12-15', hour: 14 })",
      output: '{ valid: true, reasons: [], subtotal: 6000, discount: 600, total: 5400 }',
    },
    {
      input: "mesmo cupom em { date: '2027-01-01', hour: 14 }",
      output: "{ valid: false, reasons: ['EXPIRED'], subtotal: 6000, discount: 0, total: 6000 }",
    },
  ],
  constraints: ['Datas no formato AAAA-MM-DD podem ser comparadas como texto.', 'Todos os valores monetários são inteiros em centavos.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import math


class InvalidCouponError(ValueError):
    pass


def validate_coupon(coupon, cart, now):
    raise NotImplementedError
`,
    javascript: `class InvalidCouponError extends Error {}

function validateCoupon(coupon, cart, now) {
  throw new Error('Não implementado');
}
`,
    php: `<?php

class InvalidCouponError extends InvalidArgumentException {}

function validateCoupon(array $coupon, array $cart, array $now): array
{
    throw new Exception('Não implementado');
}
`,
  },
  officialSolutions: {
    python: `import math


class InvalidCouponError(ValueError):
    pass


def _ensure_well_formed(coupon):
    if coupon["type"] not in ("percent", "fixed"):
        raise InvalidCouponError(f"tipo desconhecido: {coupon['type']}")
    if coupon["value"] <= 0:
        raise InvalidCouponError("o valor do cupom deve ser positivo")
    if coupon["type"] == "percent" and coupon["value"] > 100:
        raise InvalidCouponError("percentual acima de 100")


def _discount(coupon, subtotal):
    if coupon["type"] == "fixed":
        return min(coupon["value"], subtotal)
    discount = math.floor(subtotal * coupon["value"] / 100)
    if coupon.get("maxDiscount") is not None:
        discount = min(discount, coupon["maxDiscount"])
    return discount


def validate_coupon(coupon, cart, now):
    _ensure_well_formed(coupon)
    items = cart["items"]
    subtotal = sum(i["price"] * i["qty"] for i in items)
    hours = coupon.get("hours")

    # Cada regra é (motivo, condição de rejeição) — a ordem da lista é a ordem do relatório.
    rules = [
        ("EMPTY_CART", not items),
        ("NOT_STARTED", now["date"] < coupon["validFrom"]),
        ("EXPIRED", now["date"] > coupon["validUntil"]),
        ("OUTSIDE_HOURS", hours is not None and not hours[0] <= now["hour"] < hours[1]),
        ("USAGE_LIMIT", coupon["uses"] >= coupon["maxUses"]),
        ("MIN_SUBTOTAL", subtotal < coupon["minSubtotal"]),
        ("OUT_OF_STOCK", any(i["qty"] > i["stock"] for i in items)),
    ]
    reasons = [reason for reason, rejected in rules if rejected]
    discount = 0 if reasons else _discount(coupon, subtotal)
    return {
        "valid": not reasons,
        "reasons": reasons,
        "subtotal": subtotal,
        "discount": discount,
        "total": subtotal - discount,
    }
`,
    javascript: `class InvalidCouponError extends Error {}

function ensureWellFormed(coupon) {
  if (!['percent', 'fixed'].includes(coupon.type)) throw new InvalidCouponError(\`tipo desconhecido: \${coupon.type}\`);
  if (!(coupon.value > 0)) throw new InvalidCouponError('o valor do cupom deve ser positivo');
  if (coupon.type === 'percent' && coupon.value > 100) throw new InvalidCouponError('percentual acima de 100');
}

function discountFor(coupon, subtotal) {
  if (coupon.type === 'fixed') return Math.min(coupon.value, subtotal);
  const discount = Math.floor((subtotal * coupon.value) / 100);
  return coupon.maxDiscount == null ? discount : Math.min(discount, coupon.maxDiscount);
}

function validateCoupon(coupon, cart, now) {
  ensureWellFormed(coupon);
  const { items } = cart;
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const { hours } = coupon;

  // Cada regra é [motivo, condição de rejeição] — a ordem da lista é a ordem do relatório.
  const rules = [
    ['EMPTY_CART', items.length === 0],
    ['NOT_STARTED', now.date < coupon.validFrom],
    ['EXPIRED', now.date > coupon.validUntil],
    ['OUTSIDE_HOURS', hours != null && !(now.hour >= hours[0] && now.hour < hours[1])],
    ['USAGE_LIMIT', coupon.uses >= coupon.maxUses],
    ['MIN_SUBTOTAL', subtotal < coupon.minSubtotal],
    ['OUT_OF_STOCK', items.some((i) => i.qty > i.stock)],
  ];
  const reasons = rules.filter(([, rejected]) => rejected).map(([reason]) => reason);
  const discount = reasons.length ? 0 : discountFor(coupon, subtotal);
  return { valid: reasons.length === 0, reasons, subtotal, discount, total: subtotal - discount };
}
`,
    php: `<?php

class InvalidCouponError extends InvalidArgumentException {}

function ensureWellFormed(array $coupon): void
{
    if (!in_array($coupon['type'], ['percent', 'fixed'], true)) {
        throw new InvalidCouponError("tipo desconhecido: {$coupon['type']}");
    }
    if ($coupon['value'] <= 0) {
        throw new InvalidCouponError('o valor do cupom deve ser positivo');
    }
    if ($coupon['type'] === 'percent' && $coupon['value'] > 100) {
        throw new InvalidCouponError('percentual acima de 100');
    }
}

function discountFor(array $coupon, int $subtotal): int
{
    if ($coupon['type'] === 'fixed') {
        return min($coupon['value'], $subtotal);
    }
    $discount = (int) floor($subtotal * $coupon['value'] / 100);
    return $coupon['maxDiscount'] === null ? $discount : min($discount, $coupon['maxDiscount']);
}

function validateCoupon(array $coupon, array $cart, array $now): array
{
    ensureWellFormed($coupon);
    $items = $cart['items'];
    $subtotal = array_sum(array_map(fn ($i) => $i['price'] * $i['qty'], $items));
    $hours = $coupon['hours'];

    // Cada regra é motivo => condição de rejeição — a ordem do array é a ordem do relatório.
    $rules = [
        'EMPTY_CART' => count($items) === 0,
        'NOT_STARTED' => $now['date'] < $coupon['validFrom'],
        'EXPIRED' => $now['date'] > $coupon['validUntil'],
        'OUTSIDE_HOURS' => $hours !== null && !($now['hour'] >= $hours[0] && $now['hour'] < $hours[1]),
        'USAGE_LIMIT' => $coupon['uses'] >= $coupon['maxUses'],
        'MIN_SUBTOTAL' => $subtotal < $coupon['minSubtotal'],
        'OUT_OF_STOCK' => count(array_filter($items, fn ($i) => $i['qty'] > $i['stock'])) > 0,
    ];
    $reasons = array_keys(array_filter($rules));
    $discount = $reasons ? 0 : discountFor($coupon, $subtotal);
    return [
        'valid' => $reasons === [],
        'reasons' => $reasons,
        'subtotal' => $subtotal,
        'discount' => $discount,
        'total' => $subtotal - $discount,
    ];
}
`,
  },
  solutionExplanation: `A especificação é uma **tabela de regras ordenadas**, então o código também é: uma lista de pares \`(motivo, condição)\` avaliada de uma vez. Isso torna a ordem do relatório explícita, facilita adicionar a regra número 8 e deixa cada teste do TDD mapear para uma linha.

Separar \`ensureWellFormed\` (cupom **malformado** → exceção, erro de programação ou cadastro) de \`reasons\` (cupom **não aplicável** → resposta normal) é uma decisão de design que o TDD força a tornar explícita: são situações diferentes e o chamador reage de formas diferentes. O desconto só é calculado quando não há motivos, e \`total\` deriva de \`subtotal − discount\` em um único lugar.`,
  tests: [
    couponCase('Cupom válido com 10%', COUPON, CART, NOW, { valid: true, reasons: [], subtotal: 6000, discount: 600, total: 5400 }, false),
    couponCase('Cupom expirado', COUPON, CART, { date: '2027-01-01', hour: 14 }, invalid(['EXPIRED'], 6000), false),
    couponCase('Subtotal abaixo do mínimo', COUPON, { items: [{ sku: 'A', price: 2000, qty: 2, stock: 10 }] }, NOW, invalid(['MIN_SUBTOTAL'], 4000), false),
    couponCase('Cupom ainda não iniciado', COUPON, CART, { date: '2026-11-30', hour: 10 }, invalid(['NOT_STARTED'], 6000)),
    couponCase('Último dia ainda é válido', COUPON, CART, { date: '2026-12-31', hour: 23 }, { valid: true, reasons: [], subtotal: 6000, discount: 600, total: 5400 }),
    couponCase('Fora da janela de horário', { ...COUPON, hours: [9, 18] }, CART, { date: '2026-12-15', hour: 18 }, invalid(['OUTSIDE_HOURS'], 6000)),
    couponCase('Início da janela de horário é válido', { ...COUPON, hours: [9, 18] }, CART, { date: '2026-12-15', hour: 9 }, { valid: true, reasons: [], subtotal: 6000, discount: 600, total: 5400 }),
    couponCase('Limite de usos atingido', { ...COUPON, uses: 100 }, CART, NOW, invalid(['USAGE_LIMIT'], 6000)),
    couponCase('Item sem estoque suficiente', COUPON, { items: [{ sku: 'A', price: 3000, qty: 2, stock: 1 }] }, NOW, invalid(['OUT_OF_STOCK'], 6000)),
    couponCase(
      'Vários motivos na ordem da especificação',
      COUPON,
      { items: [{ sku: 'A', price: 1000, qty: 3, stock: 1 }] },
      { date: '2027-01-05', hour: 8 },
      invalid(['EXPIRED', 'MIN_SUBTOTAL', 'OUT_OF_STOCK'], 3000),
    ),
    couponCase('Carrinho vazio', COUPON, { items: [] }, NOW, invalid(['EMPTY_CART', 'MIN_SUBTOTAL'], 0)),
    couponCase('Cupom de valor fixo', { ...COUPON, type: 'fixed', value: 1500 }, CART, NOW, { valid: true, reasons: [], subtotal: 6000, discount: 1500, total: 4500 }),
    couponCase('Valor fixo maior que o subtotal', { ...COUPON, type: 'fixed', value: 9000, minSubtotal: 0 }, CART, NOW, { valid: true, reasons: [], subtotal: 6000, discount: 6000, total: 0 }),
    couponCase('Teto de desconto', { ...COUPON, value: 50, maxDiscount: 2000 }, CART, NOW, { valid: true, reasons: [], subtotal: 6000, discount: 2000, total: 4000 }),
    couponCase('Percentual arredonda para baixo', { ...COUPON, value: 15 }, { items: [{ sku: 'A', price: 3333, qty: 2, stock: 2 }] }, NOW, { valid: true, reasons: [], subtotal: 6666, discount: 999, total: 5667 }),
    couponCase(
      'Subtotal com vários itens',
      COUPON,
      { items: [{ sku: 'A', price: 1000, qty: 3, stock: 5 }, { sku: 'B', price: 2500, qty: 1, stock: 1 }] },
      NOW,
      { valid: true, reasons: [], subtotal: 5500, discount: 550, total: 4950 },
    ),
    { name: 'Tipo de cupom desconhecido', steps: [{ call: 'validateCoupon', args: [{ ...COUPON, type: 'bogo' }, CART, NOW], throws: 'InvalidCouponError' }] },
    { name: 'Percentual acima de 100', steps: [{ call: 'validateCoupon', args: [{ ...COUPON, value: 120 }, CART, NOW], throws: 'InvalidCouponError' }] },
    { name: 'Valor zero', steps: [{ call: 'validateCoupon', args: [{ ...COUPON, type: 'fixed', value: 0 }, CART, NOW], throws: 'InvalidCouponError' }] },
  ],
});

export const lesson13: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Testes Automatizados',
  summary: 'Testes unitários e de integração (Pytest, Pest/PHPUnit, Jest) como ferramenta de design, não apenas validação.',
  content: {
    introduction: `Muita gente enxerga testes como um imposto pago depois que o código está pronto. Times experientes usam testes de outro jeito: como **a primeira cliente do seu código**. Se é difícil testar uma classe, é porque ela está acoplada demais, faz coisas demais ou esconde dependências — o teste é o sensor que avisa isso antes da produção.

Nesta aula você vai ver como estruturar testes legíveis, quando usar dublês (stubs, spies, fakes), como o ciclo de TDD conduz o design e onde cada tipo de teste se encaixa na pirâmide. Os exemplos usam os frameworks mais comuns de cada linguagem: **Pytest**, **Jest** e **Pest/PHPUnit**.`,
    sections: [
      {
        heading: 'A pirâmide e o custo de cada teste',
        explanation: `Cada tipo de teste compra confiança a um preço diferente:

- **Unitários**: testam uma unidade de comportamento sem I/O. Rodam em milissegundos e apontam exatamente o que quebrou. Devem ser a maioria.
- **Integração**: testam a sua aplicação conversando com algo real — banco, fila, outro módulo. Pegam erros de SQL, mapeamento e configuração.
- **Ponta a ponta (E2E)**: dirigem a aplicação como um usuário. São os mais realistas e os mais lentos e frágeis; reserve para os fluxos críticos (login, checkout).

A forma de pirâmide não é dogma — um serviço que é quase só SQL pode ter mais testes de integração. O princípio é: **empurre cada verificação para o nível mais barato que ainda a detecta**.`,
        realWorldExample: `Um time de pagamentos roda cerca de 4.000 testes unitários em 20 segundos a cada commit, 300 testes de integração contra um PostgreSQL em container no pull request e 15 testes E2E do checkout antes de cada deploy.`,
        diagramSvg: testPyramidDiagram,
      },
      {
        heading: 'Anatomia de um bom teste: Arrange, Act, Assert',
        explanation: `Um teste legível tem três blocos visíveis:

- **Arrange**: monte o cenário (objetos, dados, dublês).
- **Act**: execute **uma** ação — a que você está testando.
- **Assert**: verifique o resultado observável.

O nome do teste descreve o comportamento, não o método: \`rejeita cupom expirado\` diz muito mais que \`test_validate_2\`. Teste **comportamento público**, não detalhes internos: se refatorar a implementação quebra o teste sem mudar o comportamento, o teste estava acoplado demais.`,
        realWorldExample: `Em code review, um teste com nome descritivo e AAA claro funciona como documentação viva: quem chega ao projeto lê a suíte de \`Cart\` e entende as regras do carrinho sem abrir a implementação.`,
        codeExample: {
          python: `# test_cart.py — rode com: pytest -q
import pytest
from cart import Cart, CartLimitExceeded


def test_soma_o_total_dos_itens():
    cart = Cart()                          # Arrange
    cart.add("livro", price=4990, qty=2)

    total = cart.total()                   # Act

    assert total == 9980                   # Assert


def test_rejeita_mais_de_10_itens_distintos():
    cart = Cart()
    for i in range(10):
        cart.add(f"sku-{i}", price=100, qty=1)

    with pytest.raises(CartLimitExceeded):
        cart.add("sku-11", price=100, qty=1)`,
          javascript: `// cart.test.js — rode com: npx jest
import { Cart, CartLimitExceeded } from './cart.js';

test('soma o total dos itens', () => {
  const cart = new Cart();                       // Arrange
  cart.add('livro', { price: 4990, qty: 2 });

  const total = cart.total();                    // Act

  expect(total).toBe(9980);                      // Assert
});

test('rejeita mais de 10 itens distintos', () => {
  const cart = new Cart();
  for (let i = 0; i < 10; i++) cart.add(\`sku-\${i}\`, { price: 100, qty: 1 });

  expect(() => cart.add('sku-11', { price: 100, qty: 1 })).toThrow(CartLimitExceeded);
});`,
          php: `<?php
// tests/CartTest.php — rode com: ./vendor/bin/pest
use App\\Cart;
use App\\CartLimitExceeded;

test('soma o total dos itens', function () {
    $cart = new Cart();                       // Arrange
    $cart->add('livro', price: 4990, qty: 2);

    $total = $cart->total();                  // Act

    expect($total)->toBe(9980);               // Assert
});

test('rejeita mais de 10 itens distintos', function () {
    $cart = new Cart();
    foreach (range(1, 10) as $i) {
        $cart->add("sku-{$i}", price: 100, qty: 1);
    }

    $cart->add('sku-11', price: 100, qty: 1);
})->throws(CartLimitExceeded::class);`,
        },
      },
      {
        heading: 'Dublês de teste: stub, spy, mock e fake',
        explanation: `Quando a unidade depende de algo lento ou imprevisível (e-mail, gateway, relógio), você injeta um **dublê**:

- **Stub**: devolve respostas prontas. Controla a *entrada indireta* ("o gateway respondeu recusado").
- **Spy**: registra as chamadas para você verificar depois. Observa a *saída indireta* ("o e-mail foi enviado uma vez para a Ana").
- **Mock**: um spy com expectativas pré-programadas que falha sozinho se não forem cumpridas.
- **Fake**: uma implementação funcional e simplificada (repositório em memória, relógio fixo).

Regra prática: use stubs e fakes livremente; use spies/mocks **só para efeitos colaterais que são o objetivo do caso de uso** (enviar, cobrar, publicar). Verificar cada chamada interna torna os testes frágeis.`,
        realWorldExample: `Um teste de "assinatura renovada" usa um relógio fake fixo em 31/01, um repositório fake em memória e um spy no serviço de e-mail para garantir que exatamente um recibo foi enviado. Roda em 2 ms e nunca depende do dia em que o CI executa.`,
        codeExample: {
          python: `from unittest.mock import Mock


def test_envia_boas_vindas_ao_cadastrar():
    mailer = Mock()                                # spy
    users = InMemoryUsers()                        # fake
    service = SignUp(users, mailer)

    service.run("ana@x.com")

    mailer.send.assert_called_once_with("ana@x.com", "Bem-vinda!")
    assert users.exists("ana@x.com")`,
          javascript: `test('envia boas-vindas ao cadastrar', () => {
  const mailer = { send: jest.fn() };            // spy
  const users = new InMemoryUsers();              // fake
  const service = new SignUp(users, mailer);

  service.run('ana@x.com');

  expect(mailer.send).toHaveBeenCalledTimes(1);
  expect(mailer.send).toHaveBeenCalledWith('ana@x.com', 'Bem-vinda!');
  expect(users.exists('ana@x.com')).toBe(true);
});`,
          php: `<?php
test('envia boas-vindas ao cadastrar', function () {
    $mailer = Mockery::spy(Mailer::class);        // spy
    $users = new InMemoryUsers();                  // fake
    $service = new SignUp($users, $mailer);

    $service->run('ana@x.com');

    $mailer->shouldHaveReceived('send')->once()->with('ana@x.com', 'Bem-vinda!');
    expect($users->exists('ana@x.com'))->toBeTrue();
});`,
        },
      },
      {
        heading: 'TDD: o ciclo vermelho → verde → refatorar',
        explanation: `**Test-Driven Development** inverte a ordem: você escreve um teste que falha (**vermelho**), escreve o mínimo de código para passar (**verde**) e então melhora o design com a rede de segurança dos testes (**refatorar**). Ciclos de 1 a 5 minutos.

O ganho não é "ter testes" — é que o teste força você a decidir a **interface** antes da implementação: quais argumentos, o que retorna, como sinaliza erro. APIs desenhadas a partir do uso tendem a ser menores e mais claras.

TDD brilha em regras de negócio com muitos casos (validações, cálculos, máquinas de estado). Para explorar uma biblioteca nova ou prototipar UI, escrever o teste depois costuma ser mais produtivo.`,
        realWorldExample: `Ao implementar as regras de cupom, o primeiro teste ("cupom válido aplica 10%") define a assinatura \`validateCoupon(coupon, cart, now)\`. O segundo ("cupom expirado") obriga a decidir: erro ou motivo de rejeição? A resposta vira parte do contrato antes de existir uma linha de produção.`,
        codeExample: {
          python: `# 1) Vermelho: o teste descreve o comportamento desejado
def test_frete_gratis_acima_de_200():
    assert shipping_cost(subtotal=20000) == 0


# 2) Verde: o mínimo para passar
def shipping_cost(subtotal):
    return 0


# 3) Próximo teste força a generalização
def test_frete_padrao_abaixo_de_200():
    assert shipping_cost(subtotal=19999) == 1500


# 4) Implementação final, refatorada com a suíte verde
FREE_SHIPPING_FROM = 20000


def shipping_cost(subtotal):
    return 0 if subtotal >= FREE_SHIPPING_FROM else 1500`,
          javascript: `// 1) Vermelho
test('frete grátis acima de R$ 200', () => {
  expect(shippingCost(20000)).toBe(0);
});

// 2) Próximo teste força a generalização
test('frete padrão abaixo de R$ 200', () => {
  expect(shippingCost(19999)).toBe(1500);
});

// 3) Implementação final, refatorada com a suíte verde
const FREE_SHIPPING_FROM = 20000;
const shippingCost = (subtotal) => (subtotal >= FREE_SHIPPING_FROM ? 0 : 1500);`,
          php: `<?php
// 1) Vermelho
test('frete grátis acima de R$ 200', fn () => expect(shippingCost(20000))->toBe(0));

// 2) Próximo teste força a generalização
test('frete padrão abaixo de R$ 200', fn () => expect(shippingCost(19999))->toBe(1500));

// 3) Implementação final, refatorada com a suíte verde
const FREE_SHIPPING_FROM = 20000;

function shippingCost(int $subtotal): int
{
    return $subtotal >= FREE_SHIPPING_FROM ? 0 : 1500;
}`,
        },
      },
    ],
    keyTakeaways: [
      'Testes difíceis de escrever denunciam acoplamento: trate a dificuldade como feedback de design.',
      'Empurre cada verificação para o nível mais barato da pirâmide que ainda a detecta.',
      'Estruture com Arrange, Act, Assert e nomeie testes pelo comportamento.',
      'Stubs controlam respostas, spies verificam efeitos colaterais, fakes substituem infraestrutura.',
      'TDD é um ciclo curto de vermelho → verde → refatorar que desenha a interface a partir do uso.',
    ],
  },
  exercises: [ex131, ex132, ex133],
};
