import { defineExercise } from '../../harness/build';
import { fail, fake, ok, ref, type Step, type TestCase } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { hexagonalDiagram } from '../diagrams';

const LESSON = 'l2-2';
const PHASE = 'phase-2';

/* ------------------------------------------------------------------ */
/* 2.2.1 — Driving & driven ports: checkout                            */
/* ------------------------------------------------------------------ */

const alpha = (script: Parameters<typeof fake>[1]['x']) => fake('alpha', { createCharge: script });
const beta = (script: Parameters<typeof fake>[1]['x']) => fake('beta', { pay: script });

const checkoutWith = (alphaScript = [ok({ id: 'A-1', ok: true })], betaScript = [ok({ tx: 'B-9', status: 'approved' })], defaultProvider = 'alpha'): Step[] => [
  { new: 'AlphaPayAdapter', args: [alpha(alphaScript)], as: 'a' },
  { new: 'BetaPayAdapter', args: [beta(betaScript)], as: 'b' },
  { new: 'CheckoutService', args: [{ alpha: ref('a'), beta: ref('b') }, fake('orders', { save: [] }), defaultProvider], as: 'checkout' },
];

const ex221 = defineExercise({
  id: 'ex-2-2-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Núcleo de checkout com portas e dois adaptadores',
  difficulty: 'Intermediário',
  description: `A loja precisa trocar de gateway de pagamento sem reescrever o checkout. Hoje o \`CheckoutService\` chama o SDK da AlphaPay diretamente, e a negociação com a BetaPay está parada porque "mexer no checkout é arriscado".

Construa um núcleo com uma **porta de saída** \`charge(amountCents, orderId) → { transactionId }\` e dois **adaptadores**:

**\`AlphaPayAdapter(client)\`** — \`client.createCharge({ value_cents, ref })\` devolve \`{ id, ok: true }\` ou \`{ id, ok: false, reason }\`.
**\`BetaPayAdapter(client)\`** — \`client.pay(amountReais, ref)\` recebe o valor como **texto em reais com 2 casas** (\`1050\` → \`'10.50'\`) e devolve \`{ tx, status: 'approved' | 'refused' }\`.

Os dois implementam \`charge\`; recusa do provedor lança \`PaymentDeclinedError\`. Erros técnicos (timeout) **não** são traduzidos.

**\`CheckoutService(gateways, orders, defaultProvider)\`** — \`gateways\` é um mapa \`nome → adaptador\`; \`orders.save(order)\` é a porta de persistência.
- \`placeOrder({ orderId, amount, provider? })\`:
  - \`amount\` não positivo → \`InvalidAmountError\`; provedor desconhecido → \`UnknownProviderError\` (nada é cobrado nem salvo).
  - Aprovado → \`{ orderId, status: 'paid', provider, transactionId }\`.
  - \`PaymentDeclinedError\` → \`{ orderId, status: 'declined', provider, transactionId: null }\`.
  - Salva o resultado com \`orders.save\` nos dois casos e o devolve. Outros erros são propagados sem salvar.
- \`switchDefaultProvider(name)\` troca o provedor padrão (desconhecido → \`UnknownProviderError\`).`,
  examples: [
    { input: "BetaPayAdapter(client).charge(1050, 'o1')", output: "{ transactionId: 'B-9' }", explanation: "O cliente recebeu pay('10.50', 'o1')." },
    {
      input: "checkout.placeOrder({ orderId: 'o1', amount: 1050 })",
      output: "{ orderId: 'o1', status: 'paid', provider: 'alpha', transactionId: 'A-1' }",
    },
  ],
  constraints: ['O CheckoutService não conhece AlphaPay nem BetaPay: só o contrato charge().', 'Valores em centavos inteiros.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class PaymentDeclinedError(Exception):
    pass


class UnknownProviderError(LookupError):
    pass


class InvalidAmountError(ValueError):
    pass


class AlphaPayAdapter:
    def __init__(self, client):
        self._client = client

    def charge(self, amount_cents, order_id):
        raise NotImplementedError


class BetaPayAdapter:
    def __init__(self, client):
        self._client = client

    def charge(self, amount_cents, order_id):
        raise NotImplementedError


class CheckoutService:
    def __init__(self, gateways, orders, default_provider):
        raise NotImplementedError

    def place_order(self, command):
        raise NotImplementedError

    def switch_default_provider(self, name):
        raise NotImplementedError
`,
    javascript: `class PaymentDeclinedError extends Error {}
class UnknownProviderError extends Error {}
class InvalidAmountError extends Error {}

class AlphaPayAdapter {
  constructor(client) {
    this.client = client;
  }

  charge(amountCents, orderId) {}
}

class BetaPayAdapter {
  constructor(client) {
    this.client = client;
  }

  charge(amountCents, orderId) {}
}

class CheckoutService {
  constructor(gateways, orders, defaultProvider) {}

  placeOrder({ orderId, amount, provider }) {}

  switchDefaultProvider(name) {}
}
`,
    php: `<?php

class PaymentDeclinedError extends RuntimeException {}
class UnknownProviderError extends InvalidArgumentException {}
class InvalidAmountError extends InvalidArgumentException {}

interface PaymentGateway
{
    /** @return array{transactionId: string} */
    public function charge(int $amountCents, string $orderId): array;
}

class AlphaPayAdapter
{
    public function __construct(private object $client) {}

    public function charge(int $amountCents, string $orderId): array
    {
        throw new Exception('Não implementado');
    }
}

class BetaPayAdapter
{
    public function __construct(private object $client) {}

    public function charge(int $amountCents, string $orderId): array
    {
        throw new Exception('Não implementado');
    }
}

class CheckoutService
{
    public function __construct(array $gateways, object $orders, string $defaultProvider)
    {
        throw new Exception('Não implementado');
    }

    public function placeOrder(array $command): array
    {
        throw new Exception('Não implementado');
    }

    public function switchDefaultProvider(string $name): void
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class PaymentDeclinedError(Exception):
    pass


class UnknownProviderError(LookupError):
    pass


class InvalidAmountError(ValueError):
    pass


class AlphaPayAdapter:
    def __init__(self, client):
        self._client = client

    def charge(self, amount_cents, order_id):
        response = self._client.create_charge({"value_cents": amount_cents, "ref": order_id})
        if not response["ok"]:
            raise PaymentDeclinedError(response.get("reason", "recusado"))
        return {"transactionId": response["id"]}


class BetaPayAdapter:
    def __init__(self, client):
        self._client = client

    def charge(self, amount_cents, order_id):
        reais = f"{amount_cents // 100}.{amount_cents % 100:02d}"
        response = self._client.pay(reais, order_id)
        if response["status"] != "approved":
            raise PaymentDeclinedError("recusado pela BetaPay")
        return {"transactionId": response["tx"]}


class CheckoutService:
    def __init__(self, gateways, orders, default_provider):
        self._gateways = dict(gateways)
        self._orders = orders
        self._default = self._ensure_known(default_provider)

    def _ensure_known(self, name):
        if name not in self._gateways:
            raise UnknownProviderError(f"provedor desconhecido: {name}")
        return name

    def place_order(self, command):
        amount = command["amount"]
        if amount <= 0:
            raise InvalidAmountError("o valor deve ser positivo")
        provider = self._ensure_known(command.get("provider") or self._default)
        order_id = command["orderId"]
        try:
            transaction = self._gateways[provider].charge(amount, order_id)
            result = {"orderId": order_id, "status": "paid", "provider": provider, "transactionId": transaction["transactionId"]}
        except PaymentDeclinedError:
            result = {"orderId": order_id, "status": "declined", "provider": provider, "transactionId": None}
        self._orders.save(result)
        return result

    def switch_default_provider(self, name):
        self._default = self._ensure_known(name)
`,
    javascript: `class PaymentDeclinedError extends Error {}
class UnknownProviderError extends Error {}
class InvalidAmountError extends Error {}

class AlphaPayAdapter {
  constructor(client) {
    this.client = client;
  }

  charge(amountCents, orderId) {
    const response = this.client.createCharge({ value_cents: amountCents, ref: orderId });
    if (!response.ok) throw new PaymentDeclinedError(response.reason ?? 'recusado');
    return { transactionId: response.id };
  }
}

class BetaPayAdapter {
  constructor(client) {
    this.client = client;
  }

  charge(amountCents, orderId) {
    const reais = \`\${Math.floor(amountCents / 100)}.\${String(amountCents % 100).padStart(2, '0')}\`;
    const response = this.client.pay(reais, orderId);
    if (response.status !== 'approved') throw new PaymentDeclinedError('recusado pela BetaPay');
    return { transactionId: response.tx };
  }
}

class CheckoutService {
  #gateways;
  #orders;
  #default;

  constructor(gateways, orders, defaultProvider) {
    this.#gateways = new Map(Object.entries(gateways));
    this.#orders = orders;
    this.#default = this.#ensureKnown(defaultProvider);
  }

  #ensureKnown(name) {
    if (!this.#gateways.has(name)) throw new UnknownProviderError(\`provedor desconhecido: \${name}\`);
    return name;
  }

  placeOrder({ orderId, amount, provider }) {
    if (!(amount > 0)) throw new InvalidAmountError('o valor deve ser positivo');
    const chosen = this.#ensureKnown(provider ?? this.#default);
    let result;
    try {
      const { transactionId } = this.#gateways.get(chosen).charge(amount, orderId);
      result = { orderId, status: 'paid', provider: chosen, transactionId };
    } catch (err) {
      if (!(err instanceof PaymentDeclinedError)) throw err;
      result = { orderId, status: 'declined', provider: chosen, transactionId: null };
    }
    this.#orders.save(result);
    return result;
  }

  switchDefaultProvider(name) {
    this.#default = this.#ensureKnown(name);
  }
}
`,
    php: `<?php

class PaymentDeclinedError extends RuntimeException {}
class UnknownProviderError extends InvalidArgumentException {}
class InvalidAmountError extends InvalidArgumentException {}

interface PaymentGateway
{
    public function charge(int $amountCents, string $orderId): array;
}

final class AlphaPayAdapter implements PaymentGateway
{
    public function __construct(private object $client) {}

    public function charge(int $amountCents, string $orderId): array
    {
        $response = $this->client->createCharge(['value_cents' => $amountCents, 'ref' => $orderId]);
        if (!$response['ok']) {
            throw new PaymentDeclinedError($response['reason'] ?? 'recusado');
        }
        return ['transactionId' => $response['id']];
    }
}

final class BetaPayAdapter implements PaymentGateway
{
    public function __construct(private object $client) {}

    public function charge(int $amountCents, string $orderId): array
    {
        $reais = sprintf('%d.%02d', intdiv($amountCents, 100), $amountCents % 100);
        $response = $this->client->pay($reais, $orderId);
        if ($response['status'] !== 'approved') {
            throw new PaymentDeclinedError('recusado pela BetaPay');
        }
        return ['transactionId' => $response['tx']];
    }
}

final class CheckoutService
{
    private string $default;

    /** @param array<string, object> $gateways */
    public function __construct(private array $gateways, private object $orders, string $defaultProvider)
    {
        $this->default = $this->ensureKnown($defaultProvider);
    }

    private function ensureKnown(string $name): string
    {
        if (!array_key_exists($name, $this->gateways)) {
            throw new UnknownProviderError("provedor desconhecido: {$name}");
        }
        return $name;
    }

    public function placeOrder(array $command): array
    {
        if ($command['amount'] <= 0) {
            throw new InvalidAmountError('o valor deve ser positivo');
        }
        $provider = $this->ensureKnown($command['provider'] ?? $this->default);
        $orderId = $command['orderId'];
        try {
            $transaction = $this->gateways[$provider]->charge($command['amount'], $orderId);
            $result = ['orderId' => $orderId, 'status' => 'paid', 'provider' => $provider, 'transactionId' => $transaction['transactionId']];
        } catch (PaymentDeclinedError) {
            $result = ['orderId' => $orderId, 'status' => 'declined', 'provider' => $provider, 'transactionId' => null];
        }
        $this->orders->save($result);
        return $result;
    }

    public function switchDefaultProvider(string $name): void
    {
        $this->default = $this->ensureKnown($name);
    }
}
`,
  },
  solutionExplanation: `O \`CheckoutService\` depende apenas do **contrato da porta** (\`charge\`) e de um mapa de nomes para adaptadores — por isso aceita até um adaptador que ele nunca viu. Toda a variação entre provedores (formato do valor, nome dos campos, como sinalizam recusa) fica **dentro do adaptador**, que traduz a recusa para um erro do domínio (\`PaymentDeclinedError\`).

O núcleo distingue dois tipos de falha: **recusa** é um resultado de negócio esperado (pedido \`declined\`, salvo e devolvido); **erro técnico** é exceção e sobe sem salvar nada, para que uma camada externa decida se tenta de novo. Validar valor e provedor antes de cobrar garante que nenhuma entrada inválida gere cobrança.`,
  tests: [
    {
      name: 'AlphaPay traduz a cobrança',
      hidden: false,
      steps: [
        { new: 'AlphaPayAdapter', args: [alpha([ok({ id: 'A-1', ok: true })])], as: 'a' },
        { call: 'a.charge', args: [1050, 'o1'], expect: { transactionId: 'A-1' } },
        { spy: 'alpha.createCharge', calls: [[{ value_cents: 1050, ref: 'o1' }]] },
      ],
    },
    {
      name: 'BetaPay recebe o valor em reais',
      hidden: false,
      steps: [
        { new: 'BetaPayAdapter', args: [beta([ok({ tx: 'B-9', status: 'approved' })])], as: 'b' },
        { call: 'b.charge', args: [1050, 'o1'], expect: { transactionId: 'B-9' } },
        { spy: 'beta.pay', calls: [['10.50', 'o1']] },
      ],
    },
    {
      name: 'Checkout usa o provedor padrão',
      hidden: false,
      steps: [
        ...checkoutWith(),
        { call: 'checkout.placeOrder', args: [{ orderId: 'o1', amount: 1050 }], expect: { orderId: 'o1', status: 'paid', provider: 'alpha', transactionId: 'A-1' } },
        { spy: 'orders.save', calls: [[{ orderId: 'o1', status: 'paid', provider: 'alpha', transactionId: 'A-1' }]] },
      ],
    },
    {
      name: 'Provedor explícito no pedido',
      steps: [
        ...checkoutWith(),
        { call: 'checkout.placeOrder', args: [{ orderId: 'o2', amount: 990, provider: 'beta' }], expect: { orderId: 'o2', status: 'paid', provider: 'beta', transactionId: 'B-9' } },
        { spy: 'alpha.createCharge', calls: [] },
      ],
    },
    {
      name: 'AlphaPay recusada vira PaymentDeclinedError',
      steps: [
        { new: 'AlphaPayAdapter', args: [alpha([ok({ id: 'A-2', ok: false, reason: 'saldo insuficiente' })])], as: 'a' },
        { call: 'a.charge', args: [100, 'o1'], throws: 'PaymentDeclinedError' },
      ],
    },
    {
      name: 'Recusa gera pedido declined e é salva',
      steps: [
        ...checkoutWith([ok({ id: 'A-2', ok: false, reason: 'cartão bloqueado' })]),
        { call: 'checkout.placeOrder', args: [{ orderId: 'o3', amount: 500 }], expect: { orderId: 'o3', status: 'declined', provider: 'alpha', transactionId: null } },
        { spy: 'orders.save', calls: [[{ orderId: 'o3', status: 'declined', provider: 'alpha', transactionId: null }]] },
      ],
    },
    {
      name: 'Troca do provedor padrão',
      steps: [
        ...checkoutWith(),
        { call: 'checkout.switchDefaultProvider', args: ['beta'] },
        { call: 'checkout.placeOrder', args: [{ orderId: 'o4', amount: 100 }], expect: { orderId: 'o4', status: 'paid', provider: 'beta', transactionId: 'B-9' } },
      ],
    },
    {
      name: 'Provedor desconhecido no pedido',
      steps: [...checkoutWith(), { call: 'checkout.placeOrder', args: [{ orderId: 'o5', amount: 100, provider: 'gama' }], throws: 'UnknownProviderError' }, { spy: 'orders.save', calls: [] }],
    },
    { name: 'Troca para provedor desconhecido', steps: [...checkoutWith(), { call: 'checkout.switchDefaultProvider', args: ['gama'], throws: 'UnknownProviderError' }] },
    {
      name: 'Valor zero não cobra',
      steps: [...checkoutWith(), { call: 'checkout.placeOrder', args: [{ orderId: 'o6', amount: 0 }], throws: 'InvalidAmountError' }, { spy: 'alpha.createCharge', calls: [] }],
    },
    {
      name: 'BetaPay formata centavos e milhares',
      steps: [
        { new: 'BetaPayAdapter', args: [beta([ok({ tx: 'B-1', status: 'approved' })])], as: 'b' },
        { call: 'b.charge', args: [5, 'x'] },
        { call: 'b.charge', args: [123456, 'y'] },
        { spy: 'beta.pay', calls: [['0.05', 'x'], ['1234.56', 'y']] },
      ],
    },
    {
      name: 'BetaPay recusada vira pedido declined',
      steps: [
        ...checkoutWith(undefined, [ok({ tx: 'B-2', status: 'refused' })], 'beta'),
        { call: 'checkout.placeOrder', args: [{ orderId: 'o7', amount: 700 }], expect: { orderId: 'o7', status: 'declined', provider: 'beta', transactionId: null } },
      ],
    },
    {
      name: 'Erro técnico é propagado sem salvar',
      steps: [...checkoutWith([fail('timeout')]), { call: 'checkout.placeOrder', args: [{ orderId: 'o8', amount: 700 }], throws: true }, { spy: 'orders.save', calls: [] }],
    },
    {
      name: 'Aceita qualquer adaptador que cumpra a porta',
      steps: [
        { new: 'CheckoutService', args: [{ fakepay: fake('fp', { charge: [ok({ transactionId: 'F-1' })] }) }, fake('orders', { save: [] }), 'fakepay'], as: 'checkout' },
        { call: 'checkout.placeOrder', args: [{ orderId: 'o9', amount: 1 }], expect: { orderId: 'o9', status: 'paid', provider: 'fakepay', transactionId: 'F-1' } },
        { spy: 'fp.charge', calls: [[1, 'o9']] },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 2.2.2 — Retry & Fallback                                            */
/* ------------------------------------------------------------------ */

const TEMP = fail('TEMPORARY: timeout');
const resilient = (primary: Parameters<typeof fake>[1]['x'], secondary: Parameters<typeof fake>[1]['x'], maxRetries: number): Step => ({
  new: 'ResilientGateway',
  args: [fake('primary', { charge: primary }), fake('secondary', { charge: secondary }), maxRetries],
  as: 'gw',
});

const ex222 = defineExercise({
  id: 'ex-2-2-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Adaptador resiliente com retry e fallback',
  difficulty: 'Avançado',
  description: `O gateway principal tem picos de timeout. O time quer **tentar de novo** em falhas temporárias e, se não adiantar, **cair para um provedor secundário** — mas nunca repetir uma cobrança que foi **recusada** (isso irrita o cliente e o banco).

Implemente \`ResilientGateway(primary, secondary, maxRetries)\`, que também cumpre a porta \`charge(amount)\`:

- Tenta o \`primary\` até \`1 + maxRetries\` vezes; se esgotar, faz o mesmo com o \`secondary\`.
- Um erro é **temporário** quando a mensagem começa com \`TEMPORARY\` (exatamente assim, maiúsculo): só ele é retentado.
- Qualquer outro erro é **permanente**: lança \`PaymentDeclinedError\` imediatamente, sem novas tentativas e sem fallback.
- Se os dois provedores esgotarem as tentativas, lança \`AllProvidersFailedError\`.
- Sucesso devolve \`{ provider: 'primary' | 'secondary', attempts, result }\`, onde \`attempts\` soma as tentativas nos dois provedores e \`result\` é o retorno do provedor.
- \`stats()\` → \`{ calls, primaryFailures, secondaryFailures, fallbacks }\` acumulados (\`fallbacks\` conta quantas chamadas precisaram ir para o secundário).`,
  examples: [
    { input: "primary falha 'TEMPORARY: timeout' e depois aprova; maxRetries = 2", output: "{ provider: 'primary', attempts: 2, result: {...} }" },
    { input: "primary lança 'DECLINED: cartão bloqueado'", output: 'PaymentDeclinedError, sem retry e sem chamar o secundário' },
  ],
  constraints: ['Não use sleep: o backoff real fica fora do escopo deste exercício.', 'maxRetries >= 0.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class PaymentDeclinedError(Exception):
    pass


class AllProvidersFailedError(Exception):
    pass


class ResilientGateway:
    def __init__(self, primary, secondary, max_retries):
        raise NotImplementedError

    def charge(self, amount):
        raise NotImplementedError

    def stats(self):
        raise NotImplementedError
`,
    javascript: `class PaymentDeclinedError extends Error {}
class AllProvidersFailedError extends Error {}

class ResilientGateway {
  constructor(primary, secondary, maxRetries) {}

  charge(amount) {}

  stats() {}
}
`,
    php: `<?php

class PaymentDeclinedError extends RuntimeException {}
class AllProvidersFailedError extends RuntimeException {}

class ResilientGateway
{
    public function __construct(object $primary, object $secondary, int $maxRetries)
    {
        throw new Exception('Não implementado');
    }

    public function charge(int $amount): array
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
    python: `class PaymentDeclinedError(Exception):
    pass


class AllProvidersFailedError(Exception):
    pass


def _is_temporary(error):
    return str(error).startswith("TEMPORARY")


class ResilientGateway:
    def __init__(self, primary, secondary, max_retries):
        self._providers = [("primary", primary), ("secondary", secondary)]
        self._max_retries = max_retries
        self._stats = {"calls": 0, "primaryFailures": 0, "secondaryFailures": 0, "fallbacks": 0}

    def charge(self, amount):
        self._stats["calls"] += 1
        attempts = 0
        for name, provider in self._providers:
            if name == "secondary":
                self._stats["fallbacks"] += 1
            for _ in range(1 + self._max_retries):
                attempts += 1
                try:
                    result = provider.charge(amount)
                    return {"provider": name, "attempts": attempts, "result": result}
                except Exception as err:
                    self._stats[name + "Failures"] += 1
                    if not _is_temporary(err):
                        raise PaymentDeclinedError(str(err)) from err
        raise AllProvidersFailedError(f"falhou após {attempts} tentativas")

    def stats(self):
        return dict(self._stats)
`,
    javascript: `class PaymentDeclinedError extends Error {}
class AllProvidersFailedError extends Error {}

const isTemporary = (err) => String(err?.message ?? err).startsWith('TEMPORARY');

class ResilientGateway {
  #providers;
  #maxRetries;
  #stats = { calls: 0, primaryFailures: 0, secondaryFailures: 0, fallbacks: 0 };

  constructor(primary, secondary, maxRetries) {
    this.#providers = [['primary', primary], ['secondary', secondary]];
    this.#maxRetries = maxRetries;
  }

  charge(amount) {
    this.#stats.calls++;
    let attempts = 0;
    for (const [name, provider] of this.#providers) {
      if (name === 'secondary') this.#stats.fallbacks++;
      for (let i = 0; i <= this.#maxRetries; i++) {
        attempts++;
        try {
          return { provider: name, attempts, result: provider.charge(amount) };
        } catch (err) {
          this.#stats[\`\${name}Failures\`]++;
          if (!isTemporary(err)) throw new PaymentDeclinedError(String(err?.message ?? err));
        }
      }
    }
    throw new AllProvidersFailedError(\`falhou após \${attempts} tentativas\`);
  }

  stats() {
    return { ...this.#stats };
  }
}
`,
    php: `<?php

class PaymentDeclinedError extends RuntimeException {}
class AllProvidersFailedError extends RuntimeException {}

final class ResilientGateway
{
    private array $providers;
    private array $stats = ['calls' => 0, 'primaryFailures' => 0, 'secondaryFailures' => 0, 'fallbacks' => 0];

    public function __construct(object $primary, object $secondary, private int $maxRetries)
    {
        $this->providers = ['primary' => $primary, 'secondary' => $secondary];
    }

    public function charge(int $amount): array
    {
        $this->stats['calls']++;
        $attempts = 0;
        foreach ($this->providers as $name => $provider) {
            if ($name === 'secondary') {
                $this->stats['fallbacks']++;
            }
            for ($i = 0; $i <= $this->maxRetries; $i++) {
                $attempts++;
                try {
                    return ['provider' => $name, 'attempts' => $attempts, 'result' => $provider->charge($amount)];
                } catch (Throwable $e) {
                    $this->stats[$name . 'Failures']++;
                    if (!str_starts_with($e->getMessage(), 'TEMPORARY')) {
                        throw new PaymentDeclinedError($e->getMessage(), 0, $e);
                    }
                }
            }
        }
        throw new AllProvidersFailedError("falhou após {$attempts} tentativas");
    }

    public function stats(): array
    {
        return $this->stats;
    }
}
`,
  },
  solutionExplanation: `O decorador percorre uma **lista ordenada de provedores** e, para cada um, um laço de tentativas. Isso mantém primário e secundário com exatamente a mesma política e faz "adicionar um terceiro provedor" virar uma linha.

A classificação do erro é a decisão mais importante: **temporário** (timeout, 503) pode ser repetido; **permanente** (recusa, dados inválidos) precisa parar tudo, inclusive o fallback — cobrar o cliente no segundo provedor depois de o primeiro ter recusado o cartão é um bug de negócio, não resiliência. Como o \`ResilientGateway\` também implementa \`charge\`, o checkout não percebe a diferença: é o padrão **Decorator** aplicado a um adaptador.`,
  tests: [
    {
      name: 'Sucesso na primeira tentativa',
      hidden: false,
      steps: [resilient([ok({ id: 'p1' })], [], 2), { call: 'gw.charge', args: [100], expect: { provider: 'primary', attempts: 1, result: { id: 'p1' } } }, { spy: 'secondary.charge', calls: [] }],
    },
    {
      name: 'Retry em falha temporária',
      hidden: false,
      steps: [resilient([TEMP, ok({ id: 'p2' })], [], 2), { call: 'gw.charge', args: [100], expect: { provider: 'primary', attempts: 2, result: { id: 'p2' } } }],
    },
    {
      name: 'Fallback para o secundário',
      hidden: false,
      steps: [
        resilient([TEMP], [ok({ id: 's1' })], 1),
        { call: 'gw.charge', args: [100], expect: { provider: 'secondary', attempts: 3, result: { id: 's1' } } },
        { spy: 'primary.charge', calls: [[100], [100]] },
      ],
    },
    {
      name: 'Todos os provedores falham',
      steps: [
        resilient([TEMP], [TEMP], 2),
        { call: 'gw.charge', args: [100], throws: 'AllProvidersFailedError' },
        { spy: 'primary.charge', calls: [[100], [100], [100]] },
        { spy: 'secondary.charge', calls: [[100], [100], [100]] },
      ],
    },
    {
      name: 'Recusa permanente não tem retry nem fallback',
      steps: [
        resilient([fail('DECLINED: cartão bloqueado')], [ok({ id: 's1' })], 3),
        { call: 'gw.charge', args: [100], throws: 'PaymentDeclinedError' },
        { spy: 'primary.charge', calls: [[100]] },
        { spy: 'secondary.charge', calls: [] },
      ],
    },
    {
      name: 'Recusa no secundário também é permanente',
      steps: [resilient([TEMP], [TEMP, fail('DECLINED')], 1), { call: 'gw.charge', args: [100], throws: 'PaymentDeclinedError' }, { spy: 'secondary.charge', calls: [[100], [100]] }],
    },
    {
      name: 'maxRetries zero tenta uma vez em cada',
      steps: [resilient([TEMP], [ok({ id: 's' })], 0), { call: 'gw.charge', args: [100], expect: { provider: 'secondary', attempts: 2, result: { id: 's' } } }],
    },
    {
      name: 'Estatísticas acumuladas',
      steps: [
        resilient([ok({ id: 'p' }), TEMP, TEMP], [ok({ id: 's' })], 1),
        { call: 'gw.charge', args: [100] },
        { call: 'gw.charge', args: [200] },
        { call: 'gw.stats', expect: { calls: 2, primaryFailures: 2, secondaryFailures: 0, fallbacks: 1 } },
      ],
    },
    { name: 'Valor é repassado ao provedor', steps: [resilient([ok({ id: 'p' })], [], 0), { call: 'gw.charge', args: [4990] }, { spy: 'primary.charge', calls: [[4990]] }] },
    { name: 'Mensagem exatamente TEMPORARY é retentada', steps: [resilient([fail('TEMPORARY'), ok({ id: 'p' })], [], 1), { call: 'gw.charge', args: [1], expect: { provider: 'primary', attempts: 2, result: { id: 'p' } } }] },
    { name: 'temporary minúsculo é permanente', steps: [resilient([fail('temporary glitch')], [ok({ id: 's' })], 2), { call: 'gw.charge', args: [1], throws: 'PaymentDeclinedError' }] },
    {
      name: 'Secundário também tem retry',
      steps: [resilient([TEMP], [TEMP, ok({ id: 's2' })], 1), { call: 'gw.charge', args: [1], expect: { provider: 'secondary', attempts: 4, result: { id: 's2' } } }],
    },
    { name: 'Estatísticas iniciais', steps: [resilient([], [], 1), { call: 'gw.stats', expect: { calls: 0, primaryFailures: 0, secondaryFailures: 0, fallbacks: 0 } }] },
  ],
});

/* ------------------------------------------------------------------ */
/* 2.2.3 — In-memory vs Serialized adapter                             */
/* ------------------------------------------------------------------ */

const REPOS = ['InMemoryProductRepository', 'SerializedProductRepository'] as const;
const short = { InMemoryProductRepository: 'memória', SerializedProductRepository: 'serializado' } as const;

const inventoryScenarios = (repo: (typeof REPOS)[number], visible: boolean): TestCase[] => {
  const setup: Step[] = [{ new: repo, as: 'repo' }, { new: 'Inventory', args: [ref('repo')], as: 'inv' }];
  const tag = ` (${short[repo]})`;
  return [
    {
      name: 'Cria e encontra produto' + tag,
      hidden: !visible,
      steps: [
        ...setup,
        { call: 'inv.createProduct', args: ['a', 'Teclado', 25000], expect: { id: 'a', name: 'Teclado', price: 25000, stock: 0 } },
        { call: 'repo.findById', args: ['a'], expect: { id: 'a', name: 'Teclado', price: 25000, stock: 0 } },
        { call: 'repo.findById', args: ['zz'], expect: null },
      ],
    },
    {
      name: 'Entrada e saída de estoque' + tag,
      hidden: !visible,
      steps: [
        ...setup,
        { call: 'inv.createProduct', args: ['a', 'Mouse', 9000] },
        { call: 'inv.addStock', args: ['a', 10], expect: 10 },
        { call: 'inv.removeStock', args: ['a', 4], expect: 6 },
        { call: 'repo.findById', args: ['a'], expect: { id: 'a', name: 'Mouse', price: 9000, stock: 6 } },
      ],
    },
    {
      name: 'Estoque insuficiente preserva o saldo' + tag,
      steps: [
        ...setup,
        { call: 'inv.createProduct', args: ['a', 'Mouse', 9000] },
        { call: 'inv.addStock', args: ['a', 3] },
        { call: 'inv.removeStock', args: ['a', 5], throws: 'InsufficientStockError' },
        { call: 'repo.findById', args: ['a'], expect: { id: 'a', name: 'Mouse', price: 9000, stock: 3 } },
      ],
    },
    {
      name: 'Produto duplicado' + tag,
      steps: [...setup, { call: 'inv.createProduct', args: ['a', 'X', 1] }, { call: 'inv.createProduct', args: ['a', 'Y', 2], throws: 'DuplicateProductError' }],
    },
    {
      name: 'findAll ordenado por id' + tag,
      steps: [
        ...setup,
        { call: 'inv.createProduct', args: ['c', 'C', 3] },
        { call: 'inv.createProduct', args: ['a', 'A', 1] },
        { call: 'inv.createProduct', args: ['b', 'B', 2] },
        {
          call: 'repo.findAll',
          expect: [
            { id: 'a', name: 'A', price: 1, stock: 0 },
            { id: 'b', name: 'B', price: 2, stock: 0 },
            { id: 'c', name: 'C', price: 3, stock: 0 },
          ],
        },
      ],
    },
    {
      name: 'Remoção de produto' + tag,
      steps: [
        ...setup,
        { call: 'inv.createProduct', args: ['a', 'A', 1] },
        { call: 'repo.delete', args: ['a'], expect: true },
        { call: 'repo.findById', args: ['a'], expect: null },
        { call: 'repo.delete', args: ['a'], expect: false },
        { call: 'repo.findAll', expect: [] },
      ],
    },
    {
      name: 'Valor total do estoque' + tag,
      steps: [
        ...setup,
        { call: 'inv.createProduct', args: ['a', 'A', 1500] },
        { call: 'inv.createProduct', args: ['b', 'B', 250] },
        { call: 'inv.addStock', args: ['a', 2] },
        { call: 'inv.addStock', args: ['b', 4] },
        { call: 'inv.totalValue', expect: 4000 },
      ],
    },
    {
      name: 'Erros de entrada' + tag,
      steps: [
        ...setup,
        { call: 'inv.addStock', args: ['nada', 1], throws: 'ProductNotFoundError' },
        { call: 'inv.createProduct', args: ['a', 'A', -1], throws: 'InvalidProductError' },
        { call: 'inv.createProduct', args: ['b', 'B', 10] },
        { call: 'inv.addStock', args: ['b', 0], throws: 'InvalidQuantityError' },
        { call: 'inv.removeStock', args: ['b', -2], throws: 'InvalidQuantityError' },
      ],
    },
  ];
};

const ex223 = defineExercise({
  id: 'ex-2-2-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Adaptadores intercambiáveis: memória vs. serializado',
  difficulty: 'Intermediário',
  description: `Uma boa porta de persistência permite trocar o armazenamento sem que a regra de negócio perceba. Prove isso implementando **dois adaptadores** para a mesma porta e um serviço de domínio que funciona igual com ambos.

**Porta \`ProductRepository\`** — \`save(product)\`, \`findById(id)\` (cópia ou \`null\`), \`findAll()\` (ordenado por \`id\`), \`delete(id)\` (\`true\` se removeu).
Produto: \`{ id, name, price, stock }\`.

- **\`InMemoryProductRepository\`**: guarda os produtos num mapa; sempre devolve e armazena **cópias**.
- **\`SerializedProductRepository\`**: guarda **tudo como um único texto JSON** — cada escrita serializa o estado inteiro e cada leitura desserializa (simula um arquivo ou uma coluna de documento). Também oferece \`snapshot()\` (o texto atual) e o método estático \`fromSnapshot(text)\`.

**\`Inventory(repo)\`** — regras de domínio, que não sabem qual adaptador estão usando:
- \`createProduct(id, name, price)\` → produto com \`stock: 0\`. Id repetido → \`DuplicateProductError\`; \`price < 0\` → \`InvalidProductError\`.
- \`addStock(id, qty)\` e \`removeStock(id, qty)\` → devolvem o novo estoque. \`qty\` precisa ser inteiro positivo (\`InvalidQuantityError\`); produto inexistente → \`ProductNotFoundError\`; estoque nunca fica negativo (\`InsufficientStockError\`).
- \`totalValue()\` → \`Σ price × stock\`.

Todos os testes rodam **duas vezes**, uma com cada adaptador.`,
  examples: [
    { input: "inv.createProduct('a', 'Teclado', 25000)", output: "{ id: 'a', name: 'Teclado', price: 25000, stock: 0 }" },
    { input: "inv.addStock('a', 3); inv.removeStock('a', 5)", output: 'InsufficientStockError — o estoque continua 3' },
  ],
  constraints: ['Inventory não pode verificar o tipo do repositório.', 'Até 1.000 produtos por teste.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import json


class DuplicateProductError(Exception):
    pass


class InvalidProductError(ValueError):
    pass


class InvalidQuantityError(ValueError):
    pass


class ProductNotFoundError(LookupError):
    pass


class InsufficientStockError(Exception):
    pass


class InMemoryProductRepository:
    def save(self, product):
        raise NotImplementedError

    def find_by_id(self, product_id):
        raise NotImplementedError

    def find_all(self):
        raise NotImplementedError

    def delete(self, product_id):
        raise NotImplementedError


class SerializedProductRepository:
    def save(self, product):
        raise NotImplementedError

    def find_by_id(self, product_id):
        raise NotImplementedError

    def find_all(self):
        raise NotImplementedError

    def delete(self, product_id):
        raise NotImplementedError

    def snapshot(self):
        raise NotImplementedError

    @staticmethod
    def from_snapshot(text):
        raise NotImplementedError


class Inventory:
    def __init__(self, repo):
        self._repo = repo

    def create_product(self, product_id, name, price):
        raise NotImplementedError

    def add_stock(self, product_id, qty):
        raise NotImplementedError

    def remove_stock(self, product_id, qty):
        raise NotImplementedError

    def total_value(self):
        raise NotImplementedError
`,
    javascript: `class DuplicateProductError extends Error {}
class InvalidProductError extends Error {}
class InvalidQuantityError extends Error {}
class ProductNotFoundError extends Error {}
class InsufficientStockError extends Error {}

class InMemoryProductRepository {
  save(product) {}
  findById(id) {}
  findAll() {}
  delete(id) {}
}

class SerializedProductRepository {
  save(product) {}
  findById(id) {}
  findAll() {}
  delete(id) {}
  snapshot() {}
  static fromSnapshot(text) {}
}

class Inventory {
  constructor(repo) {
    this.repo = repo;
  }

  createProduct(id, name, price) {}
  addStock(id, qty) {}
  removeStock(id, qty) {}
  totalValue() {}
}
`,
    php: `<?php

class DuplicateProductError extends RuntimeException {}
class InvalidProductError extends InvalidArgumentException {}
class InvalidQuantityError extends InvalidArgumentException {}
class ProductNotFoundError extends RuntimeException {}
class InsufficientStockError extends RuntimeException {}

interface ProductRepository
{
    public function save(array $product): void;
    public function findById(string $id): ?array;
    public function findAll(): array;
    public function delete(string $id): bool;
}

class InMemoryProductRepository
{
}

class SerializedProductRepository
{
}

class Inventory
{
    public function __construct(private object $repo) {}
}
`,
  },
  officialSolutions: {
    python: `import json


class DuplicateProductError(Exception):
    pass


class InvalidProductError(ValueError):
    pass


class InvalidQuantityError(ValueError):
    pass


class ProductNotFoundError(LookupError):
    pass


class InsufficientStockError(Exception):
    pass


class InMemoryProductRepository:
    def __init__(self):
        self._rows = {}

    def save(self, product):
        self._rows[product["id"]] = dict(product)

    def find_by_id(self, product_id):
        row = self._rows.get(product_id)
        return dict(row) if row else None

    def find_all(self):
        return [dict(self._rows[k]) for k in sorted(self._rows)]

    def delete(self, product_id):
        return self._rows.pop(product_id, None) is not None


class SerializedProductRepository:
    def __init__(self, text="{}"):
        self._text = text

    def _read(self):
        return json.loads(self._text)

    def _write(self, rows):
        self._text = json.dumps(rows, sort_keys=True)

    def save(self, product):
        rows = self._read()
        rows[product["id"]] = product
        self._write(rows)

    def find_by_id(self, product_id):
        return self._read().get(product_id)

    def find_all(self):
        rows = self._read()
        return [rows[k] for k in sorted(rows)]

    def delete(self, product_id):
        rows = self._read()
        if product_id not in rows:
            return False
        del rows[product_id]
        self._write(rows)
        return True

    def snapshot(self):
        return self._text

    @staticmethod
    def from_snapshot(text):
        json.loads(text)  # valida antes de aceitar
        return SerializedProductRepository(text)


def _require_quantity(qty):
    if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
        raise InvalidQuantityError("quantidade deve ser um inteiro positivo")


class Inventory:
    def __init__(self, repo):
        self._repo = repo

    def _get(self, product_id):
        product = self._repo.find_by_id(product_id)
        if product is None:
            raise ProductNotFoundError(product_id)
        return product

    def create_product(self, product_id, name, price):
        if price < 0:
            raise InvalidProductError("preço negativo")
        if self._repo.find_by_id(product_id) is not None:
            raise DuplicateProductError(product_id)
        product = {"id": product_id, "name": name, "price": price, "stock": 0}
        self._repo.save(product)
        return product

    def add_stock(self, product_id, qty):
        _require_quantity(qty)
        product = self._get(product_id)
        product["stock"] += qty
        self._repo.save(product)
        return product["stock"]

    def remove_stock(self, product_id, qty):
        _require_quantity(qty)
        product = self._get(product_id)
        if product["stock"] < qty:
            raise InsufficientStockError(f"estoque {product['stock']} < {qty}")
        product["stock"] -= qty
        self._repo.save(product)
        return product["stock"]

    def total_value(self):
        return sum(p["price"] * p["stock"] for p in self._repo.find_all())
`,
    javascript: `class DuplicateProductError extends Error {}
class InvalidProductError extends Error {}
class InvalidQuantityError extends Error {}
class ProductNotFoundError extends Error {}
class InsufficientStockError extends Error {}

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

class InMemoryProductRepository {
  #rows = new Map();

  save(product) {
    this.#rows.set(product.id, { ...product });
  }

  findById(id) {
    const row = this.#rows.get(id);
    return row ? { ...row } : null;
  }

  findAll() {
    return [...this.#rows.values()].map((r) => ({ ...r })).sort(byId);
  }

  delete(id) {
    return this.#rows.delete(id);
  }
}

class SerializedProductRepository {
  #text;

  constructor(text = '{}') {
    this.#text = text;
  }

  #read() {
    return JSON.parse(this.#text);
  }

  #write(rows) {
    this.#text = JSON.stringify(rows);
  }

  save(product) {
    const rows = this.#read();
    rows[product.id] = product;
    this.#write(rows);
  }

  findById(id) {
    const rows = this.#read();
    return Object.hasOwn(rows, id) ? rows[id] : null;
  }

  findAll() {
    return Object.values(this.#read()).sort(byId);
  }

  delete(id) {
    const rows = this.#read();
    if (!Object.hasOwn(rows, id)) return false;
    delete rows[id];
    this.#write(rows);
    return true;
  }

  snapshot() {
    return this.#text;
  }

  static fromSnapshot(text) {
    JSON.parse(text); // valida antes de aceitar
    return new SerializedProductRepository(text);
  }
}

function requireQuantity(qty) {
  if (!Number.isInteger(qty) || qty <= 0) throw new InvalidQuantityError('quantidade deve ser um inteiro positivo');
}

class Inventory {
  constructor(repo) {
    this.repo = repo;
  }

  #get(id) {
    const product = this.repo.findById(id);
    if (!product) throw new ProductNotFoundError(id);
    return product;
  }

  createProduct(id, name, price) {
    if (price < 0) throw new InvalidProductError('preço negativo');
    if (this.repo.findById(id)) throw new DuplicateProductError(id);
    const product = { id, name, price, stock: 0 };
    this.repo.save(product);
    return product;
  }

  addStock(id, qty) {
    requireQuantity(qty);
    const product = this.#get(id);
    product.stock += qty;
    this.repo.save(product);
    return product.stock;
  }

  removeStock(id, qty) {
    requireQuantity(qty);
    const product = this.#get(id);
    if (product.stock < qty) throw new InsufficientStockError(\`estoque \${product.stock} < \${qty}\`);
    product.stock -= qty;
    this.repo.save(product);
    return product.stock;
  }

  totalValue() {
    return this.repo.findAll().reduce((sum, p) => sum + p.price * p.stock, 0);
  }
}
`,
    php: `<?php

class DuplicateProductError extends RuntimeException {}
class InvalidProductError extends InvalidArgumentException {}
class InvalidQuantityError extends InvalidArgumentException {}
class ProductNotFoundError extends RuntimeException {}
class InsufficientStockError extends RuntimeException {}

interface ProductRepository
{
    public function save(array $product): void;
    public function findById(string $id): ?array;
    public function findAll(): array;
    public function delete(string $id): bool;
}

final class InMemoryProductRepository implements ProductRepository
{
    private array $rows = [];

    public function save(array $product): void
    {
        $this->rows[$product['id']] = $product; // arrays são copiados por valor
    }

    public function findById(string $id): ?array
    {
        return $this->rows[$id] ?? null;
    }

    public function findAll(): array
    {
        $rows = $this->rows;
        ksort($rows, SORT_STRING);
        return array_values($rows);
    }

    public function delete(string $id): bool
    {
        if (!array_key_exists($id, $this->rows)) {
            return false;
        }
        unset($this->rows[$id]);
        return true;
    }
}

final class SerializedProductRepository implements ProductRepository
{
    public function __construct(private string $text = '{}') {}

    private function read(): array
    {
        return json_decode($this->text, true, flags: JSON_THROW_ON_ERROR);
    }

    private function write(array $rows): void
    {
        $this->text = json_encode((object) $rows, JSON_THROW_ON_ERROR);
    }

    public function save(array $product): void
    {
        $rows = $this->read();
        $rows[$product['id']] = $product;
        $this->write($rows);
    }

    public function findById(string $id): ?array
    {
        return $this->read()[$id] ?? null;
    }

    public function findAll(): array
    {
        $rows = $this->read();
        ksort($rows, SORT_STRING);
        return array_values($rows);
    }

    public function delete(string $id): bool
    {
        $rows = $this->read();
        if (!array_key_exists($id, $rows)) {
            return false;
        }
        unset($rows[$id]);
        $this->write($rows);
        return true;
    }

    public function snapshot(): string
    {
        return $this->text;
    }

    public static function fromSnapshot(string $text): self
    {
        json_decode($text, flags: JSON_THROW_ON_ERROR); // valida antes de aceitar
        return new self($text);
    }
}

final class Inventory
{
    public function __construct(private ProductRepository $repo) {}

    private static function requireQuantity(mixed $qty): void
    {
        if (!is_int($qty) || $qty <= 0) {
            throw new InvalidQuantityError('quantidade deve ser um inteiro positivo');
        }
    }

    private function get(string $id): array
    {
        return $this->repo->findById($id) ?? throw new ProductNotFoundError($id);
    }

    public function createProduct(string $id, string $name, int $price): array
    {
        if ($price < 0) {
            throw new InvalidProductError('preço negativo');
        }
        if ($this->repo->findById($id) !== null) {
            throw new DuplicateProductError($id);
        }
        $product = ['id' => $id, 'name' => $name, 'price' => $price, 'stock' => 0];
        $this->repo->save($product);
        return $product;
    }

    public function addStock(string $id, mixed $qty): int
    {
        self::requireQuantity($qty);
        $product = $this->get($id);
        $product['stock'] += $qty;
        $this->repo->save($product);
        return $product['stock'];
    }

    public function removeStock(string $id, mixed $qty): int
    {
        self::requireQuantity($qty);
        $product = $this->get($id);
        if ($product['stock'] < $qty) {
            throw new InsufficientStockError("estoque {$product['stock']} < {$qty}");
        }
        $product['stock'] -= $qty;
        $this->repo->save($product);
        return $product['stock'];
    }

    public function totalValue(): int
    {
        return array_sum(array_map(fn ($p) => $p['price'] * $p['stock'], $this->repo->findAll()));
    }
}
`,
  },
  solutionExplanation: `\`Inventory\` só usa os quatro métodos da porta, então os mesmos testes passam com os dois adaptadores — essa é a prova prática de que a fronteira está no lugar certo. Em projetos reais, essa ideia vira **testes de contrato**: uma suíte única executada contra cada implementação da porta.

O ponto sutil está nas **cópias**. No adaptador em memória, devolver o objeto armazenado permitiria que o domínio alterasse o "banco" sem chamar \`save\` — e o adaptador serializado nunca se comportaria assim. Copiar na entrada e na saída faz o adaptador em memória ter a mesma semântica de um banco real, o que evita testes que passam em memória e falham em produção.`,
  tests: [
    ...inventoryScenarios('InMemoryProductRepository', true),
    ...inventoryScenarios('SerializedProductRepository', false),
    {
      name: 'Snapshot reconstrói o repositório serializado',
      steps: [
        { new: 'SerializedProductRepository', as: 'repo' },
        { new: 'Inventory', args: [ref('repo')], as: 'inv' },
        { call: 'inv.createProduct', args: ['b', 'Cabo', 1990] },
        { call: 'inv.createProduct', args: ['a', 'Hub', 8990] },
        { call: 'inv.addStock', args: ['a', 2] },
        { call: 'repo.snapshot', as: 'snap' },
        { call: 'SerializedProductRepository.fromSnapshot', args: [ref('snap')], as: 'copy' },
        {
          call: 'copy.findAll',
          expect: [
            { id: 'a', name: 'Hub', price: 8990, stock: 2 },
            { id: 'b', name: 'Cabo', price: 1990, stock: 0 },
          ],
        },
      ],
    },
  ],
});

export const lesson22: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Arquitetura Hexagonal (Ports & Adapters)',
  summary: 'Facilitar a troca de integrações externas (gateways de pagamento, APIs de terceiros).',
  content: {
    introduction: `A **Arquitetura Hexagonal**, proposta por Alistair Cockburn em 2005, tem um objetivo direto: permitir que a aplicação seja **dirigida igualmente por usuários, programas, testes automatizados ou scripts**, e desenvolvida e testada **isolada de seus dispositivos e bancos de dados**.

O hexágono não tem nada a ver com seis lados — é só um desenho com espaço para várias entradas e saídas. O que importa são duas palavras: **portas** (contratos que o núcleo define) e **adaptadores** (implementações que conectam o mundo externo a essas portas). Quando você domina essa ideia, trocar o gateway de pagamento, o banco ou o provedor de e-mail vira uma tarefa de dias, não de meses.`,
    sections: [
      {
        heading: 'Portas de entrada e de saída',
        explanation: `Há dois tipos de porta:

- **Portas de entrada (driving / primárias)**: o que a aplicação **oferece**. São os casos de uso — \`placeOrder\`, \`cancelSubscription\`. Quem as chama são os adaptadores primários: controllers HTTP, consumidores de fila, comandos de CLI, testes.
- **Portas de saída (driven / secundárias)**: o que a aplicação **precisa**. São interfaces como \`PaymentGateway\`, \`OrderRepository\`, \`Mailer\`. Quem as implementa são os adaptadores secundários: o SDK da AlphaPay, o PostgreSQL, o SMTP.

A regra de ouro: **o núcleo define as portas na linguagem dele**. A porta se chama \`PaymentGateway.charge(amountCents, orderId)\`, não \`StripeClient.createPaymentIntent(params)\`. O adaptador é quem fala a língua do fornecedor.`,
        realWorldExample: `Grandes varejistas mantêm dois ou três adquirentes de cartão ativos ao mesmo tempo para negociar taxas e ter redundância. Isso só é viável porque o checkout conhece uma porta única e cada adquirente é um adaptador.`,
        diagramSvg: hexagonalDiagram,
      },
      {
        heading: 'Escrevendo adaptadores que não vazam',
        explanation: `Um adaptador bem escrito traduz **quatro coisas**:

- **Nomes e formatos**: \`value_cents\` → \`amountCents\`, \`'10.50'\` → \`1050\`.
- **Unidades e tipos**: reais vs. centavos, timestamps em segundos vs. ISO-8601.
- **Semântica de erro**: o SDK lança \`CardDeclinedException\` ou devolve \`{ ok: false }\`; o núcleo espera \`PaymentDeclinedError\`. Erros técnicos (timeout, 5xx) **não** devem virar erros de negócio.
- **Identidade**: IDs externos viram campos do resultado, nunca chaves do domínio.

Se alguma dessas informações aparece fora do adaptador (um \`if (response.status === 'refused')\` no caso de uso), a fronteira vazou.`,
        realWorldExample: `Ao migrar de um provedor de SMS para outro, um time precisou alterar apenas o arquivo \`TwilioSmsAdapter\` → \`ZenviaSmsAdapter\` e uma linha de configuração. Os 40 lugares que enviam SMS chamavam \`Notifier.send(phone, text)\`.`,
        codeExample: {
          python: `class PaymentDeclinedError(Exception):
    pass


class StripeAdapter:
    """Adaptador secundário: implementa a porta PaymentGateway."""

    def __init__(self, stripe_client):
        self._stripe = stripe_client

    def charge(self, amount_cents, order_id):
        try:
            intent = self._stripe.PaymentIntent.create(
                amount=amount_cents, currency="brl", metadata={"order_id": order_id}, confirm=True
            )
        except self._stripe.error.CardError as err:   # erro de negócio do fornecedor
            raise PaymentDeclinedError(err.user_message) from err
        # timeouts e erros de rede sobem sem tradução
        return {"transactionId": intent.id}`,
          javascript: `class PaymentDeclinedError extends Error {}

// Adaptador secundário: implementa a porta PaymentGateway.
export class StripeAdapter {
  constructor(stripe) {
    this.stripe = stripe;
  }

  async charge(amountCents, orderId) {
    try {
      const intent = await this.stripe.paymentIntents.create({
        amount: amountCents,
        currency: 'brl',
        metadata: { orderId },
        confirm: true,
      });
      return { transactionId: intent.id };
    } catch (err) {
      if (err.type === 'StripeCardError') throw new PaymentDeclinedError(err.message); // negócio
      throw err; // timeouts e erros de rede sobem sem tradução
    }
  }
}`,
          php: `<?php
final class StripeAdapter implements PaymentGateway
{
    public function __construct(private \\Stripe\\StripeClient $stripe) {}

    public function charge(int $amountCents, string $orderId): array
    {
        try {
            $intent = $this->stripe->paymentIntents->create([
                'amount' => $amountCents,
                'currency' => 'brl',
                'metadata' => ['order_id' => $orderId],
                'confirm' => true,
            ]);
        } catch (\\Stripe\\Exception\\CardException $e) {   // erro de negócio do fornecedor
            throw new PaymentDeclinedError($e->getMessage(), previous: $e);
        }
        // timeouts e erros de rede sobem sem tradução
        return ['transactionId' => $intent->id];
    }
}`,
        },
      },
      {
        heading: 'Resiliência como adaptador decorador',
        explanation: `Retry, fallback, timeout e circuit breaker são preocupações de **infraestrutura**, mas muitas vezes acabam espalhados pelo caso de uso. Na arquitetura hexagonal, eles viram **decoradores**: um adaptador que implementa a mesma porta e envolve outro adaptador.

Regras para retry seguro:
- Só repita **erros temporários** (timeout, 429, 503). Nunca repita recusa de cartão ou erro de validação.
- Use **backoff exponencial com jitter** (100 ms, 200 ms, 400 ms… com variação aleatória) para não sincronizar uma avalanche de retentativas.
- Garanta **idempotência** do lado do provedor (envie uma chave de idempotência) para que um retry após timeout não gere cobrança dupla.`,
        realWorldExample: `Na Black Friday, um gateway primário passou a responder 503 em 8% das requisições. O decorador de fallback desviou automaticamente essas cobranças para o secundário; a taxa de aprovação do checkout caiu menos de 0,3%.`,
        codeExample: {
          python: `import random
import time


class RetryingGateway:
    def __init__(self, inner, attempts=3, base_delay=0.1):
        self._inner, self._attempts, self._base = inner, attempts, base_delay

    def charge(self, amount_cents, order_id):
        for attempt in range(1, self._attempts + 1):
            try:
                return self._inner.charge(amount_cents, order_id)
            except TimeoutError:
                if attempt == self._attempts:
                    raise
                delay = self._base * 2 ** (attempt - 1)
                time.sleep(delay + random.uniform(0, delay))   # backoff + jitter


gateway = RetryingGateway(StripeAdapter(stripe))   # mesma porta, mais resiliente`,
          javascript: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class RetryingGateway {
  constructor(inner, { attempts = 3, baseDelayMs = 100 } = {}) {
    Object.assign(this, { inner, attempts, baseDelayMs });
  }

  async charge(amountCents, orderId) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.charge(amountCents, orderId);
      } catch (err) {
        if (err.name !== 'TimeoutError' || attempt === this.attempts) throw err;
        const delay = this.baseDelayMs * 2 ** (attempt - 1);
        await sleep(delay + Math.random() * delay); // backoff + jitter
      }
    }
  }
}`,
          php: `<?php
final class RetryingGateway implements PaymentGateway
{
    public function __construct(
        private PaymentGateway $inner,
        private int $attempts = 3,
        private int $baseDelayMs = 100,
    ) {}

    public function charge(int $amountCents, string $orderId): array
    {
        for ($attempt = 1; ; $attempt++) {
            try {
                return $this->inner->charge($amountCents, $orderId);
            } catch (GatewayTimeout $e) {
                if ($attempt === $this->attempts) {
                    throw $e;
                }
                $delay = $this->baseDelayMs * 2 ** ($attempt - 1);
                usleep(($delay + random_int(0, $delay)) * 1000); // backoff + jitter
            }
        }
    }
}`,
        },
      },
      {
        heading: 'Testando com adaptadores em memória e testes de contrato',
        explanation: `A maior vantagem prática do hexágono aparece nos testes. Para cada porta de saída você tem pelo menos dois adaptadores:

- O **real** (PostgreSQL, Stripe), testado com testes de integração mais lentos.
- Um **fake em memória**, usado em todos os testes de caso de uso — rápido e determinístico.

O risco é o fake divergir do real. A defesa são os **testes de contrato**: uma suíte única ("salvar e buscar devolve o mesmo produto", "buscar inexistente devolve null", "findAll vem ordenado") que roda contra **todas** as implementações da porta. Se o fake passa e o real passa, você pode confiar nos testes que usam o fake.`,
        realWorldExample: `Um time de logística roda a mesma suíte de contrato contra \`InMemoryShipmentRepository\` (em cada commit) e \`PostgresShipmentRepository\` (no pipeline noturno). Quando alguém mudou a ordenação no SQL, o contrato quebrou antes de chegar em produção.`,
        codeExample: {
          python: `import pytest


@pytest.fixture(params=["memory", "postgres"])
def repo(request, pg_connection):
    if request.param == "memory":
        return InMemoryProductRepository()
    return PostgresProductRepository(pg_connection)


def test_busca_o_que_foi_salvo(repo):
    repo.save({"id": "a", "name": "Teclado", "price": 25000, "stock": 0})
    assert repo.find_by_id("a")["name"] == "Teclado"


def test_inexistente_devolve_none(repo):
    assert repo.find_by_id("nada") is None`,
          javascript: `const implementations = {
  memory: () => new InMemoryProductRepository(),
  postgres: () => new PostgresProductRepository(pool),
};

describe.each(Object.entries(implementations))('ProductRepository (%s)', (_, create) => {
  let repo;
  beforeEach(() => {
    repo = create();
  });

  test('busca o que foi salvo', async () => {
    await repo.save({ id: 'a', name: 'Teclado', price: 25000, stock: 0 });
    expect((await repo.findById('a')).name).toBe('Teclado');
  });

  test('inexistente devolve null', async () => {
    expect(await repo.findById('nada')).toBeNull();
  });
});`,
          php: `<?php
dataset('repositories', [
    'memória' => fn () => new InMemoryProductRepository(),
    'postgres' => fn () => new PostgresProductRepository(DB::connection()),
]);

test('busca o que foi salvo', function (ProductRepository $repo) {
    $repo->save(['id' => 'a', 'name' => 'Teclado', 'price' => 25000, 'stock' => 0]);
    expect($repo->findById('a')['name'])->toBe('Teclado');
})->with('repositories');

test('inexistente devolve null', function (ProductRepository $repo) {
    expect($repo->findById('nada'))->toBeNull();
})->with('repositories');`,
        },
      },
    ],
    keyTakeaways: [
      'Portas de entrada são os casos de uso; portas de saída são as interfaces de que o núcleo precisa.',
      'O núcleo define as portas na própria linguagem; adaptadores falam a língua do fornecedor.',
      'Adaptadores traduzem nomes, unidades, identidade e semântica de erro.',
      'Retry e fallback são decoradores da mesma porta; só repita erros temporários.',
      'Fakes em memória aceleram os testes; testes de contrato garantem que fake e real se comportam igual.',
    ],
  },
  exercises: [ex221, ex222, ex223],
};
