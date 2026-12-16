import { defineExercise } from '../../harness/build';
import { fail, fake, ok, ref, spy, type Json, type TestCase } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { strategyDiagram } from '../diagrams';

const LESSON = 'l1-2';
const PHASE = 'phase-1';

/* ------------------------------------------------------------------ */
/* 1.2.1 — Strategy + Factory: frete                                   */
/* ------------------------------------------------------------------ */

const ex121 = defineExercise({
  id: 'ex-1-2-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Roteador de frete com Strategy + Factory',
  difficulty: 'Essencial',
  description: `Um marketplace calcula frete com um \`switch\` que já tem 300 linhas e três transportadoras. Cada transportadora nova vira uma semana de testes manuais.

Modele cada modalidade como uma **Strategy** e centralize a criação numa **Factory**. Valores em centavos; \`kg = ceil(peso)\`.

| código | custo | prazo (dias) | indisponível quando |
|---|---|---|---|
| \`pac\` | \`1200 + 150·kg + 2·km\` | \`5 + floor(km / 500)\` | peso > 30 |
| \`sedex\` | \`2000 + 300·kg + 4·km\` | \`1 + floor(km / 800)\` | peso > 30 |
| \`express\` | \`4500 + 100·kg + 6·km\` | \`1\` | peso > 100 ou km > 1000 |

Implemente:
- \`createStrategy(code)\` (factory): devolve um objeto com \`calculate(weightKg, distanceKm)\` → \`{ cost, days }\`. Código desconhecido lança \`UnknownShippingMethodError\`.
- Toda strategy lança \`InvalidShipmentError\` se peso ou distância forem \`<= 0\`, e \`ShippingNotAvailableError\` fora dos seus limites.
- \`ShippingRouter\`:
  - \`availableMethods()\` → \`['pac', 'sedex', 'express']\`.
  - \`quote(code, weightKg, distanceKm)\` → \`{ cost, days }\`.
  - \`cheapest(weightKg, distanceKm)\` → \`{ method, cost, days }\` com o menor custo (empate: ordem de \`availableMethods\`).
  - \`fastest(weightKg, distanceKm)\` → menor prazo; empate pelo menor custo.
  - Modalidades indisponíveis são ignoradas; se nenhuma atender, lança \`ShippingNotAvailableError\`. \`InvalidShipmentError\` é propagado.`,
  examples: [
    { input: "createStrategy('pac').calculate(2.5, 300)", output: '{ cost: 2250, days: 5 }', explanation: 'kg = 3 → 1200 + 450 + 600.' },
    { input: 'ShippingRouter().fastest(2.5, 300)', output: "{ method: 'sedex', cost: 4100, days: 1 }", explanation: 'sedex e express chegam em 1 dia; sedex é mais barato.' },
  ],
  constraints: ['O roteador não pode ter if/switch por código de transportadora.', 'Peso em kg (pode ser fracionário), distância em km (inteiro).'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import math


class UnknownShippingMethodError(ValueError):
    pass


class InvalidShipmentError(ValueError):
    pass


class ShippingNotAvailableError(Exception):
    pass


def create_strategy(code):
    raise NotImplementedError


class ShippingRouter:
    def available_methods(self):
        raise NotImplementedError

    def quote(self, code, weight_kg, distance_km):
        raise NotImplementedError

    def cheapest(self, weight_kg, distance_km):
        raise NotImplementedError

    def fastest(self, weight_kg, distance_km):
        raise NotImplementedError
`,
    javascript: `class UnknownShippingMethodError extends Error {}
class InvalidShipmentError extends Error {}
class ShippingNotAvailableError extends Error {}

function createStrategy(code) {
  throw new Error('Não implementado');
}

class ShippingRouter {
  availableMethods() {}

  quote(code, weightKg, distanceKm) {}

  cheapest(weightKg, distanceKm) {}

  fastest(weightKg, distanceKm) {}
}
`,
    php: `<?php

class UnknownShippingMethodError extends InvalidArgumentException {}
class InvalidShipmentError extends InvalidArgumentException {}
class ShippingNotAvailableError extends RuntimeException {}

interface ShippingStrategy
{
    /** @return array{cost: int, days: int} */
    public function calculate(float $weightKg, int $distanceKm): array;
}

function createStrategy(string $code): ShippingStrategy
{
    throw new Exception('Não implementado');
}

class ShippingRouter
{
    public function availableMethods(): array
    {
        throw new Exception('Não implementado');
    }

    public function quote(string $code, float $weightKg, int $distanceKm): array
    {
        throw new Exception('Não implementado');
    }

    public function cheapest(float $weightKg, int $distanceKm): array
    {
        throw new Exception('Não implementado');
    }

    public function fastest(float $weightKg, int $distanceKm): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import math


class UnknownShippingMethodError(ValueError):
    pass


class InvalidShipmentError(ValueError):
    pass


class ShippingNotAvailableError(Exception):
    pass


class TableStrategy:
    """Uma strategy parametrizada: cada modalidade é só uma tabela de números."""

    def __init__(self, base, per_kg, per_km, days, max_weight, max_km=None):
        self._base, self._per_kg, self._per_km = base, per_kg, per_km
        self._days, self._max_weight, self._max_km = days, max_weight, max_km

    def calculate(self, weight_kg, distance_km):
        if weight_kg <= 0 or distance_km <= 0:
            raise InvalidShipmentError("peso e distância devem ser positivos")
        if weight_kg > self._max_weight or (self._max_km is not None and distance_km > self._max_km):
            raise ShippingNotAvailableError("fora dos limites da modalidade")
        kg = math.ceil(weight_kg)
        cost = self._base + self._per_kg * kg + self._per_km * distance_km
        return {"cost": cost, "days": self._days(distance_km)}


_REGISTRY = {
    "pac": lambda: TableStrategy(1200, 150, 2, lambda km: 5 + km // 500, 30),
    "sedex": lambda: TableStrategy(2000, 300, 4, lambda km: 1 + km // 800, 30),
    "express": lambda: TableStrategy(4500, 100, 6, lambda km: 1, 100, 1000),
}


def create_strategy(code):
    factory = _REGISTRY.get(code)
    if factory is None:
        raise UnknownShippingMethodError(f"modalidade desconhecida: {code}")
    return factory()


class ShippingRouter:
    def available_methods(self):
        return list(_REGISTRY)

    def quote(self, code, weight_kg, distance_km):
        return create_strategy(code).calculate(weight_kg, distance_km)

    def _options(self, weight_kg, distance_km):
        options = []
        for code in self.available_methods():
            try:
                options.append({"method": code, **self.quote(code, weight_kg, distance_km)})
            except ShippingNotAvailableError:
                continue
        if not options:
            raise ShippingNotAvailableError("nenhuma modalidade atende este envio")
        return options

    def cheapest(self, weight_kg, distance_km):
        return min(self._options(weight_kg, distance_km), key=lambda o: o["cost"])

    def fastest(self, weight_kg, distance_km):
        return min(self._options(weight_kg, distance_km), key=lambda o: (o["days"], o["cost"]))
`,
    javascript: `class UnknownShippingMethodError extends Error {}
class InvalidShipmentError extends Error {}
class ShippingNotAvailableError extends Error {}

// Uma strategy parametrizada: cada modalidade é só uma tabela de números.
class TableStrategy {
  constructor({ base, perKg, perKm, days, maxWeight, maxKm = Infinity }) {
    Object.assign(this, { base, perKg, perKm, days, maxWeight, maxKm });
  }

  calculate(weightKg, distanceKm) {
    if (weightKg <= 0 || distanceKm <= 0) throw new InvalidShipmentError('peso e distância devem ser positivos');
    if (weightKg > this.maxWeight || distanceKm > this.maxKm) throw new ShippingNotAvailableError('fora dos limites da modalidade');
    const kg = Math.ceil(weightKg);
    return { cost: this.base + this.perKg * kg + this.perKm * distanceKm, days: this.days(distanceKm) };
  }
}

const REGISTRY = {
  pac: () => new TableStrategy({ base: 1200, perKg: 150, perKm: 2, days: (km) => 5 + Math.floor(km / 500), maxWeight: 30 }),
  sedex: () => new TableStrategy({ base: 2000, perKg: 300, perKm: 4, days: (km) => 1 + Math.floor(km / 800), maxWeight: 30 }),
  express: () => new TableStrategy({ base: 4500, perKg: 100, perKm: 6, days: () => 1, maxWeight: 100, maxKm: 1000 }),
};

function createStrategy(code) {
  const factory = Object.hasOwn(REGISTRY, code) ? REGISTRY[code] : null;
  if (!factory) throw new UnknownShippingMethodError(\`modalidade desconhecida: \${code}\`);
  return factory();
}

class ShippingRouter {
  availableMethods() {
    return Object.keys(REGISTRY);
  }

  quote(code, weightKg, distanceKm) {
    return createStrategy(code).calculate(weightKg, distanceKm);
  }

  #options(weightKg, distanceKm) {
    const options = [];
    for (const method of this.availableMethods()) {
      try {
        options.push({ method, ...this.quote(method, weightKg, distanceKm) });
      } catch (err) {
        if (!(err instanceof ShippingNotAvailableError)) throw err;
      }
    }
    if (options.length === 0) throw new ShippingNotAvailableError('nenhuma modalidade atende este envio');
    return options;
  }

  cheapest(weightKg, distanceKm) {
    return this.#options(weightKg, distanceKm).reduce((best, o) => (o.cost < best.cost ? o : best));
  }

  fastest(weightKg, distanceKm) {
    return this.#options(weightKg, distanceKm).reduce((best, o) =>
      o.days < best.days || (o.days === best.days && o.cost < best.cost) ? o : best,
    );
  }
}
`,
    php: `<?php

class UnknownShippingMethodError extends InvalidArgumentException {}
class InvalidShipmentError extends InvalidArgumentException {}
class ShippingNotAvailableError extends RuntimeException {}

interface ShippingStrategy
{
    public function calculate(float $weightKg, int $distanceKm): array;
}

final class TableStrategy implements ShippingStrategy
{
    /** @param Closure(int): int $days */
    public function __construct(
        private int $base,
        private int $perKg,
        private int $perKm,
        private Closure $days,
        private float $maxWeight,
        private ?int $maxKm = null,
    ) {}

    public function calculate(float $weightKg, int $distanceKm): array
    {
        if ($weightKg <= 0 || $distanceKm <= 0) {
            throw new InvalidShipmentError('peso e distância devem ser positivos');
        }
        if ($weightKg > $this->maxWeight || ($this->maxKm !== null && $distanceKm > $this->maxKm)) {
            throw new ShippingNotAvailableError('fora dos limites da modalidade');
        }
        $kg = (int) ceil($weightKg);
        return [
            'cost' => $this->base + $this->perKg * $kg + $this->perKm * $distanceKm,
            'days' => ($this->days)($distanceKm),
        ];
    }
}

function shippingRegistry(): array
{
    return [
        'pac' => fn () => new TableStrategy(1200, 150, 2, fn (int $km) => 5 + intdiv($km, 500), 30),
        'sedex' => fn () => new TableStrategy(2000, 300, 4, fn (int $km) => 1 + intdiv($km, 800), 30),
        'express' => fn () => new TableStrategy(4500, 100, 6, fn (int $km) => 1, 100, 1000),
    ];
}

function createStrategy(string $code): ShippingStrategy
{
    $registry = shippingRegistry();
    if (!isset($registry[$code])) {
        throw new UnknownShippingMethodError("modalidade desconhecida: {$code}");
    }
    return $registry[$code]();
}

final class ShippingRouter
{
    public function availableMethods(): array
    {
        return array_keys(shippingRegistry());
    }

    public function quote(string $code, float $weightKg, int $distanceKm): array
    {
        return createStrategy($code)->calculate($weightKg, $distanceKm);
    }

    private function options(float $weightKg, int $distanceKm): array
    {
        $options = [];
        foreach ($this->availableMethods() as $method) {
            try {
                $options[] = ['method' => $method] + $this->quote($method, $weightKg, $distanceKm);
            } catch (ShippingNotAvailableError) {
                continue;
            }
        }
        if ($options === []) {
            throw new ShippingNotAvailableError('nenhuma modalidade atende este envio');
        }
        return $options;
    }

    public function cheapest(float $weightKg, int $distanceKm): array
    {
        $best = null;
        foreach ($this->options($weightKg, $distanceKm) as $o) {
            if ($best === null || $o['cost'] < $best['cost']) {
                $best = $o;
            }
        }
        return $best;
    }

    public function fastest(float $weightKg, int $distanceKm): array
    {
        $best = null;
        foreach ($this->options($weightKg, $distanceKm) as $o) {
            if ($best === null || [$o['days'], $o['cost']] < [$best['days'], $best['cost']]) {
                $best = $o;
            }
        }
        return $best;
    }
}
`,
  },
  solutionExplanation: `As três modalidades têm o **mesmo formato de cálculo** e só diferem nos números, então uma única classe \`TableStrategy\` parametrizada basta — criar três classes quase idênticas seria abstração sem ganho. Uma transportadora com regra realmente diferente (frete grátis acima de R$ 200, por exemplo) seria simplesmente outra classe com \`calculate\`.

A **Factory** é um registro \`código → construtor\`: adicionar uma modalidade é adicionar uma linha, e o roteador nunca muda. \`cheapest\` e \`fastest\` compartilham \`options\`, que trata \`ShippingNotAvailableError\` como "pule esta opção" mas deixa \`InvalidShipmentError\` subir — erro de entrada não deve ser mascarado.`,
  tests: [
    { name: 'PAC com peso fracionário', hidden: false, steps: [{ call: 'createStrategy', args: ['pac'], as: 's' }, { call: 's.calculate', args: [2.5, 300], expect: { cost: 2250, days: 5 } }] },
    { name: 'Roteador escolhe o mais rápido', hidden: false, steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.fastest', args: [2.5, 300], expect: { method: 'sedex', cost: 4100, days: 1 } }] },
    { name: 'Roteador escolhe o mais barato', hidden: false, steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.cheapest', args: [2.5, 300], expect: { method: 'pac', cost: 2250, days: 5 } }] },
    { name: 'SEDEX via factory', steps: [{ call: 'createStrategy', args: ['sedex'], as: 's' }, { call: 's.calculate', args: [2.5, 300], expect: { cost: 4100, days: 1 } }] },
    { name: 'Expressa via factory', steps: [{ call: 'createStrategy', args: ['express'], as: 's' }, { call: 's.calculate', args: [2.5, 300], expect: { cost: 6600, days: 1 } }] },
    { name: 'Código desconhecido', steps: [{ call: 'createStrategy', args: ['drone'], throws: 'UnknownShippingMethodError' }] },
    { name: 'Peso zero é inválido', steps: [{ call: 'createStrategy', args: ['pac'], as: 's' }, { call: 's.calculate', args: [0, 100], throws: 'InvalidShipmentError' }] },
    { name: 'Distância negativa é inválida', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.cheapest', args: [1, -5], throws: 'InvalidShipmentError' }] },
    { name: 'PAC acima de 30 kg indisponível', steps: [{ call: 'createStrategy', args: ['pac'], as: 's' }, { call: 's.calculate', args: [31, 100], throws: 'ShippingNotAvailableError' }] },
    { name: 'Carga pesada só cabe na expressa', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.cheapest', args: [40, 200], expect: { method: 'express', cost: 9700, days: 1 } }] },
    { name: 'Nenhuma modalidade disponível', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.cheapest', args: [150, 200], throws: 'ShippingNotAvailableError' }] },
    { name: 'Longa distância exclui a expressa', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.fastest', args: [10, 1200], expect: { method: 'sedex', cost: 9800, days: 2 } }] },
    { name: 'Prazo do PAC cresce com a distância', steps: [{ call: 'createStrategy', args: ['pac'], as: 's' }, { call: 's.calculate', args: [1, 1000], expect: { cost: 3350, days: 7 } }] },
    { name: 'Limite de 30 kg ainda é aceito', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.cheapest', args: [30, 10], expect: { method: 'pac', cost: 5720, days: 5 } }] },
    { name: 'quote delega para a strategy', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.quote', args: ['sedex', 1, 800], expect: { cost: 5500, days: 2 } }] },
    { name: 'Peso mínimo arredonda para 1 kg', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.quote', args: ['pac', 0.1, 10], expect: { cost: 1370, days: 5 } }] },
    { name: 'Lista de modalidades', steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.availableMethods', expect: ['pac', 'sedex', 'express'] }] },
    {
      name: 'Performance: 5.000 cotações',
      steps: [{ new: 'ShippingRouter', as: 'r' }, { call: 'r.cheapest', args: [2.5, 300], expect: { method: 'pac', cost: 2250, days: 5 }, repeat: 5000 }],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 1.2.2 — Observer: barramento de eventos                             */
/* ------------------------------------------------------------------ */

const ex122 = defineExercise({
  id: 'ex-1-2-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Barramento de eventos de domínio (Observer)',
  difficulty: 'Intermediário',
  description: `Quando um pedido é pago, o serviço de pedidos chama diretamente o e-mail, o estoque, a nota fiscal e o programa de fidelidade. Cada integração nova exige mexer no serviço de pedidos, e uma falha no e-mail impede a baixa do estoque.

Implemente um \`EventBus\` (padrão **Observer**) para desacoplar quem publica de quem reage:

- \`subscribe(event, handler)\` registra o handler e **devolve uma função** que cancela a inscrição (chamá-la mais de uma vez não tem efeito).
- \`once(event, handler)\` igual a \`subscribe\`, mas o handler é removido após a primeira entrega (mesmo que ele lance erro).
- \`emit(event, payload)\` chama os handlers do evento **na ordem de inscrição**, passando \`payload\`. Um handler que lança erro **não impede os demais**. Devolve \`{ delivered, failed }\`.
- \`listenerCount(event)\` → quantidade de handlers ativos.
- \`clear(event)\` remove todos os handlers daquele evento.

Handlers inscritos ou cancelados durante um \`emit\` só passam a valer no próximo \`emit\` (itere sobre uma cópia).`,
  examples: [
    {
      input: "bus.subscribe('order.paid', h1); bus.emit('order.paid', { id: 1 })",
      output: '{ delivered: 1, failed: 0 }',
      explanation: 'h1 recebe { id: 1 }.',
    },
    { input: "h1 lança erro, h2 não → bus.emit('x', 1)", output: '{ delivered: 1, failed: 1 }' },
  ],
  constraints: ['emit deve ser O(n) no número de handlers do evento.', 'Até 1.000 handlers por evento.'],
  timeLimitMs: 3000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class EventBus:
    def __init__(self):
        pass

    def subscribe(self, event, handler):
        raise NotImplementedError

    def once(self, event, handler):
        raise NotImplementedError

    def emit(self, event, payload):
        raise NotImplementedError

    def listener_count(self, event):
        raise NotImplementedError

    def clear(self, event):
        raise NotImplementedError
`,
    javascript: `class EventBus {
  subscribe(event, handler) {}

  once(event, handler) {}

  emit(event, payload) {}

  listenerCount(event) {}

  clear(event) {}
}
`,
    php: `<?php

class EventBus
{
    public function subscribe(string $event, callable $handler): Closure
    {
        throw new Exception('Não implementado');
    }

    public function once(string $event, callable $handler): Closure
    {
        throw new Exception('Não implementado');
    }

    public function emit(string $event, mixed $payload): array
    {
        throw new Exception('Não implementado');
    }

    public function listenerCount(string $event): int
    {
        throw new Exception('Não implementado');
    }

    public function clear(string $event): void
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class EventBus:
    def __init__(self):
        self._listeners = {}  # evento -> lista de (handler, once)

    def _add(self, event, handler, once):
        entry = (handler, once)
        self._listeners.setdefault(event, []).append(entry)

        def unsubscribe():
            entries = self._listeners.get(event, [])
            if entry in entries:
                entries.remove(entry)

        return unsubscribe

    def subscribe(self, event, handler):
        return self._add(event, handler, False)

    def once(self, event, handler):
        return self._add(event, handler, True)

    def emit(self, event, payload):
        delivered = failed = 0
        entries = self._listeners.get(event, [])
        for entry in list(entries):           # cópia: mudanças valem no próximo emit
            handler, once = entry
            if once and entry in entries:
                entries.remove(entry)
            try:
                handler(payload)
                delivered += 1
            except Exception:
                failed += 1
        return {"delivered": delivered, "failed": failed}

    def listener_count(self, event):
        return len(self._listeners.get(event, []))

    def clear(self, event):
        self._listeners.pop(event, None)
`,
    javascript: `class EventBus {
  #listeners = new Map(); // evento -> Set de { handler, once }

  #add(event, handler, once) {
    if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
    const entry = { handler, once };
    this.#listeners.get(event).add(entry);
    return () => {
      this.#listeners.get(event)?.delete(entry);
    };
  }

  subscribe(event, handler) {
    return this.#add(event, handler, false);
  }

  once(event, handler) {
    return this.#add(event, handler, true);
  }

  emit(event, payload) {
    const entries = this.#listeners.get(event);
    let delivered = 0;
    let failed = 0;
    if (!entries) return { delivered, failed };
    for (const entry of [...entries]) { // cópia: mudanças valem no próximo emit
      if (entry.once) entries.delete(entry);
      try {
        entry.handler(payload);
        delivered++;
      } catch {
        failed++;
      }
    }
    return { delivered, failed };
  }

  listenerCount(event) {
    return this.#listeners.get(event)?.size ?? 0;
  }

  clear(event) {
    this.#listeners.delete(event);
  }
}
`,
    php: `<?php

final class EventBus
{
    /** @var array<string, array<int, array{handler: callable, once: bool}>> */
    private array $listeners = [];
    private int $nextId = 0;

    private function add(string $event, callable $handler, bool $once): Closure
    {
        $id = $this->nextId++;
        $this->listeners[$event][$id] = ['handler' => $handler, 'once' => $once];
        return function () use ($event, $id): void {
            unset($this->listeners[$event][$id]);
        };
    }

    public function subscribe(string $event, callable $handler): Closure
    {
        return $this->add($event, $handler, false);
    }

    public function once(string $event, callable $handler): Closure
    {
        return $this->add($event, $handler, true);
    }

    public function emit(string $event, mixed $payload): array
    {
        $delivered = 0;
        $failed = 0;
        // Arrays são copiados por valor: iterar sobre a cópia ignora mudanças durante o emit.
        foreach ($this->listeners[$event] ?? [] as $id => $entry) {
            if ($entry['once']) {
                unset($this->listeners[$event][$id]);
            }
            try {
                ($entry['handler'])($payload);
                $delivered++;
            } catch (Throwable) {
                $failed++;
            }
        }
        return ['delivered' => $delivered, 'failed' => $failed];
    }

    public function listenerCount(string $event): int
    {
        return count($this->listeners[$event] ?? []);
    }

    public function clear(string $event): void
    {
        unset($this->listeners[$event]);
    }
}
`,
  },
  solutionExplanation: `Cada inscrição vira uma **entrada única** (objeto, tupla ou id) e a função de cancelamento fecha sobre essa entrada — por isso cancelar duas vezes é inofensivo e cancelar um handler não afeta outro igual.

\`emit\` percorre uma **cópia** da lista: inscrições e cancelamentos feitos durante a entrega só valem no próximo evento, o que evita pular ou repetir handlers. Handlers \`once\` são removidos **antes** de executar, então um erro não os deixa presos. Cada chamada fica num \`try/catch\` próprio: a falha do e-mail nunca impede a baixa de estoque — o isolamento é o motivo de usar Observer aqui.`,
  tests: [
    {
      name: 'Entrega payload ao inscrito',
      hidden: false,
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['order.paid', spy('h1')] },
        { call: 'bus.emit', args: ['order.paid', { id: 1 }], expect: { delivered: 1, failed: 0 } },
        { spy: 'h1', calls: [[{ id: 1 }]] },
      ],
    },
    {
      name: 'Respeita a ordem de inscrição',
      hidden: false,
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['e', spy('h1')] },
        { call: 'bus.subscribe', args: ['e', spy('h2')] },
        { call: 'bus.subscribe', args: ['e', spy('h3')] },
        { call: 'bus.emit', args: ['e', 'x'] },
        { log: ['h1', 'h2', 'h3'] },
      ],
    },
    {
      name: 'Cancelamento de inscrição',
      hidden: false,
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['e', spy('h1')], as: 'off' },
        { call: 'off' },
        { call: 'bus.emit', args: ['e', 1], expect: { delivered: 0, failed: 0 } },
        { call: 'bus.listenerCount', args: ['e'], expect: 0 },
        { spy: 'h1', calls: [] },
      ],
    },
    {
      name: 'Eventos diferentes não se misturam',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['a', spy('h1')] },
        { call: 'bus.emit', args: ['b', 1], expect: { delivered: 0, failed: 0 } },
        { spy: 'h1', calls: [] },
      ],
    },
    {
      name: 'once entrega uma única vez',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.once', args: ['e', spy('h1')] },
        { call: 'bus.emit', args: ['e', 1], expect: { delivered: 1, failed: 0 } },
        { call: 'bus.emit', args: ['e', 2], expect: { delivered: 0, failed: 0 } },
        { spy: 'h1', calls: [[1]] },
      ],
    },
    {
      name: 'Handler com erro não impede os demais',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['e', spy('h1', [fail('smtp fora do ar')])] },
        { call: 'bus.subscribe', args: ['e', spy('h2')] },
        { call: 'bus.emit', args: ['e', 'pedido-9'], expect: { delivered: 1, failed: 1 } },
        { spy: 'h2', calls: [['pedido-9']] },
      ],
    },
    {
      name: 'listenerCount por evento',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['a', spy('h1')] },
        { call: 'bus.subscribe', args: ['a', spy('h2')] },
        { call: 'bus.once', args: ['b', spy('h3')] },
        { call: 'bus.listenerCount', args: ['a'], expect: 2 },
        { call: 'bus.listenerCount', args: ['b'], expect: 1 },
        { call: 'bus.listenerCount', args: ['zzz'], expect: 0 },
      ],
    },
    {
      name: 'Cancelar duas vezes é inofensivo',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['e', spy('h1')], as: 'off' },
        { call: 'bus.subscribe', args: ['e', spy('h2')] },
        { call: 'off' },
        { call: 'off' },
        { call: 'bus.listenerCount', args: ['e'], expect: 1 },
        { call: 'bus.emit', args: ['e', 7], expect: { delivered: 1, failed: 0 } },
      ],
    },
    {
      name: 'Emitir sem inscritos',
      steps: [{ new: 'EventBus', as: 'bus' }, { call: 'bus.emit', args: ['nada', null], expect: { delivered: 0, failed: 0 } }],
    },
    {
      name: 'clear remove apenas o evento informado',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['a', spy('h1')] },
        { call: 'bus.subscribe', args: ['b', spy('h2')] },
        { call: 'bus.clear', args: ['a'] },
        { call: 'bus.listenerCount', args: ['a'], expect: 0 },
        { call: 'bus.emit', args: ['b', 1], expect: { delivered: 1, failed: 0 } },
      ],
    },
    {
      name: 'once com erro também é removido',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.once', args: ['e', spy('h1', [fail('boom')])] },
        { call: 'bus.emit', args: ['e', 1], expect: { delivered: 0, failed: 1 } },
        { call: 'bus.emit', args: ['e', 1], expect: { delivered: 0, failed: 0 } },
      ],
    },
    {
      name: 'Cancelar um handler preserva os outros',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['e', spy('h1')] },
        { call: 'bus.subscribe', args: ['e', spy('h2')], as: 'off2' },
        { call: 'bus.subscribe', args: ['e', spy('h3')] },
        { call: 'off2' },
        { call: 'bus.emit', args: ['e', 0] },
        { log: ['h1', 'h3'] },
      ],
    },
    {
      name: 'Payload aninhado chega intacto',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['order.paid', spy('h1')] },
        { call: 'bus.emit', args: ['order.paid', { id: 'o-1', items: [{ sku: 'A', qty: 2 }], total: 5990 }] },
        { spy: 'h1', calls: [[{ id: 'o-1', items: [{ sku: 'A', qty: 2 }], total: 5990 }]] },
      ],
    },
    {
      name: 'Performance: 1.000 handlers × 30 eventos',
      steps: [
        { new: 'EventBus', as: 'bus' },
        { call: 'bus.subscribe', args: ['tick', { $spy: 'h' }], repeat: 1000 },
        { call: 'bus.emit', args: ['tick', '$i'], expect: { delivered: 1000, failed: 0 }, repeat: 30 },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 1.2.3 — Adapter + Repository                                        */
/* ------------------------------------------------------------------ */

const ANA: Json = { cust_id: 7, full_name: '  Ana Souza ', mail: ' ANA@MAIL.COM', active: 'Y' };
const CARLA: Json = { cust_id: 8, full_name: 'Carla Dias', mail: 'carla@mail.com', active: 'N' };
const BRUNO: Json = { id: 'u-9', name: { first: 'Bruno', last: 'Lima' }, email: 'Bruno@Mail.com', status: 'ACTIVE' };
const DORA: Json = { id: 'u-10', name: { first: ' Dora ', last: 'Reis ' }, email: 'dora@mail.com', status: 'SUSPENDED' };

const ANA_OUT: Json = { id: '7', name: 'Ana Souza', email: 'ana@mail.com', active: true, source: 'legacy' };
const BRUNO_OUT: Json = { id: 'u-9', name: 'Bruno Lima', email: 'bruno@mail.com', active: true, source: 'modern' };

const legacyGw = () => fake('legacy', { fetchCustomer: { map: { '7': ok(ANA), '8': ok(CARLA) }, default: ok(null) } });
const modernGw = () => fake('modern', { getUser: { map: { 'u-9': ok(BRUNO), 'u-10': ok(DORA) }, default: fail('NOT_FOUND') } });

const withRepo = (order: 'legacy-first' | 'modern-first' = 'legacy-first') => [
  { new: 'LegacyCustomerAdapter', args: [legacyGw()], as: 'la' },
  { new: 'ModernCustomerAdapter', args: [modernGw()], as: 'ma' },
  { new: 'CustomerRepository', args: [order === 'legacy-first' ? [ref('la'), ref('ma')] : [ref('ma'), ref('la')]], as: 'repo' },
];

const adapterTests: TestCase[] = [
  {
    name: 'Adapter legado normaliza o cliente',
    hidden: false,
    steps: [{ new: 'LegacyCustomerAdapter', args: [legacyGw()], as: 'la' }, { call: 'la.findById', args: ['7'], expect: ANA_OUT }],
  },
  {
    name: 'Adapter moderno normaliza o cliente',
    hidden: false,
    steps: [{ new: 'ModernCustomerAdapter', args: [modernGw()], as: 'ma' }, { call: 'ma.findById', args: ['u-9'], expect: BRUNO_OUT }],
  },
  {
    name: 'Repositório tenta o próximo adapter',
    hidden: false,
    steps: [
      ...withRepo(),
      { call: 'repo.findById', args: ['u-9'], expect: BRUNO_OUT },
      { spy: 'legacy.fetchCustomer', calls: [['u-9']] },
      { spy: 'modern.getUser', calls: [['u-9']] },
    ],
  },
  {
    name: 'Legado sem cliente devolve null',
    steps: [{ new: 'LegacyCustomerAdapter', args: [legacyGw()], as: 'la' }, { call: 'la.findById', args: ['99'], expect: null }],
  },
  {
    name: 'Exceção do gateway moderno vira null',
    steps: [{ new: 'ModernCustomerAdapter', args: [modernGw()], as: 'ma' }, { call: 'ma.findById', args: ['u-404'], expect: null }],
  },
  { name: 'Cliente inexistente em todas as fontes', steps: [...withRepo(), { call: 'repo.findById', args: ['x'], expect: null }] },
  {
    name: 'Primeira fonte que encontra vence',
    steps: [...withRepo(), { call: 'repo.findById', args: ['7'], expect: ANA_OUT }, { spy: 'modern.getUser', calls: [] }],
  },
  {
    name: 'Clientes encontrados ficam em cache',
    steps: [
      ...withRepo(),
      { call: 'repo.findById', args: ['7'], expect: ANA_OUT },
      { call: 'repo.findById', args: ['7'], expect: ANA_OUT },
      { spy: 'legacy.fetchCustomer', calls: [['7']] },
    ],
  },
  {
    name: 'Ausências não ficam em cache',
    steps: [
      ...withRepo(),
      { call: 'repo.findById', args: ['x'], expect: null },
      { call: 'repo.findById', args: ['x'], expect: null },
      { spy: 'legacy.fetchCustomer', calls: [['x'], ['x']] },
    ],
  },
  {
    name: 'findActive filtra inativos e inexistentes',
    steps: [...withRepo(), { call: 'repo.findActive', args: [['7', '8', 'u-9', 'u-10', 'x']], expect: [ANA_OUT, BRUNO_OUT] }],
  },
  {
    name: 'Legado com active = N',
    steps: [
      { new: 'LegacyCustomerAdapter', args: [legacyGw()], as: 'la' },
      { call: 'la.findById', args: ['8'], expect: { id: '8', name: 'Carla Dias', email: 'carla@mail.com', active: false, source: 'legacy' } },
    ],
  },
  {
    name: 'Moderno suspenso e nomes com espaços',
    steps: [
      { new: 'ModernCustomerAdapter', args: [modernGw()], as: 'ma' },
      { call: 'ma.findById', args: ['u-10'], expect: { id: 'u-10', name: 'Dora Reis', email: 'dora@mail.com', active: false, source: 'modern' } },
    ],
  },
  {
    name: 'A ordem dos adapters é respeitada',
    steps: [
      ...withRepo('modern-first'),
      { call: 'repo.findById', args: ['7'], expect: ANA_OUT },
      { log: ['modern.getUser', 'legacy.fetchCustomer'] },
    ],
  },
];

const ex123 = defineExercise({
  id: 'ex-1-2-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Adapter + Repository para dois gateways de clientes',
  difficulty: 'Intermediário',
  description: `Após uma aquisição, os clientes estão em dois sistemas: um ERP legado e uma API moderna. Cada um responde num formato diferente, e o restante do código está cheio de \`if source == 'legacy'\`.

Crie **Adapters** que traduzem cada gateway para um contrato único e um **Repository** que esconde de onde o dado vem. O formato unificado é:

\`{ id: string, name: string, email: string, active: boolean, source: 'legacy' | 'modern' }\`

**\`LegacyCustomerAdapter(gateway)\`** — \`gateway.fetchCustomer(id)\` devolve \`{ cust_id, full_name, mail, active: 'Y' | 'N' }\` ou \`null\`.
- \`findById(id)\`: \`id\` vira texto, nome sem espaços nas pontas, e-mail em minúsculas e sem espaços, \`active\` = \`'Y'\`.

**\`ModernCustomerAdapter(gateway)\`** — \`gateway.getUser(id)\` devolve \`{ id, name: { first, last }, email, status }\` ou **lança erro** quando não encontra.
- \`findById(id)\`: nome = \`first + ' ' + last\` (cada parte sem espaços nas pontas), \`active\` = \`status === 'ACTIVE'\`. Erro do gateway vira \`null\`.

**\`CustomerRepository(adapters)\`**
- \`findById(id)\`: consulta os adapters **na ordem**; devolve o primeiro resultado não nulo ou \`null\`. Clientes encontrados ficam em **cache** (não consulte as fontes de novo); ausências não são cacheadas.
- \`findActive(ids)\`: clientes ativos, na ordem de \`ids\`, ignorando os inexistentes.`,
  examples: [
    {
      input: "LegacyCustomerAdapter(gw).findById('7')",
      output: "{ id: '7', name: 'Ana Souza', email: 'ana@mail.com', active: true, source: 'legacy' }",
      explanation: "O ERP devolveu { cust_id: 7, full_name: '  Ana Souza ', mail: ' ANA@MAIL.COM', active: 'Y' }.",
    },
  ],
  constraints: ['O repositório não pode conhecer os formatos dos gateways.', 'Gateways são objetos injetados: não crie clientes HTTP.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class LegacyCustomerAdapter:
    def __init__(self, gateway):
        self._gateway = gateway

    def find_by_id(self, customer_id):
        raise NotImplementedError


class ModernCustomerAdapter:
    def __init__(self, gateway):
        self._gateway = gateway

    def find_by_id(self, customer_id):
        raise NotImplementedError


class CustomerRepository:
    def __init__(self, adapters):
        self._adapters = adapters

    def find_by_id(self, customer_id):
        raise NotImplementedError

    def find_active(self, ids):
        raise NotImplementedError
`,
    javascript: `class LegacyCustomerAdapter {
  constructor(gateway) {
    this.gateway = gateway;
  }

  findById(id) {}
}

class ModernCustomerAdapter {
  constructor(gateway) {
    this.gateway = gateway;
  }

  findById(id) {}
}

class CustomerRepository {
  constructor(adapters) {
    this.adapters = adapters;
  }

  findById(id) {}

  findActive(ids) {}
}
`,
    php: `<?php

interface CustomerSource
{
    /** @return array{id: string, name: string, email: string, active: bool, source: string}|null */
    public function findById(string $id): ?array;
}

class LegacyCustomerAdapter
{
    public function __construct(private object $gateway) {}

    public function findById(string $id): ?array
    {
        throw new Exception('Não implementado');
    }
}

class ModernCustomerAdapter
{
    public function __construct(private object $gateway) {}

    public function findById(string $id): ?array
    {
        throw new Exception('Não implementado');
    }
}

class CustomerRepository
{
    public function __construct(private array $adapters) {}

    public function findById(string $id): ?array
    {
        throw new Exception('Não implementado');
    }

    public function findActive(array $ids): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class LegacyCustomerAdapter:
    def __init__(self, gateway):
        self._gateway = gateway

    def find_by_id(self, customer_id):
        raw = self._gateway.fetch_customer(customer_id)
        if raw is None:
            return None
        return {
            "id": str(raw["cust_id"]),
            "name": raw["full_name"].strip(),
            "email": raw["mail"].strip().lower(),
            "active": raw["active"] == "Y",
            "source": "legacy",
        }


class ModernCustomerAdapter:
    def __init__(self, gateway):
        self._gateway = gateway

    def find_by_id(self, customer_id):
        try:
            raw = self._gateway.get_user(customer_id)
        except Exception:
            return None  # o contrato do repositório usa None para "não encontrado"
        name = raw["name"]["first"].strip() + " " + raw["name"]["last"].strip()
        return {
            "id": raw["id"],
            "name": name,
            "email": raw["email"].strip().lower(),
            "active": raw["status"] == "ACTIVE",
            "source": "modern",
        }


class CustomerRepository:
    def __init__(self, adapters):
        self._adapters = list(adapters)
        self._cache = {}

    def find_by_id(self, customer_id):
        if customer_id in self._cache:
            return self._cache[customer_id]
        for adapter in self._adapters:
            customer = adapter.find_by_id(customer_id)
            if customer is not None:
                self._cache[customer_id] = customer
                return customer
        return None

    def find_active(self, ids):
        found = (self.find_by_id(i) for i in ids)
        return [c for c in found if c is not None and c["active"]]
`,
    javascript: `class LegacyCustomerAdapter {
  constructor(gateway) {
    this.gateway = gateway;
  }

  findById(id) {
    const raw = this.gateway.fetchCustomer(id);
    if (raw === null || raw === undefined) return null;
    return {
      id: String(raw.cust_id),
      name: raw.full_name.trim(),
      email: raw.mail.trim().toLowerCase(),
      active: raw.active === 'Y',
      source: 'legacy',
    };
  }
}

class ModernCustomerAdapter {
  constructor(gateway) {
    this.gateway = gateway;
  }

  findById(id) {
    let raw;
    try {
      raw = this.gateway.getUser(id);
    } catch {
      return null; // o contrato do repositório usa null para "não encontrado"
    }
    return {
      id: raw.id,
      name: \`\${raw.name.first.trim()} \${raw.name.last.trim()}\`,
      email: raw.email.trim().toLowerCase(),
      active: raw.status === 'ACTIVE',
      source: 'modern',
    };
  }
}

class CustomerRepository {
  #cache = new Map();

  constructor(adapters) {
    this.adapters = [...adapters];
  }

  findById(id) {
    if (this.#cache.has(id)) return this.#cache.get(id);
    for (const adapter of this.adapters) {
      const customer = adapter.findById(id);
      if (customer) {
        this.#cache.set(id, customer);
        return customer;
      }
    }
    return null;
  }

  findActive(ids) {
    return ids.map((id) => this.findById(id)).filter((c) => c && c.active);
  }
}
`,
    php: `<?php

interface CustomerSource
{
    public function findById(string $id): ?array;
}

final class LegacyCustomerAdapter implements CustomerSource
{
    public function __construct(private object $gateway) {}

    public function findById(string $id): ?array
    {
        $raw = $this->gateway->fetchCustomer($id);
        if ($raw === null) {
            return null;
        }
        return [
            'id' => (string) $raw['cust_id'],
            'name' => trim($raw['full_name']),
            'email' => strtolower(trim($raw['mail'])),
            'active' => $raw['active'] === 'Y',
            'source' => 'legacy',
        ];
    }
}

final class ModernCustomerAdapter implements CustomerSource
{
    public function __construct(private object $gateway) {}

    public function findById(string $id): ?array
    {
        try {
            $raw = $this->gateway->getUser($id);
        } catch (Throwable) {
            return null; // o contrato do repositório usa null para "não encontrado"
        }
        return [
            'id' => $raw['id'],
            'name' => trim($raw['name']['first']) . ' ' . trim($raw['name']['last']),
            'email' => strtolower(trim($raw['email'])),
            'active' => $raw['status'] === 'ACTIVE',
            'source' => 'modern',
        ];
    }
}

final class CustomerRepository
{
    private array $cache = [];

    /** @param CustomerSource[] $adapters */
    public function __construct(private array $adapters) {}

    public function findById(string $id): ?array
    {
        if (array_key_exists($id, $this->cache)) {
            return $this->cache[$id];
        }
        foreach ($this->adapters as $adapter) {
            $customer = $adapter->findById($id);
            if ($customer !== null) {
                return $this->cache[$id] = $customer;
            }
        }
        return null;
    }

    public function findActive(array $ids): array
    {
        $active = [];
        foreach ($ids as $id) {
            $customer = $this->findById($id);
            if ($customer !== null && $customer['active']) {
                $active[] = $customer;
            }
        }
        return $active;
    }
}
`,
  },
  solutionExplanation: `Cada **Adapter** conhece exatamente um formato externo e o traduz para o contrato interno — incluindo a **semântica de erro**: o gateway moderno sinaliza ausência com exceção, mas o contrato do repositório usa \`null\`. Traduzir isso na borda impede que detalhes de um fornecedor vazem para o domínio.

O **Repository** trabalha apenas com o contrato \`findById\`, então trocar a ordem das fontes, adicionar uma terceira ou remover o ERP não exige mudança nele. O cache guarda só resultados positivos: cachear ausências esconderia um cliente recém-cadastrado na fonte.`,
  tests: adapterTests,
});

export const lesson12: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Design Patterns (GoF)',
  summary: 'Os padrões mais usados no mercado: Strategy, Factory, Observer, Adapter e Repository.',
  content: {
    introduction: `Padrões de projeto são **soluções nomeadas para problemas recorrentes**. O valor deles está menos no código e mais no vocabulário: quando alguém diz "isso é um Strategy", o time inteiro entende a estrutura, os trade-offs e onde estender.

O catálogo original do livro *Design Patterns* (a "Gangue dos Quatro") tem 23 padrões, mas no dia a dia de aplicações web cinco aparecem o tempo todo: **Strategy**, **Factory**, **Observer**, **Adapter** e **Repository** (este último popularizado pelo DDD). Nesta aula você vai reconhecer o problema que cada um resolve — e o sinal de que você **não** precisa dele.`,
    sections: [
      {
        heading: 'Strategy: trocar o algoritmo sem trocar o cliente',
        explanation: `Use **Strategy** quando existe uma família de algoritmos intercambiáveis para a mesma tarefa: calcular frete, aplicar desconto, ordenar resultados, escolher um provedor. Cada algoritmo vira um objeto com o mesmo método, e o código cliente recebe "uma strategy" sem saber qual.

O sinal de que você precisa dele é um \`switch\` sobre um código que cresce a cada sprint. O sinal de que **não** precisa é um \`if\` com dois ramos estáveis — aí uma função simples é mais clara.

Em linguagens com funções de primeira classe, uma strategy pode ser apenas uma função. Use classe quando a strategy tiver configuração ou mais de um método.`,
        realWorldExample: `Marketplaces como Mercado Livre calculam várias cotações de frete para o mesmo carrinho e mostram a mais barata e a mais rápida. Cada transportadora é uma strategy com seu próprio cálculo; o checkout só compara resultados.`,
        diagramSvg: strategyDiagram,
        codeExample: {
          python: `from typing import Protocol


class SortStrategy(Protocol):
    def sort(self, products: list[dict]) -> list[dict]: ...


class CheapestFirst:
    def sort(self, products):
        return sorted(products, key=lambda p: p["price"])


class BestRated:
    def sort(self, products):
        return sorted(products, key=lambda p: -p["rating"])


def search(products, strategy: SortStrategy):
    return strategy.sort(products)


catalog = [{"name": "A", "price": 50, "rating": 4.1}, {"name": "B", "price": 30, "rating": 4.8}]
print([p["name"] for p in search(catalog, BestRated())])  # ['B', 'A']`,
          javascript: `const strategies = {
  cheapestFirst: (products) => [...products].sort((a, b) => a.price - b.price),
  bestRated: (products) => [...products].sort((a, b) => b.rating - a.rating),
};

function search(products, sortBy) {
  const strategy = strategies[sortBy] ?? strategies.cheapestFirst;
  return strategy(products);
}

const catalog = [
  { name: 'A', price: 50, rating: 4.1 },
  { name: 'B', price: 30, rating: 4.8 },
];
console.log(search(catalog, 'bestRated').map((p) => p.name)); // ['B', 'A']`,
          php: `<?php
interface SortStrategy
{
    public function sort(array $products): array;
}

final class CheapestFirst implements SortStrategy
{
    public function sort(array $products): array
    {
        usort($products, fn ($a, $b) => $a['price'] <=> $b['price']);
        return $products;
    }
}

final class BestRated implements SortStrategy
{
    public function sort(array $products): array
    {
        usort($products, fn ($a, $b) => $b['rating'] <=> $a['rating']);
        return $products;
    }
}

function search(array $products, SortStrategy $strategy): array
{
    return $strategy->sort($products);
}`,
        },
      },
      {
        heading: 'Factory: um lugar só para decidir "qual objeto criar"',
        explanation: `A **Factory** isola a decisão de criação. Sem ela, todo ponto do sistema que precisa de uma strategy repete o mesmo \`switch\` para instanciá-la. Com ela, a decisão vive num registro (\`código → construtor\`) e o restante do código pede pelo nome.

Há variações: *Simple Factory* (uma função), *Factory Method* (subclasses decidem o tipo criado) e *Abstract Factory* (famílias de objetos relacionados). Comece sempre pela mais simples — uma função com um dicionário resolve a grande maioria dos casos.`,
        realWorldExample: `SDKs de nuvem expõem fábricas como \`createClient('s3')\` ou \`storage.disk('local')\` (Laravel). A aplicação troca o driver de armazenamento por configuração, sem mudar uma linha de código de negócio.`,
        codeExample: {
          python: `class LocalDisk:
    def put(self, path, data):
        print(f"gravando {path} no disco")


class S3Bucket:
    def __init__(self, bucket):
        self.bucket = bucket

    def put(self, path, data):
        print(f"enviando {path} para s3://{self.bucket}")


DRIVERS = {
    "local": lambda cfg: LocalDisk(),
    "s3": lambda cfg: S3Bucket(cfg["bucket"]),
}


def make_storage(cfg):
    try:
        return DRIVERS[cfg["driver"]](cfg)
    except KeyError:
        raise ValueError(f"driver desconhecido: {cfg['driver']}")


make_storage({"driver": "s3", "bucket": "faturas"}).put("nf-1.pdf", b"...")`,
          javascript: `class LocalDisk {
  put(path) {
    console.log(\`gravando \${path} no disco\`);
  }
}

class S3Bucket {
  constructor(bucket) {
    this.bucket = bucket;
  }

  put(path) {
    console.log(\`enviando \${path} para s3://\${this.bucket}\`);
  }
}

const DRIVERS = {
  local: () => new LocalDisk(),
  s3: (cfg) => new S3Bucket(cfg.bucket),
};

function makeStorage(cfg) {
  const create = DRIVERS[cfg.driver];
  if (!create) throw new Error(\`driver desconhecido: \${cfg.driver}\`);
  return create(cfg);
}

makeStorage({ driver: 's3', bucket: 'faturas' }).put('nf-1.pdf');`,
          php: `<?php
interface Storage { public function put(string $path, string $data): void; }

final class StorageFactory
{
    /** @var array<string, Closure(array): Storage> */
    private array $drivers;

    public function __construct()
    {
        $this->drivers = [
            'local' => fn (array $cfg) => new LocalDisk(),
            's3' => fn (array $cfg) => new S3Bucket($cfg['bucket']),
        ];
    }

    public function make(array $cfg): Storage
    {
        $create = $this->drivers[$cfg['driver']]
            ?? throw new InvalidArgumentException("driver desconhecido: {$cfg['driver']}");
        return $create($cfg);
    }
}`,
        },
      },
      {
        heading: 'Observer: quem publica não conhece quem reage',
        explanation: `O **Observer** (ou *publish/subscribe* em memória) permite que vários interessados reajam a um acontecimento sem que o emissor os conheça. O serviço de pedidos publica "pedido pago"; e-mail, estoque e fidelidade se inscrevem.

Três decisões importam ao implementar:
- **Isolamento de falhas**: um assinante com erro não pode derrubar os outros.
- **Ordem**: defina e documente (normalmente a ordem de inscrição).
- **Ciclo de vida**: toda inscrição precisa de um jeito de ser cancelada, senão você cria vazamentos de memória — o bug clássico de listeners em front-end.

Observer em memória é síncrono e some se o processo cair. Para garantias entre serviços, você vai usar filas e o padrão Outbox na Fase 4.`,
        realWorldExample: `O React, o Node.js (\`EventEmitter\`) e o Laravel (\`Event::dispatch\`) são construídos sobre Observer. Em um checkout, o evento \`OrderPaid\` dispara envio de nota fiscal, pontos de fidelidade e analytics sem acoplar esses módulos ao pagamento.`,
        codeExample: {
          python: `class EventBus:
    def __init__(self):
        self._handlers = {}

    def subscribe(self, event, handler):
        self._handlers.setdefault(event, []).append(handler)
        return lambda: self._handlers[event].remove(handler)

    def emit(self, event, payload):
        for handler in list(self._handlers.get(event, [])):
            try:
                handler(payload)
            except Exception as err:
                print(f"handler falhou: {err}")  # isola a falha


bus = EventBus()
bus.subscribe("order.paid", lambda o: print("enviar NF de", o["id"]))
bus.subscribe("order.paid", lambda o: print("somar pontos para", o["customer"]))
bus.emit("order.paid", {"id": 42, "customer": "ana"})`,
          javascript: `import { EventEmitter } from 'node:events';

const bus = new EventEmitter();

const sendInvoice = (order) => console.log('enviar NF de', order.id);
bus.on('order.paid', sendInvoice);
bus.once('order.paid', () => console.log('primeira compra!'));

bus.emit('order.paid', { id: 42 });
bus.off('order.paid', sendInvoice); // sempre ofereça cancelamento`,
          php: `<?php
final class EventBus
{
    private array $handlers = [];

    public function subscribe(string $event, callable $handler): Closure
    {
        $this->handlers[$event][] = $handler;
        $key = array_key_last($this->handlers[$event]);
        return function () use ($event, $key) { unset($this->handlers[$event][$key]); };
    }

    public function emit(string $event, array $payload): void
    {
        foreach ($this->handlers[$event] ?? [] as $handler) {
            try {
                $handler($payload);
            } catch (Throwable $e) {
                error_log("handler falhou: {$e->getMessage()}");
            }
        }
    }
}`,
        },
      },
      {
        heading: 'Adapter e Repository: proteger o domínio do mundo externo',
        explanation: `O **Adapter** converte a interface de algo que você não controla (um SDK, uma API, um ERP legado) para a interface que o seu código espera. Ele traduz nomes de campos, tipos, unidades e — o mais esquecido — **a forma de sinalizar erros**.

O **Repository** é um adapter especializado em persistência: ele oferece uma interface de "coleção em memória" (\`findById\`, \`save\`, \`findActive\`) e esconde se os dados estão em SQL, Redis, uma API ou um arquivo. Regra prática: os métodos do repositório falam a **linguagem do negócio** (\`findOverdueInvoices\`), não a do banco (\`selectWhereStatusEquals\`).

Juntos, eles formam a primeira linha de defesa da sua regra de negócio. Você vai ver essa ideia levada ao extremo na Arquitetura Hexagonal.`,
        realWorldExample: `Ao integrar dois gateways de pagamento (um devolve \`{ "status": "approved" }\`, outro \`{ "ok": true, "code": "00" }\`), um adapter por gateway devolve o mesmo \`PaymentResult\`. Trocar de gateway vira uma mudança de configuração, não uma refatoração.`,
        codeExample: {
          python: `class ViaCepAdapter:
    """Traduz a resposta da API ViaCEP para o formato interno."""

    def __init__(self, http):
        self._http = http

    def find(self, cep):
        data = self._http.get_json(f"https://viacep.com.br/ws/{cep}/json/")
        if data.get("erro"):
            return None
        return {"street": data["logradouro"], "city": data["localidade"], "state": data["uf"]}


class InMemoryAddressRepository:
    def __init__(self):
        self._rows = {}

    def save(self, customer_id, address):
        self._rows[customer_id] = dict(address)

    def find_by_customer(self, customer_id):
        return self._rows.get(customer_id)`,
          javascript: `class ViaCepAdapter {
  // Traduz a resposta da API ViaCEP para o formato interno.
  constructor(http) {
    this.http = http;
  }

  async find(cep) {
    const data = await this.http.getJson(\`https://viacep.com.br/ws/\${cep}/json/\`);
    if (data.erro) return null;
    return { street: data.logradouro, city: data.localidade, state: data.uf };
  }
}

class InMemoryAddressRepository {
  #rows = new Map();

  save(customerId, address) {
    this.#rows.set(customerId, { ...address });
  }

  findByCustomer(customerId) {
    return this.#rows.get(customerId) ?? null;
  }
}`,
          php: `<?php
interface AddressLookup { public function find(string $cep): ?array; }

final class ViaCepAdapter implements AddressLookup
{
    public function __construct(private HttpClient $http) {}

    public function find(string $cep): ?array
    {
        $data = $this->http->getJson("https://viacep.com.br/ws/{$cep}/json/");
        if (!empty($data['erro'])) {
            return null;
        }
        return ['street' => $data['logradouro'], 'city' => $data['localidade'], 'state' => $data['uf']];
    }
}`,
        },
      },
    ],
    keyTakeaways: [
      'Strategy substitui um switch que cresce; em linguagens com funções de primeira classe, uma função pode ser a strategy.',
      'Factory concentra a decisão de criação num registro código → construtor.',
      'Observer desacopla emissor e reações; isole falhas e sempre ofereça cancelamento.',
      'Adapter traduz formatos, tipos e semântica de erro de sistemas externos.',
      'Repository oferece uma interface de coleção na linguagem do negócio e esconde a tecnologia de persistência.',
      'Comece pelo design mais simples e introduza o padrão quando o problema que ele resolve aparecer de verdade.',
    ],
  },
  exercises: [ex121, ex122, ex123],
};
