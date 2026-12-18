import { defineExercise } from '../../harness/build';
import { fake, ok, ref, type TestCase } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';

const LESSON = 'l1-1';
const PHASE = 'phase-1';

/* ------------------------------------------------------------------ */
/* 1.1.1 — Motor de descontos e impostos (SRP/OCP)                     */
/* ------------------------------------------------------------------ */

const ex111 = defineExercise({
  id: 'ex-1-1-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Motor de descontos e impostos extensível',
  difficulty: 'Essencial',
  description: `O checkout de uma loja calcula o preço final com um \`if/elif\` gigante para cada tipo de desconto. Toda promoção nova exige editar a mesma função, e cada edição já quebrou o cálculo de impostos pelo menos uma vez.

Refatore a ideia em **regras pequenas e independentes** (SRP) e um **calculador que aceita qualquer regra nova sem ser modificado** (OCP). Todos os valores estão em **centavos inteiros**.

Implemente:

- \`PercentageDiscount(percent)\`: \`apply(amount)\` devolve \`amount - floor(amount * percent / 100)\`. Aceita \`0 < percent <= 100\`.
- \`FixedDiscount(amountCents)\`: \`apply(amount)\` devolve \`max(0, amount - amountCents)\`. Aceita \`amountCents > 0\`.
- \`TaxRate(percent)\`: \`apply(amount)\` devolve \`amount + floor(amount * percent / 100)\`. Aceita \`0 <= percent <= 100\`.
- \`PriceCalculator(rules)\`: recebe uma lista de regras (qualquer objeto com \`apply\`).
  - \`total(amount)\`: aplica as regras **na ordem** e devolve o valor final.
  - \`breakdown(amount)\`: devolve a lista com o valor inicial e o valor após cada regra.

Regras com parâmetros inválidos lançam \`InvalidRuleError\`. \`total\`/\`breakdown\` com valor negativo lançam \`InvalidAmountError\`.

O calculador não pode conhecer os tipos concretos de regra: os testes injetam regras que você nunca viu.`,
  examples: [
    {
      input: 'PriceCalculator([PercentageDiscount(10), TaxRate(12)]).total(10000)',
      output: '10080',
      explanation: '10000 − 10% = 9000; 9000 + 12% (1080) = 10080.',
    },
    {
      input: 'PriceCalculator([FixedDiscount(1000), TaxRate(10)]).breakdown(5000)',
      output: '[5000, 4000, 4400]',
      explanation: 'A ordem das regras importa: imposto depois do desconto.',
    },
  ],
  constraints: [
    'Valores monetários são inteiros em centavos; arredonde sempre para baixo (floor).',
    'PriceCalculator não pode usar if/switch sobre o tipo da regra.',
    'Até 1.000 regras por calculador.',
  ],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import math


class InvalidRuleError(ValueError):
    pass


class InvalidAmountError(ValueError):
    pass


class PercentageDiscount:
    def __init__(self, percent):
        raise NotImplementedError

    def apply(self, amount):
        raise NotImplementedError


class FixedDiscount:
    def __init__(self, amount_cents):
        raise NotImplementedError

    def apply(self, amount):
        raise NotImplementedError


class TaxRate:
    def __init__(self, percent):
        raise NotImplementedError

    def apply(self, amount):
        raise NotImplementedError


class PriceCalculator:
    def __init__(self, rules):
        raise NotImplementedError

    def total(self, amount):
        raise NotImplementedError

    def breakdown(self, amount):
        raise NotImplementedError
`,
    javascript: `class InvalidRuleError extends Error {}
class InvalidAmountError extends Error {}

class PercentageDiscount {
  constructor(percent) {
    throw new Error('Não implementado');
  }

  apply(amount) {}
}

class FixedDiscount {
  constructor(amountCents) {
    throw new Error('Não implementado');
  }

  apply(amount) {}
}

class TaxRate {
  constructor(percent) {
    throw new Error('Não implementado');
  }

  apply(amount) {}
}

class PriceCalculator {
  constructor(rules) {
    throw new Error('Não implementado');
  }

  total(amount) {}

  breakdown(amount) {}
}
`,
    php: `<?php

class InvalidRuleError extends InvalidArgumentException {}
class InvalidAmountError extends InvalidArgumentException {}

interface PriceRule
{
    public function apply(int $amount): int;
}

class PercentageDiscount implements PriceRule
{
    public function __construct(float $percent)
    {
        throw new Exception('Não implementado');
    }

    public function apply(int $amount): int
    {
        throw new Exception('Não implementado');
    }
}

class FixedDiscount implements PriceRule
{
    public function __construct(int $amountCents)
    {
        throw new Exception('Não implementado');
    }

    public function apply(int $amount): int
    {
        throw new Exception('Não implementado');
    }
}

class TaxRate implements PriceRule
{
    public function __construct(float $percent)
    {
        throw new Exception('Não implementado');
    }

    public function apply(int $amount): int
    {
        throw new Exception('Não implementado');
    }
}

class PriceCalculator
{
    /** @param object[] $rules qualquer objeto com apply(int): int */
    public function __construct(array $rules)
    {
        throw new Exception('Não implementado');
    }

    public function total(int $amount): int
    {
        throw new Exception('Não implementado');
    }

    public function breakdown(int $amount): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import math


class InvalidRuleError(ValueError):
    pass


class InvalidAmountError(ValueError):
    pass


class PercentageDiscount:
    def __init__(self, percent):
        if not 0 < percent <= 100:
            raise InvalidRuleError(f"percentual inválido: {percent}")
        self._percent = percent

    def apply(self, amount):
        return amount - math.floor(amount * self._percent / 100)


class FixedDiscount:
    def __init__(self, amount_cents):
        if amount_cents <= 0:
            raise InvalidRuleError(f"desconto inválido: {amount_cents}")
        self._amount = amount_cents

    def apply(self, amount):
        return max(0, amount - self._amount)


class TaxRate:
    def __init__(self, percent):
        if not 0 <= percent <= 100:
            raise InvalidRuleError(f"alíquota inválida: {percent}")
        self._percent = percent

    def apply(self, amount):
        return amount + math.floor(amount * self._percent / 100)


class PriceCalculator:
    def __init__(self, rules):
        self._rules = list(rules)

    def total(self, amount):
        return self.breakdown(amount)[-1]

    def breakdown(self, amount):
        if amount < 0:
            raise InvalidAmountError("o valor não pode ser negativo")
        steps = [amount]
        for rule in self._rules:
            steps.append(rule.apply(steps[-1]))
        return steps
`,
    javascript: `class InvalidRuleError extends Error {}
class InvalidAmountError extends Error {}

class PercentageDiscount {
  #percent;

  constructor(percent) {
    if (!(percent > 0 && percent <= 100)) throw new InvalidRuleError(\`percentual inválido: \${percent}\`);
    this.#percent = percent;
  }

  apply(amount) {
    return amount - Math.floor((amount * this.#percent) / 100);
  }
}

class FixedDiscount {
  #amount;

  constructor(amountCents) {
    if (!(amountCents > 0)) throw new InvalidRuleError(\`desconto inválido: \${amountCents}\`);
    this.#amount = amountCents;
  }

  apply(amount) {
    return Math.max(0, amount - this.#amount);
  }
}

class TaxRate {
  #percent;

  constructor(percent) {
    if (!(percent >= 0 && percent <= 100)) throw new InvalidRuleError(\`alíquota inválida: \${percent}\`);
    this.#percent = percent;
  }

  apply(amount) {
    return amount + Math.floor((amount * this.#percent) / 100);
  }
}

class PriceCalculator {
  #rules;

  constructor(rules) {
    this.#rules = [...rules];
  }

  total(amount) {
    return this.breakdown(amount).at(-1);
  }

  breakdown(amount) {
    if (amount < 0) throw new InvalidAmountError('o valor não pode ser negativo');
    const steps = [amount];
    for (const rule of this.#rules) steps.push(rule.apply(steps.at(-1)));
    return steps;
  }
}
`,
    php: `<?php

class InvalidRuleError extends InvalidArgumentException {}
class InvalidAmountError extends InvalidArgumentException {}

interface PriceRule
{
    public function apply(int $amount): int;
}

final class PercentageDiscount implements PriceRule
{
    public function __construct(private float $percent)
    {
        if ($percent <= 0 || $percent > 100) {
            throw new InvalidRuleError("percentual inválido: {$percent}");
        }
    }

    public function apply(int $amount): int
    {
        return $amount - (int) floor($amount * $this->percent / 100);
    }
}

final class FixedDiscount implements PriceRule
{
    public function __construct(private int $amountCents)
    {
        if ($amountCents <= 0) {
            throw new InvalidRuleError("desconto inválido: {$amountCents}");
        }
    }

    public function apply(int $amount): int
    {
        return max(0, $amount - $this->amountCents);
    }
}

final class TaxRate implements PriceRule
{
    public function __construct(private float $percent)
    {
        if ($percent < 0 || $percent > 100) {
            throw new InvalidRuleError("alíquota inválida: {$percent}");
        }
    }

    public function apply(int $amount): int
    {
        return $amount + (int) floor($amount * $this->percent / 100);
    }
}

final class PriceCalculator
{
    /** @param object[] $rules */
    public function __construct(private array $rules)
    {
    }

    public function total(int $amount): int
    {
        $steps = $this->breakdown($amount);
        return $steps[count($steps) - 1];
    }

    public function breakdown(int $amount): array
    {
        if ($amount < 0) {
            throw new InvalidAmountError('o valor não pode ser negativo');
        }
        $steps = [$amount];
        foreach ($this->rules as $rule) {
            $steps[] = $rule->apply($steps[count($steps) - 1]);
        }
        return $steps;
    }
}
`,
  },
  solutionExplanation: `Cada regra tem **uma única responsabilidade**: saber transformar um valor. O \`PriceCalculator\` só conhece o contrato \`apply(amount)\` e percorre a lista na ordem recebida — é isso que o deixa **fechado para modificação e aberto para extensão**: uma promoção nova é uma classe nova, nunca um \`elif\` novo.

\`total\` reaproveita \`breakdown\` (o último passo é o total), evitando duas implementações da mesma regra. A validação acontece no construtor de cada regra, então um objeto inválido nunca chega a existir — o calculador pode confiar nas regras que recebe.`,
  tests: [
    {
      name: 'Desconto de 10% sobre R$ 100,00',
      hidden: false,
      steps: [
        { new: 'PercentageDiscount', args: [10], as: 'd' },
        { new: 'PriceCalculator', args: [[ref('d')]], as: 'calc' },
        { call: 'calc.total', args: [10000], expect: 9000 },
      ],
    },
    {
      name: 'Desconto seguido de imposto',
      hidden: false,
      steps: [
        { new: 'PercentageDiscount', args: [10], as: 'd' },
        { new: 'TaxRate', args: [12], as: 't' },
        { new: 'PriceCalculator', args: [[ref('d'), ref('t')]], as: 'calc' },
        { call: 'calc.total', args: [10000], expect: 10080 },
      ],
    },
    {
      name: 'breakdown mostra cada etapa',
      hidden: false,
      steps: [
        { new: 'FixedDiscount', args: [1000], as: 'f' },
        { new: 'TaxRate', args: [10], as: 't' },
        { new: 'PriceCalculator', args: [[ref('f'), ref('t')]], as: 'calc' },
        { call: 'calc.breakdown', args: [5000], expect: [5000, 4000, 4400] },
      ],
    },
    {
      name: 'A ordem das regras altera o resultado',
      steps: [
        { new: 'FixedDiscount', args: [1000], as: 'f' },
        { new: 'TaxRate', args: [10], as: 't' },
        { new: 'PriceCalculator', args: [[ref('t'), ref('f')]], as: 'calc' },
        { call: 'calc.total', args: [5000], expect: 4500 },
      ],
    },
    {
      name: 'Desconto fixo nunca deixa o valor negativo',
      steps: [
        { new: 'FixedDiscount', args: [8000], as: 'f' },
        { new: 'PriceCalculator', args: [[ref('f')]], as: 'calc' },
        { call: 'calc.total', args: [5000], expect: 0 },
      ],
    },
    {
      name: 'Sem regras o valor não muda',
      steps: [
        { new: 'PriceCalculator', args: [[]], as: 'calc' },
        { call: 'calc.total', args: [4321], expect: 4321 },
        { call: 'calc.breakdown', args: [4321], expect: [4321] },
      ],
    },
    {
      name: 'Percentual arredonda o desconto para baixo',
      steps: [
        { new: 'PercentageDiscount', args: [33], as: 'd' },
        { new: 'PriceCalculator', args: [[ref('d')]], as: 'calc' },
        { call: 'calc.total', args: [999], expect: 670 },
      ],
    },
    {
      name: 'Alíquota fracionária arredonda o imposto para baixo',
      steps: [
        { new: 'TaxRate', args: [7.5], as: 't' },
        { new: 'PriceCalculator', args: [[ref('t')]], as: 'calc' },
        { call: 'calc.total', args: [1999], expect: 2148 },
      ],
    },
    {
      name: 'OCP: aceita uma regra desconhecida',
      steps: [
        { new: 'PriceCalculator', args: [[fake('custom', { apply: [ok(1234)] })]], as: 'calc' },
        { call: 'calc.total', args: [5000], expect: 1234 },
        { spy: 'custom.apply', calls: [[5000]] },
      ],
    },
    {
      name: 'OCP: regra desconhecida no meio da cadeia',
      steps: [
        { new: 'PercentageDiscount', args: [50], as: 'd' },
        { new: 'TaxRate', args: [10], as: 't' },
        { new: 'PriceCalculator', args: [[ref('d'), fake('frete', { apply: [ok(999)] }), ref('t')]], as: 'calc' },
        { call: 'calc.total', args: [10000], expect: 1098 },
        { spy: 'frete.apply', calls: [[5000]] },
      ],
    },
    {
      name: 'breakdown com três regras',
      steps: [
        { new: 'PercentageDiscount', args: [10], as: 'd' },
        { new: 'FixedDiscount', args: [500], as: 'f' },
        { new: 'TaxRate', args: [10], as: 't' },
        { new: 'PriceCalculator', args: [[ref('d'), ref('f'), ref('t')]], as: 'calc' },
        { call: 'calc.breakdown', args: [10000], expect: [10000, 9000, 8500, 9350] },
      ],
    },
    { name: 'Percentual zero é inválido', steps: [{ new: 'PercentageDiscount', args: [0], as: 'x', throws: 'InvalidRuleError' }] },
    { name: 'Percentual acima de 100 é inválido', steps: [{ new: 'PercentageDiscount', args: [120], as: 'x', throws: 'InvalidRuleError' }] },
    { name: 'Desconto fixo negativo é inválido', steps: [{ new: 'FixedDiscount', args: [-5], as: 'x', throws: 'InvalidRuleError' }] },
    { name: 'Alíquota negativa é inválida', steps: [{ new: 'TaxRate', args: [-1], as: 'x', throws: 'InvalidRuleError' }] },
    {
      name: 'Alíquota zero é válida',
      steps: [
        { new: 'TaxRate', args: [0], as: 't' },
        { new: 'PriceCalculator', args: [[ref('t')]], as: 'calc' },
        { call: 'calc.total', args: [777], expect: 777 },
      ],
    },
    {
      name: 'Valor negativo é rejeitado',
      steps: [
        { new: 'PriceCalculator', args: [[]], as: 'calc' },
        { call: 'calc.total', args: [-1], throws: 'InvalidAmountError' },
      ],
    },
    {
      name: '100% de desconto zera o valor',
      steps: [
        { new: 'PercentageDiscount', args: [100], as: 'd' },
        { new: 'PriceCalculator', args: [[ref('d')]], as: 'calc' },
        { call: 'calc.total', args: [123456], expect: 0 },
      ],
    },
    {
      name: 'Regras são reutilizáveis entre calculadores',
      steps: [
        { new: 'PercentageDiscount', args: [20], as: 'd' },
        { new: 'PriceCalculator', args: [[ref('d')]], as: 'a' },
        { new: 'PriceCalculator', args: [[ref('d'), ref('d')]], as: 'b' },
        { call: 'a.total', args: [10000], expect: 8000 },
        { call: 'b.total', args: [10000], expect: 6400 },
        { call: 'a.total', args: [10000], expect: 8000 },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 1.1.2 — Object Calisthenics                                          */
/* ------------------------------------------------------------------ */

const ex112 = defineExercise({
  id: 'ex-1-1-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Primitivos encapsulados e coleções de primeira classe',
  difficulty: 'Essencial',
  description: `Na rede social interna da empresa, nomes de usuário e tags circulam como \`string\` e \`list\` soltas. Cada tela valida de um jeito e já existem usuários "Ana", "ana " e "ANA" duplicados.

Aplique duas regras de Object Calisthenics: **encapsular primitivos** e **coleções de primeira classe**. Escreva as validações com **retorno antecipado**, sem \`else\`.

**\`Username(raw)\`**
- Normaliza: remove espaços nas pontas e converte para minúsculas.
- Válido se tiver 3 a 20 caracteres, usar apenas \`a-z\`, \`0-9\` e \`_\`, não começar com dígito e não terminar com \`_\`.
- \`value()\` devolve o texto normalizado; \`equals(other)\` compara valores.
- Inválido lança \`InvalidUsernameError\`.

**\`Tags(list)\`** (imutável)
- Normaliza cada tag (trim + minúsculas), descarta vazias e remove duplicadas mantendo a primeira ocorrência.
- Cada tag tem 1 a 20 caracteres de \`a-z\`, \`0-9\` ou \`-\`; caso contrário lança \`InvalidTagError\`.
- No máximo 5 tags após normalizar; acima disso lança \`TooManyTagsError\`.
- \`add(tag)\` e \`remove(tag)\` devolvem uma **nova** instância; a original não muda.
- \`contains(tag)\` normaliza antes de comparar; \`toArray()\` e \`count()\` expõem o conteúdo.`,
  examples: [
    { input: "Username('  Ana_Dev ').value()", output: "'ana_dev'" },
    {
      input: "Tags([' PHP', 'php', 'Clean-Code', '']).toArray()",
      output: "['php', 'clean-code']",
      explanation: 'Duplicadas e vazias somem; a ordem da primeira ocorrência é mantida.',
    },
  ],
  constraints: ['Não use else nas validações (retorno antecipado).', 'Tags nunca é modificada depois de criada.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import re


class InvalidUsernameError(ValueError):
    pass


class InvalidTagError(ValueError):
    pass


class TooManyTagsError(ValueError):
    pass


class Username:
    def __init__(self, raw):
        raise NotImplementedError

    def value(self):
        raise NotImplementedError

    def equals(self, other):
        raise NotImplementedError


class Tags:
    MAX = 5

    def __init__(self, items):
        raise NotImplementedError

    def add(self, tag):
        raise NotImplementedError

    def remove(self, tag):
        raise NotImplementedError

    def contains(self, tag):
        raise NotImplementedError

    def to_array(self):
        raise NotImplementedError

    def count(self):
        raise NotImplementedError
`,
    javascript: `class InvalidUsernameError extends Error {}
class InvalidTagError extends Error {}
class TooManyTagsError extends Error {}

class Username {
  constructor(raw) {
    throw new Error('Não implementado');
  }

  value() {}

  equals(other) {}
}

class Tags {
  static MAX = 5;

  constructor(items) {
    throw new Error('Não implementado');
  }

  add(tag) {}

  remove(tag) {}

  contains(tag) {}

  toArray() {}

  count() {}
}
`,
    php: `<?php

class InvalidUsernameError extends InvalidArgumentException {}
class InvalidTagError extends InvalidArgumentException {}
class TooManyTagsError extends InvalidArgumentException {}

final class Username
{
    public function __construct(string $raw)
    {
        throw new Exception('Não implementado');
    }

    public function value(): string
    {
        throw new Exception('Não implementado');
    }

    public function equals(Username $other): bool
    {
        throw new Exception('Não implementado');
    }
}

final class Tags
{
    public const MAX = 5;

    public function __construct(array $items)
    {
        throw new Exception('Não implementado');
    }

    public function add(string $tag): Tags
    {
        throw new Exception('Não implementado');
    }

    public function remove(string $tag): Tags
    {
        throw new Exception('Não implementado');
    }

    public function contains(string $tag): bool
    {
        throw new Exception('Não implementado');
    }

    public function toArray(): array
    {
        throw new Exception('Não implementado');
    }

    public function count(): int
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import re


class InvalidUsernameError(ValueError):
    pass


class InvalidTagError(ValueError):
    pass


class TooManyTagsError(ValueError):
    pass


USERNAME = re.compile(r"^[a-z_][a-z0-9_]{2,19}$")
TAG = re.compile(r"^[a-z0-9-]{1,20}$")


class Username:
    def __init__(self, raw):
        value = raw.strip().lower()
        if not USERNAME.match(value):
            raise InvalidUsernameError(f"nome de usuário inválido: {raw!r}")
        if value.endswith("_"):
            raise InvalidUsernameError("não pode terminar com _")
        self._value = value

    def value(self):
        return self._value

    def equals(self, other):
        return self._value == other.value()


def _normalize(tag):
    return tag.strip().lower()


class Tags:
    MAX = 5

    def __init__(self, items):
        unique = []
        for raw in items:
            tag = _normalize(raw)
            if not tag or tag in unique:
                continue
            if not TAG.match(tag):
                raise InvalidTagError(f"tag inválida: {raw!r}")
            unique.append(tag)
        if len(unique) > self.MAX:
            raise TooManyTagsError(f"máximo de {self.MAX} tags")
        self._items = tuple(unique)

    def add(self, tag):
        return Tags([*self._items, tag])

    def remove(self, tag):
        target = _normalize(tag)
        return Tags([t for t in self._items if t != target])

    def contains(self, tag):
        return _normalize(tag) in self._items

    def to_array(self):
        return list(self._items)

    def count(self):
        return len(self._items)
`,
    javascript: `class InvalidUsernameError extends Error {}
class InvalidTagError extends Error {}
class TooManyTagsError extends Error {}

const USERNAME = /^[a-z_][a-z0-9_]{2,19}$/;
const TAG = /^[a-z0-9-]{1,20}$/;
const normalize = (tag) => tag.trim().toLowerCase();

class Username {
  #value;

  constructor(raw) {
    const value = raw.trim().toLowerCase();
    if (!USERNAME.test(value)) throw new InvalidUsernameError(\`nome de usuário inválido: "\${raw}"\`);
    if (value.endsWith('_')) throw new InvalidUsernameError('não pode terminar com _');
    this.#value = value;
  }

  value() {
    return this.#value;
  }

  equals(other) {
    return this.#value === other.value();
  }
}

class Tags {
  static MAX = 5;
  #items;

  constructor(items) {
    const unique = [];
    for (const raw of items) {
      const tag = normalize(raw);
      if (!tag || unique.includes(tag)) continue;
      if (!TAG.test(tag)) throw new InvalidTagError(\`tag inválida: "\${raw}"\`);
      unique.push(tag);
    }
    if (unique.length > Tags.MAX) throw new TooManyTagsError(\`máximo de \${Tags.MAX} tags\`);
    this.#items = Object.freeze(unique);
  }

  add(tag) {
    return new Tags([...this.#items, tag]);
  }

  remove(tag) {
    const target = normalize(tag);
    return new Tags(this.#items.filter((t) => t !== target));
  }

  contains(tag) {
    return this.#items.includes(normalize(tag));
  }

  toArray() {
    return [...this.#items];
  }

  count() {
    return this.#items.length;
  }
}
`,
    php: `<?php

class InvalidUsernameError extends InvalidArgumentException {}
class InvalidTagError extends InvalidArgumentException {}
class TooManyTagsError extends InvalidArgumentException {}

final class Username
{
    private string $value;

    public function __construct(string $raw)
    {
        $value = strtolower(trim($raw));
        if (!preg_match('/^[a-z_][a-z0-9_]{2,19}$/', $value)) {
            throw new InvalidUsernameError("nome de usuário inválido: '{$raw}'");
        }
        if (str_ends_with($value, '_')) {
            throw new InvalidUsernameError('não pode terminar com _');
        }
        $this->value = $value;
    }

    public function value(): string
    {
        return $this->value;
    }

    public function equals(Username $other): bool
    {
        return $this->value === $other->value();
    }
}

final class Tags
{
    public const MAX = 5;
    /** @var string[] */
    private array $items;

    public function __construct(array $items)
    {
        $unique = [];
        foreach ($items as $raw) {
            $tag = self::normalize($raw);
            if ($tag === '' || in_array($tag, $unique, true)) {
                continue;
            }
            if (!preg_match('/^[a-z0-9-]{1,20}$/', $tag)) {
                throw new InvalidTagError("tag inválida: '{$raw}'");
            }
            $unique[] = $tag;
        }
        if (count($unique) > self::MAX) {
            throw new TooManyTagsError('máximo de ' . self::MAX . ' tags');
        }
        $this->items = $unique;
    }

    private static function normalize(string $tag): string
    {
        return strtolower(trim($tag));
    }

    public function add(string $tag): Tags
    {
        return new Tags([...$this->items, $tag]);
    }

    public function remove(string $tag): Tags
    {
        $target = self::normalize($tag);
        return new Tags(array_values(array_filter($this->items, fn ($t) => $t !== $target)));
    }

    public function contains(string $tag): bool
    {
        return in_array(self::normalize($tag), $this->items, true);
    }

    public function toArray(): array
    {
        return $this->items;
    }

    public function count(): int
    {
        return count($this->items);
    }
}
`,
  },
  solutionExplanation: `\`Username\` transforma uma \`string\` qualquer em um **tipo do domínio que só existe se for válido**. Depois do construtor, nenhuma parte do sistema precisa validar de novo — esse é o ganho de encapsular primitivos.

As validações usam **retorno antecipado**: cada regra que falha encerra o fluxo com uma exceção, sem \`else\` aninhado. Uma única expressão regular cobre tamanho, alfabeto e "não começa com dígito"; o sufixo \`_\` fica numa regra separada porque é mais legível assim.

\`Tags\` é uma **coleção de primeira classe**: as regras (normalizar, deduplicar, limite de 5) moram junto da lista. \`add\` e \`remove\` constroem uma nova instância passando pelo mesmo construtor, então as invariantes são garantidas sem código duplicado e a instância original nunca muda.`,
  tests: [
    { name: 'Username normaliza espaços e maiúsculas', hidden: false, steps: [{ new: 'Username', args: ['  Ana_Dev '], as: 'u' }, { call: 'u.value', expect: 'ana_dev' }] },
    { name: 'Tags normaliza e remove duplicadas', hidden: false, steps: [{ new: 'Tags', args: [[' PHP', 'php', 'Clean-Code', '']], as: 't' }, { call: 't.toArray', expect: ['php', 'clean-code'] }] },
    {
      name: 'add devolve uma nova coleção',
      hidden: false,
      steps: [
        { new: 'Tags', args: [['a']], as: 't' },
        { call: 't.add', args: ['b'], as: 't2' },
        { call: 't.toArray', expect: ['a'] },
        { call: 't2.toArray', expect: ['a', 'b'] },
      ],
    },
    { name: 'Username com menos de 3 caracteres', steps: [{ new: 'Username', args: ['ab'], as: 'u', throws: 'InvalidUsernameError' }] },
    { name: 'Username começando com dígito', steps: [{ new: 'Username', args: ['1dev'], as: 'u', throws: 'InvalidUsernameError' }] },
    { name: 'Username com hífen', steps: [{ new: 'Username', args: ['ana-dev'], as: 'u', throws: 'InvalidUsernameError' }] },
    {
      name: 'Username com exatamente 20 caracteres',
      steps: [{ new: 'Username', args: ['abcdefghij0123456789'], as: 'u' }, { call: 'u.value', expect: 'abcdefghij0123456789' }],
    },
    { name: 'Username com 21 caracteres', steps: [{ new: 'Username', args: ['abcdefghij01234567890'], as: 'u', throws: 'InvalidUsernameError' }] },
    { name: 'Username terminando com _', steps: [{ new: 'Username', args: ['ana_'], as: 'u', throws: 'InvalidUsernameError' }] },
    {
      name: 'equals compara valores normalizados',
      steps: [
        { new: 'Username', args: ['Ana'], as: 'a' },
        { new: 'Username', args: ['ana '], as: 'b' },
        { new: 'Username', args: ['bia'], as: 'c' },
        { call: 'a.equals', args: [ref('b')], expect: true },
        { call: 'a.equals', args: [ref('c')], expect: false },
      ],
    },
    { name: 'Mais de 5 tags', steps: [{ new: 'Tags', args: [['a', 'b', 'c', 'd', 'e', 'f']], as: 't', throws: 'TooManyTagsError' }] },
    {
      name: 'Duplicadas não contam para o limite',
      steps: [{ new: 'Tags', args: [['a', 'b', 'c', 'd', 'e', 'A']], as: 't' }, { call: 't.count', expect: 5 }],
    },
    { name: 'Tag com caracteres inválidos', steps: [{ new: 'Tags', args: [['c++']], as: 't', throws: 'InvalidTagError' }] },
    { name: 'Tag com mais de 20 caracteres', steps: [{ new: 'Tags', args: [['abcdefghijklmnopqrstu']], as: 't', throws: 'InvalidTagError' }] },
    {
      name: 'add de tag repetida não altera a contagem',
      steps: [{ new: 'Tags', args: [['a']], as: 't' }, { call: 't.add', args: ['A'], as: 't2' }, { call: 't2.count', expect: 1 }],
    },
    {
      name: 'add além do limite lança erro',
      steps: [{ new: 'Tags', args: [['a', 'b', 'c', 'd', 'e']], as: 't' }, { call: 't.add', args: ['f'], throws: 'TooManyTagsError' }, { call: 't.count', expect: 5 }],
    },
    {
      name: 'remove devolve nova coleção e preserva a original',
      steps: [
        { new: 'Tags', args: [['ddd', 'tdd', 'bdd']], as: 't' },
        { call: 't.remove', args: [' TDD'], as: 't2' },
        { call: 't2.toArray', expect: ['ddd', 'bdd'] },
        { call: 't.contains', args: ['tdd'], expect: true },
        { call: 't2.contains', args: ['tdd'], expect: false },
      ],
    },
    {
      name: 'contains normaliza a busca',
      steps: [{ new: 'Tags', args: [['php']], as: 't' }, { call: 't.contains', args: ['  PHP '], expect: true }],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 1.1.3 — LSP e ISP: pagamentos                                       */
/* ------------------------------------------------------------------ */

const paymentsTests: TestCase[] = [
  {
    name: 'Cartão: pagamento com taxa de 3%',
    hidden: false,
    steps: [
      { new: 'CardPayment', args: ['c1', 10000], as: 'c' },
      { call: 'c.pay', expect: { id: 'c1', method: 'card', status: 'paid', amount: 10000, fee: 300 } },
    ],
  },
  {
    name: 'refundAll estorna só o que é estornável',
    hidden: false,
    steps: [
      { new: 'CardPayment', args: ['c1', 5000], as: 'c' },
      { new: 'PixPayment', args: ['p1', 3000], as: 'p' },
      { new: 'BoletoPayment', args: ['b1', 2000], as: 'b' },
      { new: 'PaymentProcessor', as: 'proc' },
      { call: 'proc.payAll', args: [[ref('c'), ref('p'), ref('b')]], expect: { paid: ['c1', 'p1', 'b1'], failed: [] } },
      { call: 'proc.refundAll', args: [[ref('c'), ref('p'), ref('b')]], expect: { refunded: ['c1', 'p1'], skipped: ['b1'] } },
      { call: 'b.status', expect: 'paid' },
    ],
  },
  {
    name: 'Boleto não oferece estorno (ISP)',
    hidden: false,
    steps: [
      { new: 'BoletoPayment', args: ['b1', 2000], as: 'b' },
      { call: 'b.pay' },
      { call: 'b.refund', throws: true },
    ],
  },
  {
    name: 'Pix sem taxa e boleto com tarifa fixa',
    steps: [
      { new: 'PixPayment', args: ['p1', 4590], as: 'p' },
      { new: 'BoletoPayment', args: ['b1', 4590], as: 'b' },
      { call: 'p.pay', expect: { id: 'p1', method: 'pix', status: 'paid', amount: 4590, fee: 0 } },
      { call: 'b.pay', expect: { id: 'b1', method: 'boleto', status: 'paid', amount: 4590, fee: 350 } },
    ],
  },
  {
    name: 'Pagar duas vezes é estado inválido',
    steps: [
      { new: 'PixPayment', args: ['p1', 100], as: 'p' },
      { call: 'p.pay' },
      { call: 'p.pay', throws: 'InvalidPaymentStateError' },
    ],
  },
  {
    name: 'Estornar antes de pagar é estado inválido',
    steps: [{ new: 'CardPayment', args: ['c1', 100], as: 'c' }, { call: 'c.refund', throws: 'InvalidPaymentStateError' }],
  },
  {
    name: 'Ciclo de status pending → paid → refunded',
    steps: [
      { new: 'CardPayment', args: ['c1', 100], as: 'c' },
      { call: 'c.status', expect: 'pending' },
      { call: 'c.pay' },
      { call: 'c.status', expect: 'paid' },
      { call: 'c.refund', expect: { id: 'c1', status: 'refunded', amount: 100 } },
      { call: 'c.status', expect: 'refunded' },
    ],
  },
  { name: 'Valor zero é rejeitado no cartão', steps: [{ new: 'CardPayment', args: ['c1', 0], as: 'c', throws: 'InvalidAmountError' }] },
  { name: 'Valor negativo é rejeitado no pix', steps: [{ new: 'PixPayment', args: ['p1', -10], as: 'p', throws: 'InvalidAmountError' }] },
  { name: 'Valor zero é rejeitado no boleto', steps: [{ new: 'BoletoPayment', args: ['b1', 0], as: 'b', throws: 'InvalidAmountError' }] },
  {
    name: 'payAll separa pagamentos que falharam',
    steps: [
      { new: 'PixPayment', args: ['p1', 100], as: 'p1' },
      { new: 'PixPayment', args: ['p2', 200], as: 'p2' },
      { call: 'p1.pay' },
      { new: 'PaymentProcessor', as: 'proc' },
      { call: 'proc.payAll', args: [[ref('p1'), ref('p2')]], expect: { paid: ['p2'], failed: ['p1'] } },
    ],
  },
  {
    name: 'refundAll ignora estornáveis ainda não pagos',
    steps: [
      { new: 'CardPayment', args: ['c1', 100], as: 'c' },
      { new: 'PaymentProcessor', as: 'proc' },
      { call: 'proc.refundAll', args: [[ref('c')]], expect: { refunded: [], skipped: ['c1'] } },
      { call: 'c.status', expect: 'pending' },
    ],
  },
  {
    name: 'refundAll é seguro quando chamado duas vezes',
    steps: [
      { new: 'CardPayment', args: ['c1', 100], as: 'c' },
      { new: 'PaymentProcessor', as: 'proc' },
      { call: 'proc.payAll', args: [[ref('c')]] },
      { call: 'proc.refundAll', args: [[ref('c')]], expect: { refunded: ['c1'], skipped: [] } },
      { call: 'proc.refundAll', args: [[ref('c')]], expect: { refunded: [], skipped: ['c1'] } },
    ],
  },
  {
    name: 'Taxa do cartão arredonda para baixo',
    steps: [{ new: 'CardPayment', args: ['c9', 999], as: 'c' }, { call: 'c.pay', expect: { id: 'c9', method: 'card', status: 'paid', amount: 999, fee: 29 } }],
  },
  {
    name: 'Listas vazias',
    steps: [
      { new: 'PaymentProcessor', as: 'proc' },
      { call: 'proc.payAll', args: [[]], expect: { paid: [], failed: [] } },
      { call: 'proc.refundAll', args: [[]], expect: { refunded: [], skipped: [] } },
    ],
  },
];

const ex113 = defineExercise({
  id: 'ex-1-1-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Hierarquia segura de pagamentos (LSP + ISP)',
  difficulty: 'Intermediário',
  description: `Uma fintech modelou todos os meios de pagamento com a mesma interface \`pay()\` + \`refund()\`. O boleto não pode ser estornado, então \`BoletoPayment.refund()\` foi implementado lançando "não suportado" — e o job noturno de estornos quebra toda vez que encontra um boleto.

Corrija o desenho: **ninguém deve prometer o que não cumpre** (LSP) e **ninguém deve depender de métodos que não usa** (ISP).

**Meios de pagamento** — todos recebem \`(id, amountCents)\` e lançam \`InvalidAmountError\` se \`amountCents <= 0\`:
- \`CardPayment\`: taxa de \`floor(amount * 3 / 100)\`; **estornável**.
- \`PixPayment\`: taxa \`0\`; **estornável**.
- \`BoletoPayment\`: tarifa fixa de \`350\`; **não possui** o método \`refund\`.

Todos têm:
- \`pay()\` → \`{ id, method, status: 'paid', amount, fee }\` (\`method\` é \`'card'\`, \`'pix'\` ou \`'boleto'\`).
- \`status()\` → \`'pending'\`, \`'paid'\` ou \`'refunded'\`.

Os estornáveis têm \`refund()\` → \`{ id, status: 'refunded', amount }\`. Pagar algo que não está \`pending\` ou estornar algo que não está \`paid\` lança \`InvalidPaymentStateError\`.

**\`PaymentProcessor\`**
- \`payAll(payments)\` → \`{ paid: [ids], failed: [ids] }\` (falha = \`pay()\` lançou erro).
- \`refundAll(payments)\` → \`{ refunded: [ids], skipped: [ids] }\`. Pula quem não sabe estornar e quem não está pago — **sem lançar exceção**.`,
  examples: [
    {
      input: "CardPayment('c1', 10000).pay()",
      output: "{ id: 'c1', method: 'card', status: 'paid', amount: 10000, fee: 300 }",
    },
    {
      input: 'refundAll([card pago, pix pago, boleto pago])',
      output: "{ refunded: ['c1', 'p1'], skipped: ['b1'] }",
      explanation: 'O boleto é pulado porque não implementa a capacidade de estorno.',
    },
  ],
  constraints: [
    'BoletoPayment não pode ter um método refund (nem um que lance erro).',
    'PaymentProcessor decide pela capacidade do objeto, não pela classe concreta.',
  ],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import math


class InvalidAmountError(ValueError):
    pass


class InvalidPaymentStateError(Exception):
    pass


class CardPayment:
    def __init__(self, payment_id, amount_cents):
        raise NotImplementedError


class PixPayment:
    def __init__(self, payment_id, amount_cents):
        raise NotImplementedError


class BoletoPayment:
    def __init__(self, payment_id, amount_cents):
        raise NotImplementedError


class PaymentProcessor:
    def pay_all(self, payments):
        raise NotImplementedError

    def refund_all(self, payments):
        raise NotImplementedError
`,
    javascript: `class InvalidAmountError extends Error {}
class InvalidPaymentStateError extends Error {}

class CardPayment {
  constructor(id, amountCents) {
    throw new Error('Não implementado');
  }
}

class PixPayment {
  constructor(id, amountCents) {
    throw new Error('Não implementado');
  }
}

class BoletoPayment {
  constructor(id, amountCents) {
    throw new Error('Não implementado');
  }
}

class PaymentProcessor {
  payAll(payments) {}

  refundAll(payments) {}
}
`,
    php: `<?php

class InvalidAmountError extends InvalidArgumentException {}
class InvalidPaymentStateError extends RuntimeException {}

interface Payment
{
    public function pay(): array;
    public function status(): string;
}

interface Refundable
{
    public function refund(): array;
}

class CardPayment
{
    public function __construct(string $id, int $amountCents)
    {
        throw new Exception('Não implementado');
    }
}

class PixPayment
{
    public function __construct(string $id, int $amountCents)
    {
        throw new Exception('Não implementado');
    }
}

class BoletoPayment
{
    public function __construct(string $id, int $amountCents)
    {
        throw new Exception('Não implementado');
    }
}

class PaymentProcessor
{
    public function payAll(array $payments): array
    {
        throw new Exception('Não implementado');
    }

    public function refundAll(array $payments): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import math


class InvalidAmountError(ValueError):
    pass


class InvalidPaymentStateError(Exception):
    pass


class Payment:
    method = ""

    def __init__(self, payment_id, amount_cents):
        if amount_cents <= 0:
            raise InvalidAmountError("o valor deve ser positivo")
        self._id = payment_id
        self._amount = amount_cents
        self._status = "pending"

    def fee(self):
        return 0

    def pay(self):
        if self._status != "pending":
            raise InvalidPaymentStateError(f"pagamento {self._id} está {self._status}")
        self._status = "paid"
        return {"id": self._id, "method": self.method, "status": "paid", "amount": self._amount, "fee": self.fee()}

    def status(self):
        return self._status

    def id(self):
        return self._id


class RefundableMixin:
    def refund(self):
        if self._status != "paid":
            raise InvalidPaymentStateError(f"pagamento {self._id} está {self._status}")
        self._status = "refunded"
        return {"id": self._id, "status": "refunded", "amount": self._amount}


class CardPayment(RefundableMixin, Payment):
    method = "card"

    def fee(self):
        return math.floor(self._amount * 3 / 100)


class PixPayment(RefundableMixin, Payment):
    method = "pix"


class BoletoPayment(Payment):
    method = "boleto"

    def fee(self):
        return 350


class PaymentProcessor:
    def pay_all(self, payments):
        report = {"paid": [], "failed": []}
        for p in payments:
            try:
                p.pay()
                report["paid"].append(p.id())
            except InvalidPaymentStateError:
                report["failed"].append(p.id())
        return report

    def refund_all(self, payments):
        report = {"refunded": [], "skipped": []}
        for p in payments:
            refund = getattr(p, "refund", None)
            if not callable(refund) or p.status() != "paid":
                report["skipped"].append(p.id())
                continue
            refund()
            report["refunded"].append(p.id())
        return report
`,
    javascript: `class InvalidAmountError extends Error {}
class InvalidPaymentStateError extends Error {}

class Payment {
  static method = '';

  constructor(id, amountCents) {
    if (!(amountCents > 0)) throw new InvalidAmountError('o valor deve ser positivo');
    this.id = id;
    this.amount = amountCents;
    this.state = 'pending';
  }

  fee() {
    return 0;
  }

  pay() {
    if (this.state !== 'pending') throw new InvalidPaymentStateError(\`pagamento \${this.id} está \${this.state}\`);
    this.state = 'paid';
    return { id: this.id, method: this.constructor.method, status: 'paid', amount: this.amount, fee: this.fee() };
  }

  status() {
    return this.state;
  }
}

// Capacidade de estorno como mixin: só quem realmente estorna a recebe.
const Refundable = (Base) =>
  class extends Base {
    refund() {
      if (this.state !== 'paid') throw new InvalidPaymentStateError(\`pagamento \${this.id} está \${this.state}\`);
      this.state = 'refunded';
      return { id: this.id, status: 'refunded', amount: this.amount };
    }
  };

class CardPayment extends Refundable(Payment) {
  static method = 'card';

  fee() {
    return Math.floor((this.amount * 3) / 100);
  }
}

class PixPayment extends Refundable(Payment) {
  static method = 'pix';
}

class BoletoPayment extends Payment {
  static method = 'boleto';

  fee() {
    return 350;
  }
}

class PaymentProcessor {
  payAll(payments) {
    const report = { paid: [], failed: [] };
    for (const p of payments) {
      try {
        p.pay();
        report.paid.push(p.id);
      } catch (err) {
        if (!(err instanceof InvalidPaymentStateError)) throw err;
        report.failed.push(p.id);
      }
    }
    return report;
  }

  refundAll(payments) {
    const report = { refunded: [], skipped: [] };
    for (const p of payments) {
      if (typeof p.refund !== 'function' || p.status() !== 'paid') {
        report.skipped.push(p.id);
        continue;
      }
      p.refund();
      report.refunded.push(p.id);
    }
    return report;
  }
}
`,
    php: `<?php

class InvalidAmountError extends InvalidArgumentException {}
class InvalidPaymentStateError extends RuntimeException {}

interface Payment
{
    public function id(): string;
    public function pay(): array;
    public function status(): string;
}

interface Refundable
{
    public function refund(): array;
}

abstract class BasePayment implements Payment
{
    protected string $state = 'pending';

    public function __construct(protected string $id, protected int $amount)
    {
        if ($amount <= 0) {
            throw new InvalidAmountError('o valor deve ser positivo');
        }
    }

    abstract protected function method(): string;

    protected function fee(): int
    {
        return 0;
    }

    public function id(): string
    {
        return $this->id;
    }

    public function pay(): array
    {
        if ($this->state !== 'pending') {
            throw new InvalidPaymentStateError("pagamento {$this->id} está {$this->state}");
        }
        $this->state = 'paid';
        return ['id' => $this->id, 'method' => $this->method(), 'status' => 'paid', 'amount' => $this->amount, 'fee' => $this->fee()];
    }

    public function status(): string
    {
        return $this->state;
    }
}

trait RefundsPayment
{
    public function refund(): array
    {
        if ($this->state !== 'paid') {
            throw new InvalidPaymentStateError("pagamento {$this->id} está {$this->state}");
        }
        $this->state = 'refunded';
        return ['id' => $this->id, 'status' => 'refunded', 'amount' => $this->amount];
    }
}

final class CardPayment extends BasePayment implements Refundable
{
    use RefundsPayment;

    protected function method(): string
    {
        return 'card';
    }

    protected function fee(): int
    {
        return intdiv($this->amount * 3, 100);
    }
}

final class PixPayment extends BasePayment implements Refundable
{
    use RefundsPayment;

    protected function method(): string
    {
        return 'pix';
    }
}

final class BoletoPayment extends BasePayment
{
    protected function method(): string
    {
        return 'boleto';
    }

    protected function fee(): int
    {
        return 350;
    }
}

final class PaymentProcessor
{
    public function payAll(array $payments): array
    {
        $report = ['paid' => [], 'failed' => []];
        foreach ($payments as $p) {
            try {
                $p->pay();
                $report['paid'][] = $p->id();
            } catch (InvalidPaymentStateError) {
                $report['failed'][] = $p->id();
            }
        }
        return $report;
    }

    public function refundAll(array $payments): array
    {
        $report = ['refunded' => [], 'skipped' => []];
        foreach ($payments as $p) {
            if (!$p instanceof Refundable || $p->status() !== 'paid') {
                $report['skipped'][] = $p->id();
                continue;
            }
            $p->refund();
            $report['refunded'][] = $p->id();
        }
        return $report;
    }
}
`,
  },
  solutionExplanation: `A violação original era de **Liskov**: um \`BoletoPayment\` que "é um" pagamento estornável mas lança erro em \`refund()\` quebra qualquer código que confie no contrato. A correção é de **segregação de interfaces**: o contrato base (\`pay\`, \`status\`) vale para todos, e a capacidade de estorno (\`Refundable\`) é separada e só é adicionada por quem realmente a cumpre — via mixin (JS), herança múltipla de mixin (Python) ou \`trait\` + interface (PHP).

O \`PaymentProcessor\` pergunta **"você sabe estornar?"** (\`instanceof Refundable\`, \`typeof p.refund === 'function'\`, \`callable(getattr(...))\`) em vez de perguntar "você é boleto?". Assim, um novo meio de pagamento não exige mudança no processador. As regras de estado (pending → paid → refunded) ficam centralizadas na classe base e no mixin, sem duplicação.`,
  tests: paymentsTests,
});

export const lesson11: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Princípios SOLID e Object Calisthenics',
  summary: 'Como escrever classes e funções coesas que não quebram quando o requisito muda.',
  content: {
    introduction: `Código raramente morre porque estava errado no primeiro dia. Ele morre porque **cada mudança fica mais cara que a anterior**: uma regra de desconto nova quebra o cálculo de imposto, um campo novo exige mexer em seis arquivos, um teste simples precisa de um banco de dados inteiro.

**SOLID** é um conjunto de cinco princípios que atacam exatamente esse custo. Eles não são regras de estilo; são heurísticas para decidir **onde uma responsabilidade deve morar** e **de quem uma classe pode depender**. Já o **Object Calisthenics** é um treino: nove restrições deliberadamente exageradas que, praticadas, mudam o seu instinto ao escrever classes.

Nesta aula você vai ver cada princípio com um problema real, a refatoração que o resolve e quando **não** vale a pena aplicá-lo.`,
    sections: [
      {
        heading: 'SRP — uma razão para mudar',
        explanation: `O **Single Responsibility Principle** diz que uma classe deve ter **um único motivo para mudar**. "Motivo" aqui significa **um ator do negócio**: o time fiscal, o time de marketing, o time de logística.

Uma classe \`Order\` que calcula impostos, formata o e-mail de confirmação e grava no banco muda por três motivos diferentes. Quando o fiscal pede uma alíquota nova, você mexe no mesmo arquivo que o marketing está alterando — e o risco de conflito e regressão cresce.

O sinal prático: se a descrição da classe precisa da palavra **"e"** ("calcula o total **e** envia o e-mail"), ela provavelmente tem responsabilidades demais.`,
        realWorldExample: `Em um e-commerce, separar \`TaxCalculator\`, \`OrderMailer\` e \`OrderRepository\` permite que o time fiscal publique a mudança de ICMS sem que alguém revise o template de e-mail. Cada classe tem seu próprio conjunto de testes, pequenos e rápidos.`,
        codeExample: {
          python: `# Antes: três motivos para mudar no mesmo lugar
class Order:
    def checkout(self):
        tax = self.total * 0.17           # regra fiscal
        send_email(self.customer, ...)    # comunicação
        db.save(self)                     # persistência


# Depois: cada colaborador muda por um único motivo
class TaxCalculator:
    def tax_for(self, order):
        return round(order.total * 0.17)


class Checkout:
    def __init__(self, taxes, mailer, orders):
        self._taxes, self._mailer, self._orders = taxes, mailer, orders

    def run(self, order):
        order.tax = self._taxes.tax_for(order)
        self._orders.save(order)
        self._mailer.confirm(order)`,
          javascript: `// Antes: três motivos para mudar no mesmo lugar
class Order {
  checkout() {
    const tax = this.total * 0.17;        // regra fiscal
    sendEmail(this.customer /* ... */);   // comunicação
    db.save(this);                        // persistência
  }
}

// Depois: cada colaborador muda por um único motivo
class TaxCalculator {
  taxFor(order) {
    return Math.round(order.total * 0.17);
  }
}

class Checkout {
  constructor(taxes, mailer, orders) {
    Object.assign(this, { taxes, mailer, orders });
  }

  run(order) {
    order.tax = this.taxes.taxFor(order);
    this.orders.save(order);
    this.mailer.confirm(order);
  }
}`,
          php: `<?php
// Depois: cada colaborador muda por um único motivo
final class TaxCalculator
{
    public function taxFor(Order $order): int
    {
        return (int) round($order->total * 0.17);
    }
}

final class Checkout
{
    public function __construct(
        private TaxCalculator $taxes,
        private OrderMailer $mailer,
        private OrderRepository $orders,
    ) {}

    public function run(Order $order): void
    {
        $order->tax = $this->taxes->taxFor($order);
        $this->orders->save($order);
        $this->mailer->confirm($order);
    }
}`,
        },
      },
      {
        heading: 'OCP — aberto para extensão, fechado para modificação',
        explanation: `O **Open/Closed Principle** pede que você consiga **adicionar comportamento sem editar código que já funciona**. A ferramenta principal é o **polimorfismo**: em vez de um \`switch\` sobre o tipo, cada variação vira um objeto que cumpre o mesmo contrato.

Isso não significa "nunca edite nada". Significa identificar o **eixo que muda com frequência** (tipos de desconto, formas de frete, formatos de relatório) e transformar esse eixo em um ponto de extensão. Eixos que não mudam podem continuar simples — abstrair tudo é tão ruim quanto não abstrair nada.`,
        realWorldExample: `Plataformas de pagamento como a Stripe adicionam meios de pagamento novos (Pix, boleto, carteiras) sem reescrever o núcleo de cobrança: cada meio é um "payment method" que implementa a mesma interface de autorização e captura.`,
        codeExample: {
          python: `class PercentageDiscount:
    def __init__(self, percent):
        self.percent = percent

    def apply(self, amount):
        return amount - amount * self.percent // 100


class BlackFriday:
    """Regra nova: nenhuma linha do calculador foi alterada."""
    def apply(self, amount):
        return amount // 2


def total(amount, rules):
    for rule in rules:          # só conhece o contrato apply()
        amount = rule.apply(amount)
    return amount


print(total(10000, [PercentageDiscount(10), BlackFriday()]))  # 4500`,
          javascript: `class PercentageDiscount {
  constructor(percent) {
    this.percent = percent;
  }

  apply(amount) {
    return amount - Math.floor((amount * this.percent) / 100);
  }
}

class BlackFriday {
  // Regra nova: nenhuma linha do calculador foi alterada.
  apply(amount) {
    return Math.floor(amount / 2);
  }
}

const total = (amount, rules) => rules.reduce((acc, rule) => rule.apply(acc), amount);

console.log(total(10000, [new PercentageDiscount(10), new BlackFriday()])); // 4500`,
          php: `<?php
interface PriceRule
{
    public function apply(int $amount): int;
}

final class BlackFriday implements PriceRule
{
    // Regra nova: nenhuma linha do calculador foi alterada.
    public function apply(int $amount): int
    {
        return intdiv($amount, 2);
    }
}

function total(int $amount, PriceRule ...$rules): int
{
    foreach ($rules as $rule) {
        $amount = $rule->apply($amount);
    }
    return $amount;
}

echo total(10000, new BlackFriday()); // 5000`,
        },
      },
      {
        heading: 'LSP e ISP — contratos que não mentem',
        explanation: `O **Liskov Substitution Principle** diz que, se \`B\` é subtipo de \`A\`, qualquer código que funciona com \`A\` precisa continuar funcionando com \`B\`. Um subtipo não pode **exigir mais** (pré-condições mais fortes) nem **entregar menos** (pós-condições mais fracas, exceções novas).

O sintoma clássico é o método que lança \`NotSupportedError\`: a subclasse herdou uma promessa que não consegue cumprir. A cura quase sempre vem do **Interface Segregation Principle**: dividir a interface grande em capacidades menores (\`Payable\`, \`Refundable\`) para que cada classe implemente apenas o que realmente sabe fazer.`,
        realWorldExample: `Em gateways de pagamento, nem todo meio permite estorno parcial ou captura posterior. SDKs bem desenhados expõem essas capacidades separadamente, e o código do lojista consulta a capacidade antes de chamar — em vez de descobrir em produção, às 3h da manhã, que o boleto não estorna.`,
        codeExample: {
          python: `from typing import Protocol, runtime_checkable


@runtime_checkable
class Refundable(Protocol):
    def refund(self) -> dict: ...


class Pix:
    def refund(self):
        return {"status": "refunded"}


class Boleto:
    pass  # não promete estorno: nenhum método mentiroso


def refund_all(payments):
    return [p.refund() for p in payments if isinstance(p, Refundable)]


print(refund_all([Pix(), Boleto()]))  # [{'status': 'refunded'}]`,
          javascript: `class Pix {
  refund() {
    return { status: 'refunded' };
  }
}

class Boleto {
  // Não promete estorno: nenhum método mentiroso.
}

const canRefund = (p) => typeof p.refund === 'function';

const refundAll = (payments) => payments.filter(canRefund).map((p) => p.refund());

console.log(refundAll([new Pix(), new Boleto()])); // [{ status: 'refunded' }]`,
          php: `<?php
interface Refundable
{
    public function refund(): array;
}

final class Pix implements Refundable
{
    public function refund(): array
    {
        return ['status' => 'refunded'];
    }
}

final class Boleto
{
    // Não promete estorno: nenhum método mentiroso.
}

$refunded = array_map(
    fn (Refundable $p) => $p->refund(),
    array_filter([new Pix(), new Boleto()], fn ($p) => $p instanceof Refundable),
);`,
        },
      },
      {
        heading: 'DIP — dependa de abstrações',
        explanation: `O **Dependency Inversion Principle** inverte a direção natural das dependências: a regra de negócio **não** deve importar o driver do banco, o SDK de e-mail ou o relógio do sistema. Ela declara **do que precisa** (uma interface) e alguém de fora entrega a implementação.

Na prática isso aparece como **injeção de dependência pelo construtor**. O ganho mais imediato é testabilidade: nos testes você entrega um repositório em memória e um relógio fixo; em produção, o PostgreSQL e o relógio real. Você vai aprofundar isso na Fase 2 com Clean Architecture.`,
        realWorldExample: `Um serviço de assinatura que recebe um \`Clock\` no construtor consegue testar "a assinatura expira em 30 dias" em milissegundos. Um serviço que chama \`datetime.now()\` diretamente precisa de bibliotecas de "congelar o tempo" ou testes que esperam de verdade.`,
        codeExample: {
          python: `class SubscriptionService:
    def __init__(self, repo, clock):
        self._repo = repo      # qualquer objeto com save()
        self._clock = clock    # qualquer objeto com now()

    def start(self, user_id):
        now = self._clock.now()
        sub = {"user": user_id, "expires_at": now + 30 * 86400}
        self._repo.save(sub)
        return sub


class FixedClock:
    def now(self):
        return 1_700_000_000


class MemoryRepo:
    def __init__(self):
        self.items = []

    def save(self, item):
        self.items.append(item)


print(SubscriptionService(MemoryRepo(), FixedClock()).start("u1"))`,
          javascript: `class SubscriptionService {
  constructor(repo, clock) {
    this.repo = repo;   // qualquer objeto com save()
    this.clock = clock; // qualquer objeto com now()
  }

  start(userId) {
    const now = this.clock.now();
    const sub = { user: userId, expiresAt: now + 30 * 86400 };
    this.repo.save(sub);
    return sub;
  }
}

const fixedClock = { now: () => 1_700_000_000 };
const memoryRepo = { items: [], save(item) { this.items.push(item); } };

console.log(new SubscriptionService(memoryRepo, fixedClock).start('u1'));`,
          php: `<?php
interface Clock { public function now(): int; }
interface SubscriptionRepository { public function save(array $sub): void; }

final class SubscriptionService
{
    public function __construct(
        private SubscriptionRepository $repo,
        private Clock $clock,
    ) {}

    public function start(string $userId): array
    {
        $sub = ['user' => $userId, 'expiresAt' => $this->clock->now() + 30 * 86400];
        $this->repo->save($sub);
        return $sub;
    }
}`,
        },
      },
      {
        heading: 'Object Calisthenics na prática',
        explanation: `Object Calisthenics são nove restrições propostas por Jeff Bay. As mais úteis no dia a dia:

- **Não use \`else\`**: prefira retorno antecipado (*guard clauses*). O caminho feliz fica sem indentação.
- **Encapsule primitivos e strings**: \`Email\`, \`Cpf\`, \`Username\` em vez de \`str\`. A validação mora no construtor e acontece uma vez só.
- **Coleções de primeira classe**: uma classe que só contém a lista e as regras dela (\`Tags\`, \`OrderLines\`).
- **Um nível de indentação por método** e **um ponto por linha** (Lei de Deméter): \`order.customer().address().city()\` expõe a estrutura interna de três objetos.
- **Entidades pequenas**: classes com até ~50 linhas e poucos atributos.

Trate essas regras como treino, não como lei. Em código de produção, o objetivo é absorver o instinto: quando uma validação aparece pela terceira vez, ela pede um tipo próprio.`,
        realWorldExample: `Sistemas bancários tratam valores como \`Money\` e documentos como \`Cpf\`/\`Cnpj\` desde a borda da aplicação. Quando um CPF inválido chega pela API, ele é rejeitado na criação do objeto — o restante do sistema nunca precisa perguntar "esse CPF foi validado?".`,
        codeExample: {
          python: `class Email:
    def __init__(self, raw):
        value = raw.strip().lower()
        if "@" not in value:
            raise ValueError("e-mail inválido")   # retorno antecipado
        self._value = value

    def domain(self):
        return self._value.split("@")[1]


def discount_for(customer):
    if customer.is_blocked:
        return 0                     # guard clause, sem else
    if customer.orders >= 10:
        return 15
    return 5`,
          javascript: `class Email {
  #value;

  constructor(raw) {
    const value = raw.trim().toLowerCase();
    if (!value.includes('@')) throw new Error('e-mail inválido'); // retorno antecipado
    this.#value = value;
  }

  domain() {
    return this.#value.split('@')[1];
  }
}

function discountFor(customer) {
  if (customer.isBlocked) return 0; // guard clause, sem else
  if (customer.orders >= 10) return 15;
  return 5;
}`,
          php: `<?php
final class Email
{
    private string $value;

    public function __construct(string $raw)
    {
        $value = strtolower(trim($raw));
        if (!str_contains($value, '@')) {
            throw new InvalidArgumentException('e-mail inválido');
        }
        $this->value = $value;
    }

    public function domain(): string
    {
        return explode('@', $this->value)[1];
    }
}

function discountFor(Customer $customer): int
{
    if ($customer->isBlocked) {
        return 0; // guard clause, sem else
    }
    return $customer->orders >= 10 ? 15 : 5;
}`,
        },
      },
    ],
    keyTakeaways: [
      'SRP: uma classe muda por causa de um único ator do negócio.',
      'OCP: transforme o eixo que muda com frequência em polimorfismo; não abstraia o resto.',
      'LSP: um subtipo nunca exige mais nem entrega menos que o contrato do tipo base.',
      'ISP: prefira várias interfaces pequenas por capacidade a uma interface genérica.',
      'DIP: regras de negócio recebem dependências pelo construtor e dependem de contratos.',
      'Object Calisthenics é treino: retorno antecipado, primitivos encapsulados e coleções de primeira classe são os hábitos mais valiosos.',
    ],
  },
  exercises: [ex111, ex112, ex113],
};
