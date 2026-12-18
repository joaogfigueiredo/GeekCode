import { defineExercise } from '../../harness/build';
import { ref, type Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { aggregateDiagram } from '../diagrams';

const LESSON = 'l2-3';
const PHASE = 'phase-2';

/* ------------------------------------------------------------------ */
/* 2.3.1 — Value Objects imutáveis: Money, Email, Cpf                  */
/* ------------------------------------------------------------------ */

const money = (amount: number, currency: string, as: string): Step => ({ call: 'Money.of', args: [amount, currency], as });

const ex231 = defineExercise({
  id: 'ex-2-3-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Value Objects imutáveis: Money, Email e Cpf',
  difficulty: 'Essencial',
  description: `O sistema financeiro guarda preços como \`float\` e já apareceu um boleto de **R$ 0,30000000000000004**. E-mails chegam com espaço e letra maiúscula, e CPFs inválidos passam direto para a nota fiscal.

Crie três **Value Objects**: imutáveis, validados na criação e comparados **pelo valor**, não pela referência.

**\`Money\`** — centavos inteiros + moeda (\`'BRL'\`, \`'USD'\`, \`'EUR'\`).
- \`Money.of(amountCents, currency)\`: valor não inteiro → \`TypeError\`; negativo → \`NegativeMoneyError\`; moeda fora da lista → \`InvalidCurrencyError\`.
- \`amount()\` e \`currency()\` devolvem os dados.
- \`add(other)\` e \`subtract(other)\` devolvem um **novo** \`Money\`. Moedas diferentes → \`CurrencyMismatchError\`; resultado negativo → \`NegativeMoneyError\`.
- \`multiply(factor)\`: arredonda **meio para cima** (\`floor(x + 0.5)\`); fator negativo → \`NegativeMoneyError\`.
- \`allocate(ratios)\`: divide o valor nas proporções sem perder nenhum centavo. Cada parte recebe \`floor(valor × ratio / soma)\`; os centavos que sobram vão, um a um, para as primeiras partes com ratio maior que zero. Lista vazia, ratio negativo ou soma zero → \`InvalidAllocationError\`.
- \`equals(other)\`: mesma quantia **e** mesma moeda.
- \`format()\`: \`'R$ 1.234,56'\`, \`'US$ 0,05'\`, \`'€ 10,00'\` (milhar com ponto, decimal com vírgula).

**\`Email(raw)\`** — remove espaços das pontas e converte para minúsculas. É inválido (\`InvalidEmailError\`) se: não tiver exatamente um \`@\`; tiver espaço no meio; a parte local estiver vazia ou passar de 64 caracteres; o domínio não tiver pelo menos dois rótulos separados por ponto; algum rótulo estiver vazio, tiver caractere fora de \`a-z\`, \`0-9\`, \`-\` ou começar/terminar com \`-\`; o último rótulo tiver menos de 2 caracteres. Métodos: \`value()\`, \`domain()\`, \`equals(other)\`.

**\`Cpf(raw)\`** — aceita \`'529.982.247-25'\` ou \`'52998224725'\` (remove pontos, hífen e espaços das pontas). Precisa ter 11 dígitos, não pode ter todos os dígitos iguais e os **dois dígitos verificadores** devem conferir; senão, \`InvalidCpfError\`. Métodos: \`digits()\`, \`formatted()\`, \`equals(other)\`.

**Dígito verificador:** para os 9 primeiros dígitos, multiplique cada um pelos pesos 10, 9, …, 2 e some; \`resto = soma × 10 % 11\`; se o resto for 10, o dígito é 0. O segundo dígito usa os 10 primeiros com pesos 11, 10, …, 2.`,
  examples: [
    { input: "Money.of(1050, 'BRL').add(Money.of(250, 'BRL')).format()", output: "'R$ 13,00'" },
    {
      input: "Money.of(1000, 'BRL').allocate([1, 1, 1])",
      output: '[334, 333, 333] (em centavos)',
      explanation: 'Dividir 10 reais em três não pode sumir com 1 centavo: a sobra vai para a primeira parte.',
    },
    { input: "new Cpf('52998224725').formatted()", output: "'529.982.247-25'" },
  ],
  constraints: ['Nada de float para representar dinheiro: sempre centavos inteiros.', 'Toda operação devolve um objeto novo; o original nunca muda.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class CurrencyMismatchError(ValueError):
    pass


class NegativeMoneyError(ValueError):
    pass


class InvalidCurrencyError(ValueError):
    pass


class InvalidAllocationError(ValueError):
    pass


class InvalidEmailError(ValueError):
    pass


class InvalidCpfError(ValueError):
    pass


class Money:
    @classmethod
    def of(cls, amount_cents, currency):
        raise NotImplementedError

    def amount(self):
        raise NotImplementedError

    def currency(self):
        raise NotImplementedError

    def add(self, other):
        raise NotImplementedError

    def subtract(self, other):
        raise NotImplementedError

    def multiply(self, factor):
        raise NotImplementedError

    def allocate(self, ratios):
        raise NotImplementedError

    def equals(self, other):
        raise NotImplementedError

    def format(self):
        raise NotImplementedError


class Email:
    def __init__(self, raw):
        raise NotImplementedError

    def value(self):
        raise NotImplementedError

    def domain(self):
        raise NotImplementedError

    def equals(self, other):
        raise NotImplementedError


class Cpf:
    def __init__(self, raw):
        raise NotImplementedError

    def digits(self):
        raise NotImplementedError

    def formatted(self):
        raise NotImplementedError

    def equals(self, other):
        raise NotImplementedError
`,
    javascript: `class CurrencyMismatchError extends Error {}
class NegativeMoneyError extends Error {}
class InvalidCurrencyError extends Error {}
class InvalidAllocationError extends Error {}
class InvalidEmailError extends Error {}
class InvalidCpfError extends Error {}

class Money {
  static of(amountCents, currency) {}

  amount() {}

  currency() {}

  add(other) {}

  subtract(other) {}

  multiply(factor) {}

  allocate(ratios) {}

  equals(other) {}

  format() {}
}

class Email {
  constructor(raw) {}

  value() {}

  domain() {}

  equals(other) {}
}

class Cpf {
  constructor(raw) {}

  digits() {}

  formatted() {}

  equals(other) {}
}
`,
    php: `<?php

class CurrencyMismatchError extends DomainException {}
class NegativeMoneyError extends DomainException {}
class InvalidCurrencyError extends InvalidArgumentException {}
class InvalidAllocationError extends InvalidArgumentException {}
class InvalidEmailError extends InvalidArgumentException {}
class InvalidCpfError extends InvalidArgumentException {}

final class Money
{
    public static function of(int|float $amountCents, string $currency): self
    {
        throw new Exception('Não implementado');
    }

    public function amount(): int
    {
        throw new Exception('Não implementado');
    }

    public function currency(): string
    {
        throw new Exception('Não implementado');
    }

    public function add(Money $other): Money
    {
        throw new Exception('Não implementado');
    }

    public function subtract(Money $other): Money
    {
        throw new Exception('Não implementado');
    }

    public function multiply(int|float $factor): Money
    {
        throw new Exception('Não implementado');
    }

    /** @return Money[] */
    public function allocate(array $ratios): array
    {
        throw new Exception('Não implementado');
    }

    public function equals(Money $other): bool
    {
        throw new Exception('Não implementado');
    }

    public function format(): string
    {
        throw new Exception('Não implementado');
    }
}

final class Email
{
    public function __construct(string $raw)
    {
        throw new Exception('Não implementado');
    }

    public function value(): string
    {
        throw new Exception('Não implementado');
    }

    public function domain(): string
    {
        throw new Exception('Não implementado');
    }

    public function equals(Email $other): bool
    {
        throw new Exception('Não implementado');
    }
}

final class Cpf
{
    public function __construct(string $raw)
    {
        throw new Exception('Não implementado');
    }

    public function digits(): string
    {
        throw new Exception('Não implementado');
    }

    public function formatted(): string
    {
        throw new Exception('Não implementado');
    }

    public function equals(Cpf $other): bool
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import math
import re


class CurrencyMismatchError(ValueError):
    pass


class NegativeMoneyError(ValueError):
    pass


class InvalidCurrencyError(ValueError):
    pass


class InvalidAllocationError(ValueError):
    pass


class InvalidEmailError(ValueError):
    pass


class InvalidCpfError(ValueError):
    pass


SYMBOLS = {"BRL": "R$", "USD": "US$", "EUR": "€"}


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


class Money:
    __slots__ = ("_amount", "_currency")

    def __init__(self, amount_cents, currency):
        if not _is_int(amount_cents):
            raise TypeError("o valor deve ser um inteiro em centavos")
        if amount_cents < 0:
            raise NegativeMoneyError("dinheiro não pode ser negativo")
        if currency not in SYMBOLS:
            raise InvalidCurrencyError(f"moeda não suportada: {currency}")
        object.__setattr__(self, "_amount", amount_cents)
        object.__setattr__(self, "_currency", currency)

    def __setattr__(self, name, value):
        raise AttributeError("Money é imutável")

    @classmethod
    def of(cls, amount_cents, currency):
        return cls(amount_cents, currency)

    def amount(self):
        return self._amount

    def currency(self):
        return self._currency

    def _same_currency(self, other):
        if other._currency != self._currency:
            raise CurrencyMismatchError(f"{self._currency} x {other._currency}")

    def add(self, other):
        self._same_currency(other)
        return Money(self._amount + other._amount, self._currency)

    def subtract(self, other):
        self._same_currency(other)
        return Money(self._amount - other._amount, self._currency)

    def multiply(self, factor):
        if factor < 0:
            raise NegativeMoneyError("fator negativo")
        return Money(math.floor(self._amount * factor + 0.5), self._currency)

    def allocate(self, ratios):
        if not ratios or any(r < 0 for r in ratios) or sum(ratios) <= 0:
            raise InvalidAllocationError("proporções inválidas")
        total = sum(ratios)
        shares = [self._amount * r // total for r in ratios]
        remainder = self._amount - sum(shares)
        for i, ratio in enumerate(ratios):
            if remainder == 0:
                break
            if ratio > 0:
                shares[i] += 1
                remainder -= 1
        return [Money(share, self._currency) for share in shares]

    def equals(self, other):
        return isinstance(other, Money) and self._amount == other._amount and self._currency == other._currency

    __eq__ = equals

    def __hash__(self):
        return hash((self._amount, self._currency))

    def format(self):
        reais, cents = divmod(self._amount, 100)
        grouped = f"{reais:,}".replace(",", ".")
        return f"{SYMBOLS[self._currency]} {grouped},{cents:02d}"


_LABEL = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")


class Email:
    __slots__ = ("_value",)

    def __init__(self, raw):
        value = str(raw).strip().lower()
        if value.count("@") != 1 or any(ch.isspace() for ch in value):
            raise InvalidEmailError(f"e-mail inválido: {raw!r}")
        local, domain = value.split("@")
        labels = domain.split(".")
        if (
            not local
            or len(local) > 64
            or len(labels) < 2
            or len(labels[-1]) < 2
            or not all(_LABEL.match(label) for label in labels)
        ):
            raise InvalidEmailError(f"e-mail inválido: {raw!r}")
        self._value = value

    def value(self):
        return self._value

    def domain(self):
        return self._value.split("@")[1]

    def equals(self, other):
        return isinstance(other, Email) and other._value == self._value


def _check_digit(base):
    weight = len(base) + 1
    total = sum(int(d) * (weight - i) for i, d in enumerate(base))
    rest = total * 10 % 11
    return 0 if rest == 10 else rest


class Cpf:
    __slots__ = ("_digits",)

    def __init__(self, raw):
        digits = str(raw).strip().replace(".", "").replace("-", "")
        if len(digits) != 11 or any(ch not in "0123456789" for ch in digits) or len(set(digits)) == 1:
            raise InvalidCpfError(f"CPF inválido: {raw!r}")
        if _check_digit(digits[:9]) != int(digits[9]) or _check_digit(digits[:10]) != int(digits[10]):
            raise InvalidCpfError(f"dígito verificador não confere: {raw!r}")
        self._digits = digits

    def digits(self):
        return self._digits

    def formatted(self):
        d = self._digits
        return f"{d[:3]}.{d[3:6]}.{d[6:9]}-{d[9:]}"

    def equals(self, other):
        return isinstance(other, Cpf) and other._digits == self._digits
`,
    javascript: `class CurrencyMismatchError extends Error {}
class NegativeMoneyError extends Error {}
class InvalidCurrencyError extends Error {}
class InvalidAllocationError extends Error {}
class InvalidEmailError extends Error {}
class InvalidCpfError extends Error {}

const SYMBOLS = { BRL: 'R$', USD: 'US$', EUR: '€' };

function groupThousands(n) {
  const s = String(n);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += '.';
    out += s[i];
  }
  return out;
}

class Money {
  #amount;
  #currency;

  constructor(amountCents, currency) {
    if (!Number.isInteger(amountCents)) throw new TypeError('o valor deve ser um inteiro em centavos');
    if (amountCents < 0) throw new NegativeMoneyError('dinheiro não pode ser negativo');
    if (!Object.hasOwn(SYMBOLS, currency)) throw new InvalidCurrencyError('moeda não suportada: ' + currency);
    this.#amount = amountCents;
    this.#currency = currency;
    Object.freeze(this);
  }

  static of(amountCents, currency) {
    return new Money(amountCents, currency);
  }

  amount() {
    return this.#amount;
  }

  currency() {
    return this.#currency;
  }

  #sameCurrency(other) {
    if (other.currency() !== this.#currency) {
      throw new CurrencyMismatchError(this.#currency + ' x ' + other.currency());
    }
  }

  add(other) {
    this.#sameCurrency(other);
    return new Money(this.#amount + other.amount(), this.#currency);
  }

  subtract(other) {
    this.#sameCurrency(other);
    return new Money(this.#amount - other.amount(), this.#currency);
  }

  multiply(factor) {
    if (factor < 0) throw new NegativeMoneyError('fator negativo');
    return new Money(Math.floor(this.#amount * factor + 0.5), this.#currency);
  }

  allocate(ratios) {
    const total = ratios.reduce((sum, r) => sum + r, 0);
    if (ratios.length === 0 || ratios.some((r) => r < 0) || total <= 0) {
      throw new InvalidAllocationError('proporções inválidas');
    }
    const shares = ratios.map((r) => Math.floor((this.#amount * r) / total));
    let remainder = this.#amount - shares.reduce((sum, s) => sum + s, 0);
    for (let i = 0; i < ratios.length && remainder > 0; i++) {
      if (ratios[i] > 0) {
        shares[i] += 1;
        remainder -= 1;
      }
    }
    return shares.map((share) => new Money(share, this.#currency));
  }

  equals(other) {
    return other instanceof Money && other.amount() === this.#amount && other.currency() === this.#currency;
  }

  format() {
    const reais = Math.floor(this.#amount / 100);
    const cents = String(this.#amount % 100).padStart(2, '0');
    return SYMBOLS[this.#currency] + ' ' + groupThousands(reais) + ',' + cents;
  }
}

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

class Email {
  #value;

  constructor(raw) {
    const value = String(raw).trim().toLowerCase();
    const parts = value.split('@');
    const invalid = () => new InvalidEmailError('e-mail inválido: ' + raw);
    if (parts.length !== 2 || /\\s/.test(value)) throw invalid();
    const [local, domain] = parts;
    const labels = domain.split('.');
    if (
      local.length === 0 ||
      local.length > 64 ||
      labels.length < 2 ||
      labels[labels.length - 1].length < 2 ||
      !labels.every((label) => LABEL.test(label))
    ) {
      throw invalid();
    }
    this.#value = value;
    Object.freeze(this);
  }

  value() {
    return this.#value;
  }

  domain() {
    return this.#value.split('@')[1];
  }

  equals(other) {
    return other instanceof Email && other.value() === this.#value;
  }
}

function checkDigit(base) {
  const weight = base.length + 1;
  let total = 0;
  for (let i = 0; i < base.length; i++) total += Number(base[i]) * (weight - i);
  const rest = (total * 10) % 11;
  return rest === 10 ? 0 : rest;
}

class Cpf {
  #digits;

  constructor(raw) {
    const digits = String(raw).trim().replaceAll('.', '').replaceAll('-', '');
    if (!/^[0-9]{11}$/.test(digits) || new Set(digits).size === 1) {
      throw new InvalidCpfError('CPF inválido: ' + raw);
    }
    if (checkDigit(digits.slice(0, 9)) !== Number(digits[9]) || checkDigit(digits.slice(0, 10)) !== Number(digits[10])) {
      throw new InvalidCpfError('dígito verificador não confere: ' + raw);
    }
    this.#digits = digits;
    Object.freeze(this);
  }

  digits() {
    return this.#digits;
  }

  formatted() {
    const d = this.#digits;
    return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9);
  }

  equals(other) {
    return other instanceof Cpf && other.digits() === this.#digits;
  }
}
`,
    php: `<?php

class CurrencyMismatchError extends DomainException {}
class NegativeMoneyError extends DomainException {}
class InvalidCurrencyError extends InvalidArgumentException {}
class InvalidAllocationError extends InvalidArgumentException {}
class InvalidEmailError extends InvalidArgumentException {}
class InvalidCpfError extends InvalidArgumentException {}

final class Money
{
    private const SYMBOLS = ['BRL' => 'R$', 'USD' => 'US$', 'EUR' => '€'];

    private function __construct(private readonly int $amount, private readonly string $currency) {}

    public static function of(int|float $amountCents, string $currency): self
    {
        if (!is_int($amountCents)) {
            throw new TypeError('o valor deve ser um inteiro em centavos');
        }
        if ($amountCents < 0) {
            throw new NegativeMoneyError('dinheiro não pode ser negativo');
        }
        if (!array_key_exists($currency, self::SYMBOLS)) {
            throw new InvalidCurrencyError("moeda não suportada: {$currency}");
        }
        return new self($amountCents, $currency);
    }

    public function amount(): int
    {
        return $this->amount;
    }

    public function currency(): string
    {
        return $this->currency;
    }

    private function assertSameCurrency(Money $other): void
    {
        if ($other->currency !== $this->currency) {
            throw new CurrencyMismatchError("{$this->currency} x {$other->currency}");
        }
    }

    public function add(Money $other): Money
    {
        $this->assertSameCurrency($other);
        return self::of($this->amount + $other->amount, $this->currency);
    }

    public function subtract(Money $other): Money
    {
        $this->assertSameCurrency($other);
        return self::of($this->amount - $other->amount, $this->currency);
    }

    public function multiply(int|float $factor): Money
    {
        if ($factor < 0) {
            throw new NegativeMoneyError('fator negativo');
        }
        return self::of((int) floor($this->amount * $factor + 0.5), $this->currency);
    }

    /** @return Money[] */
    public function allocate(array $ratios): array
    {
        $total = array_sum($ratios);
        foreach ($ratios as $ratio) {
            if ($ratio < 0) {
                throw new InvalidAllocationError('proporções inválidas');
            }
        }
        if ($ratios === [] || $total <= 0) {
            throw new InvalidAllocationError('proporções inválidas');
        }
        $shares = array_map(fn ($r) => intdiv($this->amount * $r, $total), $ratios);
        $remainder = $this->amount - array_sum($shares);
        foreach ($ratios as $i => $ratio) {
            if ($remainder === 0) {
                break;
            }
            if ($ratio > 0) {
                $shares[$i]++;
                $remainder--;
            }
        }
        return array_map(fn ($share) => self::of($share, $this->currency), $shares);
    }

    public function equals(Money $other): bool
    {
        return $other->amount === $this->amount && $other->currency === $this->currency;
    }

    public function format(): string
    {
        $reais = number_format(intdiv($this->amount, 100), 0, ',', '.');
        return self::SYMBOLS[$this->currency] . ' ' . $reais . ',' . sprintf('%02d', $this->amount % 100);
    }
}

final class Email
{
    private readonly string $value;

    public function __construct(string $raw)
    {
        $value = strtolower(trim($raw));
        $parts = explode('@', $value);
        if (count($parts) !== 2 || preg_match('/\\s/', $value)) {
            throw new InvalidEmailError("e-mail inválido: {$raw}");
        }
        [$local, $domain] = $parts;
        $labels = explode('.', $domain);
        $validLabels = array_filter($labels, fn ($l) => preg_match('/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/', $l) === 1);
        if (
            $local === ''
            || strlen($local) > 64
            || count($labels) < 2
            || strlen(end($labels)) < 2
            || count($validLabels) !== count($labels)
        ) {
            throw new InvalidEmailError("e-mail inválido: {$raw}");
        }
        $this->value = $value;
    }

    public function value(): string
    {
        return $this->value;
    }

    public function domain(): string
    {
        return explode('@', $this->value)[1];
    }

    public function equals(Email $other): bool
    {
        return $other->value === $this->value;
    }
}

final class Cpf
{
    private readonly string $digits;

    public function __construct(string $raw)
    {
        $digits = str_replace(['.', '-'], '', trim($raw));
        if (!preg_match('/^[0-9]{11}$/', $digits) || count(array_unique(str_split($digits))) === 1) {
            throw new InvalidCpfError("CPF inválido: {$raw}");
        }
        if (
            self::checkDigit(substr($digits, 0, 9)) !== (int) $digits[9]
            || self::checkDigit(substr($digits, 0, 10)) !== (int) $digits[10]
        ) {
            throw new InvalidCpfError("dígito verificador não confere: {$raw}");
        }
        $this->digits = $digits;
    }

    private static function checkDigit(string $base): int
    {
        $weight = strlen($base) + 1;
        $total = 0;
        foreach (str_split($base) as $i => $digit) {
            $total += (int) $digit * ($weight - $i);
        }
        $rest = $total * 10 % 11;
        return $rest === 10 ? 0 : $rest;
    }

    public function digits(): string
    {
        return $this->digits;
    }

    public function formatted(): string
    {
        $d = $this->digits;
        return substr($d, 0, 3) . '.' . substr($d, 3, 3) . '.' . substr($d, 6, 3) . '-' . substr($d, 9);
    }

    public function equals(Cpf $other): bool
    {
        return $other->digits === $this->digits;
    }
}
`,
  },
  solutionExplanation: `Um Value Object não tem identidade: dois \`Money(1000, 'BRL')\` são **o mesmo valor**, por isso \`equals\` compara os dados e não a referência. Como ninguém pode alterá-lo depois de criado (campos privados + \`freeze\`/\`readonly\`/\`__setattr__\` bloqueado), um \`Money\` pode ser compartilhado à vontade sem medo de efeito colateral.

Toda validação mora no construtor (ou na fábrica \`of\`): se o objeto existe, ele é válido — o resto do sistema nunca mais precisa perguntar "esse e-mail tem @?". Guardar dinheiro em **centavos inteiros** elimina o erro de ponto flutuante; \`allocate\` mostra o cuidado extra que dinheiro exige: dividir R$ 10,00 por três dá 3,33 + 3,33 + 3,33 = 9,99, e o centavo que sobra precisa ir para alguém (as primeiras partes), senão a contabilidade não fecha.

O CPF valida os dois dígitos verificadores com a regra oficial (pesos decrescentes, \`soma × 10 % 11\`) e rejeita sequências repetidas como \`111.111.111-11\`, que passariam no cálculo mas não são documentos reais.`,
  tests: [
    {
      name: 'Soma de dinheiro e formatação',
      hidden: false,
      steps: [
        money(1050, 'BRL', 'a'),
        money(250, 'BRL', 'b'),
        { call: 'a.add', args: [ref('b')], as: 'c' },
        { call: 'c.amount', expect: 1300 },
        { call: 'c.format', expect: 'R$ 13,00' },
      ],
    },
    {
      name: 'E-mail é normalizado',
      hidden: false,
      steps: [
        { new: 'Email', args: ['  Ana.Souza@Exemplo.COM.br '], as: 'e' },
        { call: 'e.value', expect: 'ana.souza@exemplo.com.br' },
        { call: 'e.domain', expect: 'exemplo.com.br' },
      ],
    },
    {
      name: 'CPF válido é formatado',
      hidden: false,
      steps: [
        { new: 'Cpf', args: ['52998224725'], as: 'c' },
        { call: 'c.formatted', expect: '529.982.247-25' },
        { call: 'c.digits', expect: '52998224725' },
      ],
    },
    {
      name: 'Moedas diferentes não se misturam',
      steps: [
        money(1000, 'BRL', 'brl'),
        money(1000, 'USD', 'usd'),
        { call: 'brl.add', args: [ref('usd')], throws: 'CurrencyMismatchError' },
        { call: 'brl.subtract', args: [ref('usd')], throws: 'CurrencyMismatchError' },
      ],
    },
    {
      name: 'Subtração não pode ficar negativa',
      steps: [
        money(1000, 'BRL', 'a'),
        money(1, 'BRL', 'b'),
        { call: 'a.subtract', args: [ref('b')], as: 'c' },
        { call: 'c.amount', expect: 999 },
        { call: 'b.subtract', args: [ref('a')], throws: 'NegativeMoneyError' },
      ],
    },
    {
      name: 'Criação inválida de Money',
      steps: [
        { call: 'Money.of', args: [-1, 'BRL'], throws: 'NegativeMoneyError' },
        { call: 'Money.of', args: [10, 'XYZ'], throws: 'InvalidCurrencyError' },
        { call: 'Money.of', args: [10.5, 'BRL'], throws: 'TypeError' },
        { call: 'Money.of', args: [0, 'EUR'], as: 'zero' },
        { call: 'zero.format', expect: '€ 0,00' },
      ],
    },
    {
      name: 'Multiplicação arredonda meio para cima',
      steps: [
        money(1999, 'BRL', 'a'),
        { call: 'a.multiply', args: [1.1], as: 'b' },
        { call: 'b.amount', expect: 2199 },
        money(25, 'BRL', 'c'),
        { call: 'c.multiply', args: [0.5], as: 'd' },
        { call: 'd.amount', expect: 13 },
        money(100, 'BRL', 'e'),
        { call: 'e.multiply', args: [3], as: 'f' },
        { call: 'f.amount', expect: 300 },
        { call: 'e.multiply', args: [-1], throws: 'NegativeMoneyError' },
      ],
    },
    {
      name: 'Rateio em partes iguais não perde centavo',
      steps: [
        money(1000, 'BRL', 'm'),
        { call: 'm.allocate', args: [[1, 1, 1]], as: 'parts' },
        { call: 'parts[0].amount', expect: 334 },
        { call: 'parts[1].amount', expect: 333 },
        { call: 'parts[2].amount', expect: 333 },
        { call: 'parts[2].currency', expect: 'BRL' },
      ],
    },
    {
      name: 'Rateio proporcional e com parte zero',
      steps: [
        money(1001, 'USD', 'm'),
        { call: 'm.allocate', args: [[70, 30]], as: 'p' },
        { call: 'p[0].amount', expect: 701 },
        { call: 'p[1].amount', expect: 300 },
        money(5, 'USD', 'n'),
        { call: 'n.allocate', args: [[0, 1, 1]], as: 'q' },
        { call: 'q[0].amount', expect: 0 },
        { call: 'q[1].amount', expect: 3 },
        { call: 'q[2].amount', expect: 2 },
      ],
    },
    {
      name: 'Rateio inválido',
      steps: [
        money(100, 'BRL', 'm'),
        { call: 'm.allocate', args: [[]], throws: 'InvalidAllocationError' },
        { call: 'm.allocate', args: [[0, 0]], throws: 'InvalidAllocationError' },
        { call: 'm.allocate', args: [[2, -1]], throws: 'InvalidAllocationError' },
      ],
    },
    {
      name: 'Imutabilidade e igualdade por valor',
      steps: [
        money(1000, 'BRL', 'a'),
        money(1, 'BRL', 'um'),
        { call: 'a.add', args: [ref('um')] },
        { call: 'a.multiply', args: [2] },
        { call: 'a.amount', expect: 1000 },
        money(1000, 'BRL', 'b'),
        money(1000, 'USD', 'c'),
        { call: 'a.equals', args: [ref('b')], expect: true },
        { call: 'a.equals', args: [ref('c')], expect: false },
        { call: 'a.equals', args: [ref('um')], expect: false },
      ],
    },
    {
      name: 'Formatação com milhar e moedas',
      steps: [
        money(123456789, 'BRL', 'a'),
        { call: 'a.format', expect: 'R$ 1.234.567,89' },
        money(5, 'USD', 'b'),
        { call: 'b.format', expect: 'US$ 0,05' },
        money(100000, 'EUR', 'c'),
        { call: 'c.format', expect: '€ 1.000,00' },
        money(99999, 'BRL', 'd'),
        { call: 'd.format', expect: 'R$ 999,99' },
      ],
    },
    {
      name: 'E-mails inválidos são rejeitados',
      steps: [
        { new: 'Email', args: ['semarroba.com'], as: 'x1', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana@exemplo'], as: 'x2', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana@@exemplo.com'], as: 'x3', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana souza@exemplo.com'], as: 'x4', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['@exemplo.com'], as: 'x5', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana@-exemplo.com'], as: 'x6', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana@exemplo..com'], as: 'x7', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana@exemplo.c'], as: 'x8', throws: 'InvalidEmailError' },
        { new: 'Email', args: ['ana@exem_plo.com'], as: 'x9', throws: 'InvalidEmailError' },
      ],
    },
    {
      name: 'Igualdade de e-mails ignora caixa e espaços',
      steps: [
        { new: 'Email', args: ['Joao@Loja.com'], as: 'a' },
        { new: 'Email', args: [' joao@loja.com'], as: 'b' },
        { new: 'Email', args: ['joao@loja.com.br'], as: 'c' },
        { call: 'a.equals', args: [ref('b')], expect: true },
        { call: 'a.equals', args: [ref('c')], expect: false },
        { new: 'Email', args: ['dev-team+alertas@sub-dominio.empresa.io'], as: 'd' },
        { call: 'd.domain', expect: 'sub-dominio.empresa.io' },
      ],
    },
    {
      name: 'CPFs inválidos são rejeitados',
      steps: [
        { new: 'Cpf', args: ['52998224724'], as: 'x1', throws: 'InvalidCpfError' },
        { new: 'Cpf', args: ['111.111.111-11'], as: 'x2', throws: 'InvalidCpfError' },
        { new: 'Cpf', args: ['123'], as: 'x3', throws: 'InvalidCpfError' },
        { new: 'Cpf', args: ['529.982.247-2a'], as: 'x4', throws: 'InvalidCpfError' },
        { new: 'Cpf', args: ['5299822472500'], as: 'x5', throws: 'InvalidCpfError' },
        { new: 'Cpf', args: ['39053344715'], as: 'x6', throws: 'InvalidCpfError' },
      ],
    },
    {
      name: 'CPF aceita formatos diferentes do mesmo número',
      steps: [
        { new: 'Cpf', args: [' 111.444.777-35 '], as: 'a' },
        { new: 'Cpf', args: ['11144477735'], as: 'b' },
        { new: 'Cpf', args: ['123.456.789-09'], as: 'c' },
        { call: 'a.digits', expect: '11144477735' },
        { call: 'a.equals', args: [ref('b')], expect: true },
        { call: 'a.equals', args: [ref('c')], expect: false },
        { call: 'c.formatted', expect: '123.456.789-09' },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 2.3.2 — Entidade com ciclo de vida: Pedido                          */
/* ------------------------------------------------------------------ */

const pedidoComItem: Step[] = [
  { new: 'Pedido', args: ['p-1'], as: 'p' },
  { call: 'p.adicionarItem', args: ['TECLADO', 25000, 1] },
];

const ex232 = defineExercise({
  id: 'ex-2-3-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Entidade Pedido com máquina de estados',
  difficulty: 'Intermediário',
  description: `No sistema atual, \`pedido.status\` é um campo público e qualquer parte do código escreve nele. Já houve pedido **entregue sem ter sido pago** e pedido cancelado depois de sair para a transportadora.

Modele a entidade \`Pedido\`, que tem **identidade** (o id nunca muda) e um **ciclo de vida** protegido por uma máquina de estados:

\`\`\`
RASCUNHO ──pagar──▶ PAGO ──enviar──▶ ENVIADO ──entregar──▶ ENTREGUE
    │                 │
    └──cancelar──▶ CANCELADO ◀──cancelar──┘
\`\`\`

**\`new Pedido(id)\`** começa em \`'RASCUNHO'\`.
- \`id()\`, \`status()\`, \`total()\` (soma de preço × quantidade), \`codigoRastreio()\` (\`null\` até o envio).
- \`historico()\` → lista de status visitados, começando por \`'RASCUNHO'\`.
- \`adicionarItem(sku, precoCentavos, quantidade)\`: só em \`RASCUNHO\` (senão \`PedidoBloqueadoError\`). Quantidade inteira ≥ 1 e preço inteiro ≥ 0; senão \`ItemInvalidoError\`. Repetir o sku soma a quantidade; repetir com **preço diferente** → \`ItemInvalidoError\`.
- \`pagar()\`: \`RASCUNHO → PAGO\`. Pedido sem itens → \`PedidoVazioError\`.
- \`enviar(codigoRastreio)\`: \`PAGO → ENVIADO\`, guarda o código.
- \`entregar()\`: \`ENVIADO → ENTREGUE\`.
- \`cancelar(motivo)\`: de \`RASCUNHO\` ou \`PAGO\` para \`CANCELADO\`.
- \`podeTransicionarPara(status)\` → \`true\`/\`false\` conforme o diagrama.
- Qualquer transição fora do diagrama lança \`TransicaoInvalidaError\` e **não altera nada**.

**Eventos de domínio:** cada transição bem-sucedida registra um evento; \`puxarEventos()\` devolve os eventos pendentes em ordem e esvazia a lista.
- \`{ tipo: 'PedidoPago', pedidoId, total }\`
- \`{ tipo: 'PedidoEnviado', pedidoId, codigoRastreio }\`
- \`{ tipo: 'PedidoEntregue', pedidoId }\`
- \`{ tipo: 'PedidoCancelado', pedidoId, motivo, reembolsar }\` — \`reembolsar\` é \`true\` se o pedido estava \`PAGO\`.`,
  examples: [
    {
      input: "p = new Pedido('p-1'); p.adicionarItem('TECLADO', 25000, 1); p.pagar(); p.enviar('BR123')",
      output: "p.status() → 'ENVIADO'; p.historico() → ['RASCUNHO', 'PAGO', 'ENVIADO']",
    },
    {
      input: "p.entregar() em um pedido PAGO",
      output: 'TransicaoInvalidaError',
      explanation: 'Não existe seta de PAGO para ENTREGUE: o pedido precisa ser enviado antes.',
    },
  ],
  constraints: ['O status só muda pelos métodos de negócio (nada de setter).', 'Uma transição inválida não pode deixar o pedido pela metade.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class TransicaoInvalidaError(Exception):
    pass


class PedidoBloqueadoError(Exception):
    pass


class PedidoVazioError(Exception):
    pass


class ItemInvalidoError(ValueError):
    pass


class Pedido:
    def __init__(self, pedido_id):
        raise NotImplementedError

    def id(self):
        raise NotImplementedError

    def status(self):
        raise NotImplementedError

    def total(self):
        raise NotImplementedError

    def historico(self):
        raise NotImplementedError

    def codigo_rastreio(self):
        raise NotImplementedError

    def pode_transicionar_para(self, destino):
        raise NotImplementedError

    def adicionar_item(self, sku, preco_centavos, quantidade):
        raise NotImplementedError

    def pagar(self):
        raise NotImplementedError

    def enviar(self, codigo_rastreio):
        raise NotImplementedError

    def entregar(self):
        raise NotImplementedError

    def cancelar(self, motivo):
        raise NotImplementedError

    def puxar_eventos(self):
        raise NotImplementedError
`,
    javascript: `class TransicaoInvalidaError extends Error {}
class PedidoBloqueadoError extends Error {}
class PedidoVazioError extends Error {}
class ItemInvalidoError extends Error {}

class Pedido {
  constructor(id) {}

  id() {}

  status() {}

  total() {}

  historico() {}

  codigoRastreio() {}

  podeTransicionarPara(destino) {}

  adicionarItem(sku, precoCentavos, quantidade) {}

  pagar() {}

  enviar(codigoRastreio) {}

  entregar() {}

  cancelar(motivo) {}

  puxarEventos() {}
}
`,
    php: `<?php

class TransicaoInvalidaError extends DomainException {}
class PedidoBloqueadoError extends DomainException {}
class PedidoVazioError extends DomainException {}
class ItemInvalidoError extends InvalidArgumentException {}

final class Pedido
{
    public function __construct(string $id)
    {
        throw new Exception('Não implementado');
    }

    public function id(): string
    {
        throw new Exception('Não implementado');
    }

    public function status(): string
    {
        throw new Exception('Não implementado');
    }

    public function total(): int
    {
        throw new Exception('Não implementado');
    }

    public function historico(): array
    {
        throw new Exception('Não implementado');
    }

    public function codigoRastreio(): ?string
    {
        throw new Exception('Não implementado');
    }

    public function podeTransicionarPara(string $destino): bool
    {
        throw new Exception('Não implementado');
    }

    public function adicionarItem(string $sku, int|float $precoCentavos, int|float $quantidade): void
    {
        throw new Exception('Não implementado');
    }

    public function pagar(): void
    {
        throw new Exception('Não implementado');
    }

    public function enviar(string $codigoRastreio): void
    {
        throw new Exception('Não implementado');
    }

    public function entregar(): void
    {
        throw new Exception('Não implementado');
    }

    public function cancelar(string $motivo): void
    {
        throw new Exception('Não implementado');
    }

    public function puxarEventos(): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class TransicaoInvalidaError(Exception):
    pass


class PedidoBloqueadoError(Exception):
    pass


class PedidoVazioError(Exception):
    pass


class ItemInvalidoError(ValueError):
    pass


TRANSICOES = {
    "RASCUNHO": {"PAGO", "CANCELADO"},
    "PAGO": {"ENVIADO", "CANCELADO"},
    "ENVIADO": {"ENTREGUE"},
    "ENTREGUE": set(),
    "CANCELADO": set(),
}


def _inteiro(valor):
    return isinstance(valor, int) and not isinstance(valor, bool)


class Pedido:
    def __init__(self, pedido_id):
        self._id = pedido_id
        self._status = "RASCUNHO"
        self._itens = {}
        self._historico = ["RASCUNHO"]
        self._eventos = []
        self._codigo_rastreio = None

    def id(self):
        return self._id

    def status(self):
        return self._status

    def total(self):
        return sum(item["preco"] * item["quantidade"] for item in self._itens.values())

    def historico(self):
        return list(self._historico)

    def codigo_rastreio(self):
        return self._codigo_rastreio

    def pode_transicionar_para(self, destino):
        return destino in TRANSICOES[self._status]

    def adicionar_item(self, sku, preco_centavos, quantidade):
        if self._status != "RASCUNHO":
            raise PedidoBloqueadoError(f"pedido {self._status} não aceita itens")
        if not _inteiro(quantidade) or quantidade < 1 or not _inteiro(preco_centavos) or preco_centavos < 0:
            raise ItemInvalidoError("preço e quantidade devem ser inteiros válidos")
        atual = self._itens.get(sku)
        if atual is None:
            self._itens[sku] = {"preco": preco_centavos, "quantidade": quantidade}
        elif atual["preco"] != preco_centavos:
            raise ItemInvalidoError(f"preço divergente para {sku}")
        else:
            atual["quantidade"] += quantidade

    def _exigir(self, destino):
        if not self.pode_transicionar_para(destino):
            raise TransicaoInvalidaError(f"{self._status} -> {destino} não é permitido")

    def _mudar_para(self, destino, evento):
        self._status = destino
        self._historico.append(destino)
        self._eventos.append(evento)

    def pagar(self):
        self._exigir("PAGO")
        if not self._itens:
            raise PedidoVazioError("pedido sem itens não pode ser pago")
        self._mudar_para("PAGO", {"tipo": "PedidoPago", "pedidoId": self._id, "total": self.total()})

    def enviar(self, codigo_rastreio):
        self._exigir("ENVIADO")
        self._codigo_rastreio = codigo_rastreio
        self._mudar_para(
            "ENVIADO", {"tipo": "PedidoEnviado", "pedidoId": self._id, "codigoRastreio": codigo_rastreio}
        )

    def entregar(self):
        self._exigir("ENTREGUE")
        self._mudar_para("ENTREGUE", {"tipo": "PedidoEntregue", "pedidoId": self._id})

    def cancelar(self, motivo):
        self._exigir("CANCELADO")
        reembolsar = self._status == "PAGO"
        self._mudar_para(
            "CANCELADO",
            {"tipo": "PedidoCancelado", "pedidoId": self._id, "motivo": motivo, "reembolsar": reembolsar},
        )

    def puxar_eventos(self):
        eventos, self._eventos = self._eventos, []
        return eventos
`,
    javascript: `class TransicaoInvalidaError extends Error {}
class PedidoBloqueadoError extends Error {}
class PedidoVazioError extends Error {}
class ItemInvalidoError extends Error {}

const TRANSICOES = {
  RASCUNHO: ['PAGO', 'CANCELADO'],
  PAGO: ['ENVIADO', 'CANCELADO'],
  ENVIADO: ['ENTREGUE'],
  ENTREGUE: [],
  CANCELADO: [],
};

class Pedido {
  #id;
  #status = 'RASCUNHO';
  #itens = new Map();
  #historico = ['RASCUNHO'];
  #eventos = [];
  #codigoRastreio = null;

  constructor(id) {
    this.#id = id;
  }

  id() {
    return this.#id;
  }

  status() {
    return this.#status;
  }

  total() {
    let soma = 0;
    for (const item of this.#itens.values()) soma += item.preco * item.quantidade;
    return soma;
  }

  historico() {
    return [...this.#historico];
  }

  codigoRastreio() {
    return this.#codigoRastreio;
  }

  podeTransicionarPara(destino) {
    return TRANSICOES[this.#status].includes(destino);
  }

  adicionarItem(sku, precoCentavos, quantidade) {
    if (this.#status !== 'RASCUNHO') throw new PedidoBloqueadoError('pedido ' + this.#status + ' não aceita itens');
    if (!Number.isInteger(quantidade) || quantidade < 1 || !Number.isInteger(precoCentavos) || precoCentavos < 0) {
      throw new ItemInvalidoError('preço e quantidade devem ser inteiros válidos');
    }
    const atual = this.#itens.get(sku);
    if (!atual) {
      this.#itens.set(sku, { preco: precoCentavos, quantidade });
    } else if (atual.preco !== precoCentavos) {
      throw new ItemInvalidoError('preço divergente para ' + sku);
    } else {
      atual.quantidade += quantidade;
    }
  }

  #exigir(destino) {
    if (!this.podeTransicionarPara(destino)) {
      throw new TransicaoInvalidaError(this.#status + ' -> ' + destino + ' não é permitido');
    }
  }

  #mudarPara(destino, evento) {
    this.#status = destino;
    this.#historico.push(destino);
    this.#eventos.push(evento);
  }

  pagar() {
    this.#exigir('PAGO');
    if (this.#itens.size === 0) throw new PedidoVazioError('pedido sem itens não pode ser pago');
    this.#mudarPara('PAGO', { tipo: 'PedidoPago', pedidoId: this.#id, total: this.total() });
  }

  enviar(codigoRastreio) {
    this.#exigir('ENVIADO');
    this.#codigoRastreio = codigoRastreio;
    this.#mudarPara('ENVIADO', { tipo: 'PedidoEnviado', pedidoId: this.#id, codigoRastreio });
  }

  entregar() {
    this.#exigir('ENTREGUE');
    this.#mudarPara('ENTREGUE', { tipo: 'PedidoEntregue', pedidoId: this.#id });
  }

  cancelar(motivo) {
    this.#exigir('CANCELADO');
    const reembolsar = this.#status === 'PAGO';
    this.#mudarPara('CANCELADO', { tipo: 'PedidoCancelado', pedidoId: this.#id, motivo, reembolsar });
  }

  puxarEventos() {
    const eventos = this.#eventos;
    this.#eventos = [];
    return eventos;
  }
}
`,
    php: `<?php

class TransicaoInvalidaError extends DomainException {}
class PedidoBloqueadoError extends DomainException {}
class PedidoVazioError extends DomainException {}
class ItemInvalidoError extends InvalidArgumentException {}

final class Pedido
{
    private const TRANSICOES = [
        'RASCUNHO' => ['PAGO', 'CANCELADO'],
        'PAGO' => ['ENVIADO', 'CANCELADO'],
        'ENVIADO' => ['ENTREGUE'],
        'ENTREGUE' => [],
        'CANCELADO' => [],
    ];

    private string $status = 'RASCUNHO';
    /** @var array<string, array{preco: int, quantidade: int}> */
    private array $itens = [];
    private array $historico = ['RASCUNHO'];
    private array $eventos = [];
    private ?string $codigoRastreio = null;

    public function __construct(private readonly string $id) {}

    public function id(): string
    {
        return $this->id;
    }

    public function status(): string
    {
        return $this->status;
    }

    public function total(): int
    {
        $soma = 0;
        foreach ($this->itens as $item) {
            $soma += $item['preco'] * $item['quantidade'];
        }
        return $soma;
    }

    public function historico(): array
    {
        return $this->historico;
    }

    public function codigoRastreio(): ?string
    {
        return $this->codigoRastreio;
    }

    public function podeTransicionarPara(string $destino): bool
    {
        return in_array($destino, self::TRANSICOES[$this->status], true);
    }

    public function adicionarItem(string $sku, int|float $precoCentavos, int|float $quantidade): void
    {
        if ($this->status !== 'RASCUNHO') {
            throw new PedidoBloqueadoError("pedido {$this->status} não aceita itens");
        }
        if (!is_int($quantidade) || $quantidade < 1 || !is_int($precoCentavos) || $precoCentavos < 0) {
            throw new ItemInvalidoError('preço e quantidade devem ser inteiros válidos');
        }
        if (!array_key_exists($sku, $this->itens)) {
            $this->itens[$sku] = ['preco' => $precoCentavos, 'quantidade' => $quantidade];
        } elseif ($this->itens[$sku]['preco'] !== $precoCentavos) {
            throw new ItemInvalidoError("preço divergente para {$sku}");
        } else {
            $this->itens[$sku]['quantidade'] += $quantidade;
        }
    }

    private function exigir(string $destino): void
    {
        if (!$this->podeTransicionarPara($destino)) {
            throw new TransicaoInvalidaError("{$this->status} -> {$destino} não é permitido");
        }
    }

    private function mudarPara(string $destino, array $evento): void
    {
        $this->status = $destino;
        $this->historico[] = $destino;
        $this->eventos[] = $evento;
    }

    public function pagar(): void
    {
        $this->exigir('PAGO');
        if ($this->itens === []) {
            throw new PedidoVazioError('pedido sem itens não pode ser pago');
        }
        $this->mudarPara('PAGO', ['tipo' => 'PedidoPago', 'pedidoId' => $this->id, 'total' => $this->total()]);
    }

    public function enviar(string $codigoRastreio): void
    {
        $this->exigir('ENVIADO');
        $this->codigoRastreio = $codigoRastreio;
        $this->mudarPara('ENVIADO', ['tipo' => 'PedidoEnviado', 'pedidoId' => $this->id, 'codigoRastreio' => $codigoRastreio]);
    }

    public function entregar(): void
    {
        $this->exigir('ENTREGUE');
        $this->mudarPara('ENTREGUE', ['tipo' => 'PedidoEntregue', 'pedidoId' => $this->id]);
    }

    public function cancelar(string $motivo): void
    {
        $this->exigir('CANCELADO');
        $reembolsar = $this->status === 'PAGO';
        $this->mudarPara('CANCELADO', [
            'tipo' => 'PedidoCancelado',
            'pedidoId' => $this->id,
            'motivo' => $motivo,
            'reembolsar' => $reembolsar,
        ]);
    }

    public function puxarEventos(): array
    {
        $eventos = $this->eventos;
        $this->eventos = [];
        return $eventos;
    }
}
`,
  },
  solutionExplanation: `A tabela \`TRANSICOES\` é a máquina de estados inteira em cinco linhas: cada status lista para onde pode ir. Todo método de negócio chama \`exigir(destino)\` **antes** de mexer em qualquer coisa, então uma transição inválida lança \`TransicaoInvalidaError\` sem deixar o pedido pela metade (nem status, nem histórico, nem evento são alterados).

O status não tem setter: só muda por verbos do negócio (\`pagar\`, \`enviar\`, \`cancelar\`), e cada verbo carrega suas próprias regras (pagar exige itens; cancelar sabe se precisa reembolsar). Isso é o que torna o \`Pedido\` uma **entidade**: ele tem identidade estável (\`id\`) e protege o próprio ciclo de vida.

Os **eventos de domínio** registram o que aconteceu, no passado (\`PedidoPago\`), com os dados que outros contextos precisam (o financeiro precisa saber se deve reembolsar). \`puxarEventos\` devolve e esvazia a lista para que a camada de aplicação publique cada evento uma única vez depois de salvar o pedido.`,
  tests: [
    {
      name: 'Fluxo feliz até a entrega',
      hidden: false,
      steps: [
        ...pedidoComItem,
        { call: 'p.pagar' },
        { call: 'p.enviar', args: ['BR123'] },
        { call: 'p.entregar' },
        { call: 'p.status', expect: 'ENTREGUE' },
        { call: 'p.historico', expect: ['RASCUNHO', 'PAGO', 'ENVIADO', 'ENTREGUE'] },
      ],
    },
    {
      name: 'Total soma os itens e agrupa sku repetido',
      hidden: false,
      steps: [
        { new: 'Pedido', args: ['p-2'], as: 'p' },
        { call: 'p.adicionarItem', args: ['A', 1000, 2] },
        { call: 'p.adicionarItem', args: ['B', 550, 1] },
        { call: 'p.total', expect: 2550 },
        { call: 'p.adicionarItem', args: ['A', 1000, 1] },
        { call: 'p.total', expect: 3550 },
      ],
    },
    {
      name: 'Pedido vazio não pode ser pago',
      hidden: false,
      steps: [
        { new: 'Pedido', args: ['p-3'], as: 'p' },
        { call: 'p.pagar', throws: 'PedidoVazioError' },
        { call: 'p.status', expect: 'RASCUNHO' },
        { call: 'p.puxarEventos', expect: [] },
      ],
    },
    {
      name: 'Não envia pedido em rascunho',
      steps: [
        ...pedidoComItem,
        { call: 'p.enviar', args: ['BR1'], throws: 'TransicaoInvalidaError' },
        { call: 'p.status', expect: 'RASCUNHO' },
        { call: 'p.codigoRastreio', expect: null },
      ],
    },
    {
      name: 'Não pula etapas nem paga duas vezes',
      steps: [
        ...pedidoComItem,
        { call: 'p.entregar', throws: 'TransicaoInvalidaError' },
        { call: 'p.pagar' },
        { call: 'p.pagar', throws: 'TransicaoInvalidaError' },
        { call: 'p.entregar', throws: 'TransicaoInvalidaError' },
        { call: 'p.status', expect: 'PAGO' },
        { call: 'p.historico', expect: ['RASCUNHO', 'PAGO'] },
      ],
    },
    {
      name: 'Cancelar rascunho não gera reembolso',
      steps: [
        ...pedidoComItem,
        { call: 'p.cancelar', args: ['desistiu'] },
        { call: 'p.status', expect: 'CANCELADO' },
        { call: 'p.puxarEventos', expect: [{ tipo: 'PedidoCancelado', pedidoId: 'p-1', motivo: 'desistiu', reembolsar: false }] },
      ],
    },
    {
      name: 'Cancelar pedido pago pede reembolso',
      steps: [
        ...pedidoComItem,
        { call: 'p.pagar' },
        { call: 'p.cancelar', args: ['sem estoque'] },
        { call: 'p.historico', expect: ['RASCUNHO', 'PAGO', 'CANCELADO'] },
        {
          call: 'p.puxarEventos',
          expect: [
            { tipo: 'PedidoPago', pedidoId: 'p-1', total: 25000 },
            { tipo: 'PedidoCancelado', pedidoId: 'p-1', motivo: 'sem estoque', reembolsar: true },
          ],
        },
      ],
    },
    {
      name: 'Pedido enviado ou cancelado não pode ser cancelado',
      steps: [
        ...pedidoComItem,
        { call: 'p.pagar' },
        { call: 'p.enviar', args: ['BR9'] },
        { call: 'p.cancelar', args: ['tarde demais'], throws: 'TransicaoInvalidaError' },
        { call: 'p.status', expect: 'ENVIADO' },
        { new: 'Pedido', args: ['p-9'], as: 'q' },
        { call: 'q.cancelar', args: ['teste'] },
        { call: 'q.cancelar', args: ['de novo'], throws: 'TransicaoInvalidaError' },
        { call: 'q.pagar', throws: 'TransicaoInvalidaError' },
      ],
    },
    {
      name: 'Pedido pago não aceita novos itens',
      steps: [
        ...pedidoComItem,
        { call: 'p.pagar' },
        { call: 'p.adicionarItem', args: ['MOUSE', 9000, 1], throws: 'PedidoBloqueadoError' },
        { call: 'p.total', expect: 25000 },
      ],
    },
    {
      name: 'Eventos saem em ordem e são esvaziados',
      steps: [
        ...pedidoComItem,
        { call: 'p.pagar' },
        { call: 'p.enviar', args: ['BR777'] },
        {
          call: 'p.puxarEventos',
          expect: [
            { tipo: 'PedidoPago', pedidoId: 'p-1', total: 25000 },
            { tipo: 'PedidoEnviado', pedidoId: 'p-1', codigoRastreio: 'BR777' },
          ],
        },
        { call: 'p.puxarEventos', expect: [] },
        { call: 'p.entregar' },
        { call: 'p.puxarEventos', expect: [{ tipo: 'PedidoEntregue', pedidoId: 'p-1' }] },
      ],
    },
    {
      name: 'Transição inválida não gera evento',
      steps: [
        ...pedidoComItem,
        { call: 'p.entregar', throws: 'TransicaoInvalidaError' },
        { call: 'p.enviar', args: ['X'], throws: 'TransicaoInvalidaError' },
        { call: 'p.puxarEventos', expect: [] },
        { call: 'p.historico', expect: ['RASCUNHO'] },
      ],
    },
    {
      name: 'podeTransicionarPara segue o diagrama',
      steps: [
        ...pedidoComItem,
        { call: 'p.podeTransicionarPara', args: ['PAGO'], expect: true },
        { call: 'p.podeTransicionarPara', args: ['CANCELADO'], expect: true },
        { call: 'p.podeTransicionarPara', args: ['ENVIADO'], expect: false },
        { call: 'p.podeTransicionarPara', args: ['ENTREGUE'], expect: false },
        { call: 'p.podeTransicionarPara', args: ['ARQUIVADO'], expect: false },
        { call: 'p.pagar' },
        { call: 'p.enviar', args: ['BR1'] },
        { call: 'p.podeTransicionarPara', args: ['CANCELADO'], expect: false },
        { call: 'p.entregar' },
        { call: 'p.podeTransicionarPara', args: ['RASCUNHO'], expect: false },
        { call: 'p.podeTransicionarPara', args: ['CANCELADO'], expect: false },
      ],
    },
    {
      name: 'Itens inválidos são rejeitados',
      steps: [
        { new: 'Pedido', args: ['p-4'], as: 'p' },
        { call: 'p.adicionarItem', args: ['A', 1000, 0], throws: 'ItemInvalidoError' },
        { call: 'p.adicionarItem', args: ['A', 1000, -1], throws: 'ItemInvalidoError' },
        { call: 'p.adicionarItem', args: ['A', -1, 1], throws: 'ItemInvalidoError' },
        { call: 'p.adicionarItem', args: ['A', 1000, 1.5], throws: 'ItemInvalidoError' },
        { call: 'p.total', expect: 0 },
      ],
    },
    {
      name: 'Mesmo sku com preço diferente',
      steps: [
        { new: 'Pedido', args: ['p-5'], as: 'p' },
        { call: 'p.adicionarItem', args: ['A', 1000, 1] },
        { call: 'p.adicionarItem', args: ['A', 990, 1], throws: 'ItemInvalidoError' },
        { call: 'p.total', expect: 1000 },
      ],
    },
    {
      name: 'Código de rastreio e identidade',
      steps: [
        ...pedidoComItem,
        { call: 'p.id', expect: 'p-1' },
        { call: 'p.codigoRastreio', expect: null },
        { call: 'p.pagar' },
        { call: 'p.enviar', args: ['BR123456789'] },
        { call: 'p.codigoRastreio', expect: 'BR123456789' },
        { call: 'p.id', expect: 'p-1' },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 2.3.3 — Aggregate Root: CarrinhoDeCompras                           */
/* ------------------------------------------------------------------ */

const carrinho: Step = { new: 'CarrinhoDeCompras', as: 'c' };

const ex233 = defineExercise({
  id: 'ex-2-3-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Aggregate Root CarrinhoDeCompras',
  difficulty: 'Avançado',
  description: `O carrinho da loja é uma lista que o front-end manipula diretamente. Resultado: clientes com 40 unidades do item em promoção, cupom de 90% aplicado via console e total que não bate com os itens.

Implemente \`CarrinhoDeCompras\` como **raiz de agregação**: o único ponto de entrada para mudar o carrinho, responsável por manter todas as invariantes verdadeiras **depois de cada operação**.

**Invariantes**
- No máximo **10 skus distintos** e no máximo **5 unidades por sku** → \`LimiteDoCarrinhoError\`.
- Um sku tem um único preço: adicionar o mesmo sku com outro preço → \`ConflitoDePrecoError\`.
- Quantidades são inteiros ≥ 1 (\`QuantidadeInvalidaError\`); preços são inteiros ≥ 0 (\`PrecoInvalidoError\`).
- Cupom é um percentual **inteiro de 1 a 50** e só pode ser aplicado em carrinho com itens → \`CupomInvalidoError\`.
- Quando o carrinho fica vazio, o cupom é removido.
- Uma operação que falha **não altera nada**.

**Operações**
- \`adicionarItem(sku, precoCentavos, quantidade)\` — soma quantidade se o sku já existe.
- \`removerItem(sku)\` — sku inexistente → \`ItemNaoEncontradoError\`.
- \`alterarQuantidade(sku, quantidade)\` — \`0\` remove o item; negativa ou não inteira → \`QuantidadeInvalidaError\`; acima de 5 → \`LimiteDoCarrinhoError\`; sku inexistente → \`ItemNaoEncontradoError\`.
- \`aplicarCupom(percentual)\` — substitui o cupom anterior.

**Consultas**
- \`itens()\` → \`[{ sku, precoCentavos, quantidade }]\` na ordem em que foram adicionados.
- \`subtotal()\`, \`desconto()\` = \`floor(subtotal × percentual / 100)\`, \`total()\` = subtotal − desconto.
- \`quantidadeTotal()\` (soma das unidades) e \`cupom()\` (percentual ou \`null\`).`,
  examples: [
    {
      input: "c.adicionarItem('CANECA', 3990, 2); c.adicionarItem('CAMISETA', 7990, 1); c.aplicarCupom(10)",
      output: 'subtotal 15970 · desconto 1597 · total 14373',
    },
    {
      input: "c.adicionarItem('CANECA', 3990, 4) com 2 canecas no carrinho",
      output: 'LimiteDoCarrinhoError',
      explanation: 'Seriam 6 unidades do mesmo sku; o carrinho continua com 2.',
    },
  ],
  constraints: ['Valores em centavos inteiros.', 'Nenhuma estrutura interna pode ser alterada por fora (devolva cópias).'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class LimiteDoCarrinhoError(Exception):
    pass


class ConflitoDePrecoError(ValueError):
    pass


class QuantidadeInvalidaError(ValueError):
    pass


class PrecoInvalidoError(ValueError):
    pass


class ItemNaoEncontradoError(LookupError):
    pass


class CupomInvalidoError(ValueError):
    pass


class CarrinhoDeCompras:
    MAX_ITENS_DISTINTOS = 10
    MAX_POR_ITEM = 5

    def __init__(self):
        raise NotImplementedError

    def adicionar_item(self, sku, preco_centavos, quantidade):
        raise NotImplementedError

    def remover_item(self, sku):
        raise NotImplementedError

    def alterar_quantidade(self, sku, quantidade):
        raise NotImplementedError

    def aplicar_cupom(self, percentual):
        raise NotImplementedError

    def itens(self):
        raise NotImplementedError

    def subtotal(self):
        raise NotImplementedError

    def desconto(self):
        raise NotImplementedError

    def total(self):
        raise NotImplementedError

    def quantidade_total(self):
        raise NotImplementedError

    def cupom(self):
        raise NotImplementedError
`,
    javascript: `class LimiteDoCarrinhoError extends Error {}
class ConflitoDePrecoError extends Error {}
class QuantidadeInvalidaError extends Error {}
class PrecoInvalidoError extends Error {}
class ItemNaoEncontradoError extends Error {}
class CupomInvalidoError extends Error {}

class CarrinhoDeCompras {
  static MAX_ITENS_DISTINTOS = 10;
  static MAX_POR_ITEM = 5;

  adicionarItem(sku, precoCentavos, quantidade) {}

  removerItem(sku) {}

  alterarQuantidade(sku, quantidade) {}

  aplicarCupom(percentual) {}

  itens() {}

  subtotal() {}

  desconto() {}

  total() {}

  quantidadeTotal() {}

  cupom() {}
}
`,
    php: `<?php

class LimiteDoCarrinhoError extends DomainException {}
class ConflitoDePrecoError extends DomainException {}
class QuantidadeInvalidaError extends InvalidArgumentException {}
class PrecoInvalidoError extends InvalidArgumentException {}
class ItemNaoEncontradoError extends OutOfBoundsException {}
class CupomInvalidoError extends DomainException {}

final class CarrinhoDeCompras
{
    public const MAX_ITENS_DISTINTOS = 10;
    public const MAX_POR_ITEM = 5;

    public function adicionarItem(string $sku, int|float $precoCentavos, int|float $quantidade): void
    {
        throw new Exception('Não implementado');
    }

    public function removerItem(string $sku): void
    {
        throw new Exception('Não implementado');
    }

    public function alterarQuantidade(string $sku, int|float $quantidade): void
    {
        throw new Exception('Não implementado');
    }

    public function aplicarCupom(int|float $percentual): void
    {
        throw new Exception('Não implementado');
    }

    public function itens(): array
    {
        throw new Exception('Não implementado');
    }

    public function subtotal(): int
    {
        throw new Exception('Não implementado');
    }

    public function desconto(): int
    {
        throw new Exception('Não implementado');
    }

    public function total(): int
    {
        throw new Exception('Não implementado');
    }

    public function quantidadeTotal(): int
    {
        throw new Exception('Não implementado');
    }

    public function cupom(): ?int
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class LimiteDoCarrinhoError(Exception):
    pass


class ConflitoDePrecoError(ValueError):
    pass


class QuantidadeInvalidaError(ValueError):
    pass


class PrecoInvalidoError(ValueError):
    pass


class ItemNaoEncontradoError(LookupError):
    pass


class CupomInvalidoError(ValueError):
    pass


def _inteiro(valor):
    return isinstance(valor, int) and not isinstance(valor, bool)


class CarrinhoDeCompras:
    MAX_ITENS_DISTINTOS = 10
    MAX_POR_ITEM = 5

    def __init__(self):
        self._itens = {}
        self._cupom = None

    def _exigir_item(self, sku):
        if sku not in self._itens:
            raise ItemNaoEncontradoError(f"item {sku} não está no carrinho")
        return self._itens[sku]

    def _ao_mudar(self):
        if not self._itens:
            self._cupom = None

    def adicionar_item(self, sku, preco_centavos, quantidade):
        if not _inteiro(quantidade) or quantidade < 1:
            raise QuantidadeInvalidaError("quantidade deve ser inteira e maior que zero")
        if not _inteiro(preco_centavos) or preco_centavos < 0:
            raise PrecoInvalidoError("preço deve ser inteiro e não negativo")
        atual = self._itens.get(sku)
        if atual is None:
            if len(self._itens) >= self.MAX_ITENS_DISTINTOS:
                raise LimiteDoCarrinhoError(f"máximo de {self.MAX_ITENS_DISTINTOS} itens distintos")
            if quantidade > self.MAX_POR_ITEM:
                raise LimiteDoCarrinhoError(f"máximo de {self.MAX_POR_ITEM} unidades por item")
            self._itens[sku] = {"sku": sku, "precoCentavos": preco_centavos, "quantidade": quantidade}
            return
        if atual["precoCentavos"] != preco_centavos:
            raise ConflitoDePrecoError(f"{sku} já está no carrinho com outro preço")
        if atual["quantidade"] + quantidade > self.MAX_POR_ITEM:
            raise LimiteDoCarrinhoError(f"máximo de {self.MAX_POR_ITEM} unidades por item")
        atual["quantidade"] += quantidade

    def remover_item(self, sku):
        self._exigir_item(sku)
        del self._itens[sku]
        self._ao_mudar()

    def alterar_quantidade(self, sku, quantidade):
        item = self._exigir_item(sku)
        if not _inteiro(quantidade) or quantidade < 0:
            raise QuantidadeInvalidaError("quantidade deve ser inteira e não negativa")
        if quantidade > self.MAX_POR_ITEM:
            raise LimiteDoCarrinhoError(f"máximo de {self.MAX_POR_ITEM} unidades por item")
        if quantidade == 0:
            self.remover_item(sku)
        else:
            item["quantidade"] = quantidade

    def aplicar_cupom(self, percentual):
        if not self._itens:
            raise CupomInvalidoError("carrinho vazio não aceita cupom")
        if not _inteiro(percentual) or not 1 <= percentual <= 50:
            raise CupomInvalidoError("cupom deve ser um percentual inteiro entre 1 e 50")
        self._cupom = percentual

    def itens(self):
        return [dict(item) for item in self._itens.values()]

    def subtotal(self):
        return sum(item["precoCentavos"] * item["quantidade"] for item in self._itens.values())

    def desconto(self):
        return self.subtotal() * self._cupom // 100 if self._cupom else 0

    def total(self):
        return self.subtotal() - self.desconto()

    def quantidade_total(self):
        return sum(item["quantidade"] for item in self._itens.values())

    def cupom(self):
        return self._cupom
`,
    javascript: `class LimiteDoCarrinhoError extends Error {}
class ConflitoDePrecoError extends Error {}
class QuantidadeInvalidaError extends Error {}
class PrecoInvalidoError extends Error {}
class ItemNaoEncontradoError extends Error {}
class CupomInvalidoError extends Error {}

class CarrinhoDeCompras {
  static MAX_ITENS_DISTINTOS = 10;
  static MAX_POR_ITEM = 5;

  #itens = new Map();
  #cupom = null;

  #exigirItem(sku) {
    const item = this.#itens.get(sku);
    if (!item) throw new ItemNaoEncontradoError('item ' + sku + ' não está no carrinho');
    return item;
  }

  #aoMudar() {
    if (this.#itens.size === 0) this.#cupom = null;
  }

  adicionarItem(sku, precoCentavos, quantidade) {
    const { MAX_ITENS_DISTINTOS, MAX_POR_ITEM } = CarrinhoDeCompras;
    if (!Number.isInteger(quantidade) || quantidade < 1) {
      throw new QuantidadeInvalidaError('quantidade deve ser inteira e maior que zero');
    }
    if (!Number.isInteger(precoCentavos) || precoCentavos < 0) {
      throw new PrecoInvalidoError('preço deve ser inteiro e não negativo');
    }
    const atual = this.#itens.get(sku);
    if (!atual) {
      if (this.#itens.size >= MAX_ITENS_DISTINTOS) throw new LimiteDoCarrinhoError('máximo de ' + MAX_ITENS_DISTINTOS + ' itens distintos');
      if (quantidade > MAX_POR_ITEM) throw new LimiteDoCarrinhoError('máximo de ' + MAX_POR_ITEM + ' unidades por item');
      this.#itens.set(sku, { sku, precoCentavos, quantidade });
      return;
    }
    if (atual.precoCentavos !== precoCentavos) throw new ConflitoDePrecoError(sku + ' já está no carrinho com outro preço');
    if (atual.quantidade + quantidade > MAX_POR_ITEM) throw new LimiteDoCarrinhoError('máximo de ' + MAX_POR_ITEM + ' unidades por item');
    atual.quantidade += quantidade;
  }

  removerItem(sku) {
    this.#exigirItem(sku);
    this.#itens.delete(sku);
    this.#aoMudar();
  }

  alterarQuantidade(sku, quantidade) {
    const item = this.#exigirItem(sku);
    if (!Number.isInteger(quantidade) || quantidade < 0) {
      throw new QuantidadeInvalidaError('quantidade deve ser inteira e não negativa');
    }
    if (quantidade > CarrinhoDeCompras.MAX_POR_ITEM) {
      throw new LimiteDoCarrinhoError('máximo de ' + CarrinhoDeCompras.MAX_POR_ITEM + ' unidades por item');
    }
    if (quantidade === 0) this.removerItem(sku);
    else item.quantidade = quantidade;
  }

  aplicarCupom(percentual) {
    if (this.#itens.size === 0) throw new CupomInvalidoError('carrinho vazio não aceita cupom');
    if (!Number.isInteger(percentual) || percentual < 1 || percentual > 50) {
      throw new CupomInvalidoError('cupom deve ser um percentual inteiro entre 1 e 50');
    }
    this.#cupom = percentual;
  }

  itens() {
    return [...this.#itens.values()].map((item) => ({ ...item }));
  }

  subtotal() {
    let soma = 0;
    for (const item of this.#itens.values()) soma += item.precoCentavos * item.quantidade;
    return soma;
  }

  desconto() {
    return this.#cupom ? Math.floor((this.subtotal() * this.#cupom) / 100) : 0;
  }

  total() {
    return this.subtotal() - this.desconto();
  }

  quantidadeTotal() {
    let soma = 0;
    for (const item of this.#itens.values()) soma += item.quantidade;
    return soma;
  }

  cupom() {
    return this.#cupom;
  }
}
`,
    php: `<?php

class LimiteDoCarrinhoError extends DomainException {}
class ConflitoDePrecoError extends DomainException {}
class QuantidadeInvalidaError extends InvalidArgumentException {}
class PrecoInvalidoError extends InvalidArgumentException {}
class ItemNaoEncontradoError extends OutOfBoundsException {}
class CupomInvalidoError extends DomainException {}

final class CarrinhoDeCompras
{
    public const MAX_ITENS_DISTINTOS = 10;
    public const MAX_POR_ITEM = 5;

    /** @var array<string, array{sku: string, precoCentavos: int, quantidade: int}> */
    private array $itens = [];
    private ?int $cupom = null;

    private function exigirItem(string $sku): void
    {
        if (!array_key_exists($sku, $this->itens)) {
            throw new ItemNaoEncontradoError("item {$sku} não está no carrinho");
        }
    }

    private function aoMudar(): void
    {
        if ($this->itens === []) {
            $this->cupom = null;
        }
    }

    public function adicionarItem(string $sku, int|float $precoCentavos, int|float $quantidade): void
    {
        if (!is_int($quantidade) || $quantidade < 1) {
            throw new QuantidadeInvalidaError('quantidade deve ser inteira e maior que zero');
        }
        if (!is_int($precoCentavos) || $precoCentavos < 0) {
            throw new PrecoInvalidoError('preço deve ser inteiro e não negativo');
        }
        if (!array_key_exists($sku, $this->itens)) {
            if (count($this->itens) >= self::MAX_ITENS_DISTINTOS) {
                throw new LimiteDoCarrinhoError('máximo de ' . self::MAX_ITENS_DISTINTOS . ' itens distintos');
            }
            if ($quantidade > self::MAX_POR_ITEM) {
                throw new LimiteDoCarrinhoError('máximo de ' . self::MAX_POR_ITEM . ' unidades por item');
            }
            $this->itens[$sku] = ['sku' => $sku, 'precoCentavos' => $precoCentavos, 'quantidade' => $quantidade];
            return;
        }
        if ($this->itens[$sku]['precoCentavos'] !== $precoCentavos) {
            throw new ConflitoDePrecoError("{$sku} já está no carrinho com outro preço");
        }
        if ($this->itens[$sku]['quantidade'] + $quantidade > self::MAX_POR_ITEM) {
            throw new LimiteDoCarrinhoError('máximo de ' . self::MAX_POR_ITEM . ' unidades por item');
        }
        $this->itens[$sku]['quantidade'] += $quantidade;
    }

    public function removerItem(string $sku): void
    {
        $this->exigirItem($sku);
        unset($this->itens[$sku]);
        $this->aoMudar();
    }

    public function alterarQuantidade(string $sku, int|float $quantidade): void
    {
        $this->exigirItem($sku);
        if (!is_int($quantidade) || $quantidade < 0) {
            throw new QuantidadeInvalidaError('quantidade deve ser inteira e não negativa');
        }
        if ($quantidade > self::MAX_POR_ITEM) {
            throw new LimiteDoCarrinhoError('máximo de ' . self::MAX_POR_ITEM . ' unidades por item');
        }
        if ($quantidade === 0) {
            $this->removerItem($sku);
        } else {
            $this->itens[$sku]['quantidade'] = $quantidade;
        }
    }

    public function aplicarCupom(int|float $percentual): void
    {
        if ($this->itens === []) {
            throw new CupomInvalidoError('carrinho vazio não aceita cupom');
        }
        if (!is_int($percentual) || $percentual < 1 || $percentual > 50) {
            throw new CupomInvalidoError('cupom deve ser um percentual inteiro entre 1 e 50');
        }
        $this->cupom = $percentual;
    }

    public function itens(): array
    {
        return array_values($this->itens);
    }

    public function subtotal(): int
    {
        $soma = 0;
        foreach ($this->itens as $item) {
            $soma += $item['precoCentavos'] * $item['quantidade'];
        }
        return $soma;
    }

    public function desconto(): int
    {
        return $this->cupom === null ? 0 : intdiv($this->subtotal() * $this->cupom, 100);
    }

    public function total(): int
    {
        return $this->subtotal() - $this->desconto();
    }

    public function quantidadeTotal(): int
    {
        return array_sum(array_column($this->itens, 'quantidade'));
    }

    public function cupom(): ?int
    {
        return $this->cupom;
    }
}
`,
  },
  solutionExplanation: `O carrinho guarda os itens em uma estrutura **privada** e só expõe cópias (\`itens()\`), então ninguém consegue escrever 40 unidades por fora: toda mudança passa por um método da raiz, que verifica as invariantes.

Cada operação **valida tudo antes de alterar qualquer coisa** (quantidade, preço, conflito, limites). Se algo falha, a exceção sai e o estado continua exatamente como estava — é a garantia de consistência que um agregado oferece. Regras que dependem do conjunto (limite de skus distintos, cupom só com itens, cupom removido quando o carrinho esvazia) só podem morar na raiz, porque nenhum item isolado enxerga o carrinho inteiro.

Valores derivados (\`subtotal\`, \`desconto\`, \`total\`) são **calculados**, nunca armazenados: assim o total jamais fica dessincronizado dos itens. O desconto usa divisão inteira para arredondar a favor da loja de forma previsível.`,
  tests: [
    {
      name: 'Adiciona itens e calcula subtotal',
      hidden: false,
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['CANECA', 3990, 2] },
        { call: 'c.adicionarItem', args: ['CAMISETA', 7990, 1] },
        { call: 'c.subtotal', expect: 15970 },
        { call: 'c.total', expect: 15970 },
        { call: 'c.quantidadeTotal', expect: 3 },
      ],
    },
    {
      name: 'Cupom de desconto',
      hidden: false,
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['CANECA', 3990, 2] },
        { call: 'c.adicionarItem', args: ['CAMISETA', 7990, 1] },
        { call: 'c.aplicarCupom', args: [10] },
        { call: 'c.cupom', expect: 10 },
        { call: 'c.desconto', expect: 1597 },
        { call: 'c.total', expect: 14373 },
      ],
    },
    {
      name: 'Itens na ordem de inclusão',
      hidden: false,
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['B', 500, 1] },
        { call: 'c.adicionarItem', args: ['A', 1000, 2] },
        { call: 'c.adicionarItem', args: ['B', 500, 2] },
        {
          call: 'c.itens',
          expect: [
            { sku: 'B', precoCentavos: 500, quantidade: 3 },
            { sku: 'A', precoCentavos: 1000, quantidade: 2 },
          ],
        },
      ],
    },
    {
      name: 'Limite de 5 unidades por sku',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['CANECA', 3990, 2] },
        { call: 'c.adicionarItem', args: ['CANECA', 3990, 4], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.adicionarItem', args: ['CANECA', 3990, 3] },
        { call: 'c.quantidadeTotal', expect: 5 },
        { call: 'c.adicionarItem', args: ['CANECA', 3990, 1], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.adicionarItem', args: ['NOVO', 100, 6], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.quantidadeTotal', expect: 5 },
      ],
    },
    {
      name: 'Limite de 10 skus distintos',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['sku-{i}', 100, 1], repeat: 10 },
        { call: 'c.adicionarItem', args: ['sku-extra', 100, 1], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.adicionarItem', args: ['sku-3', 100, 4] },
        { call: 'c.quantidadeTotal', expect: 14 },
        { call: 'c.subtotal', expect: 1400 },
      ],
    },
    {
      name: 'Conflito de preço no mesmo sku',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['FONE', 19990, 1] },
        { call: 'c.adicionarItem', args: ['FONE', 9990, 1], throws: 'ConflitoDePrecoError' },
        { call: 'c.itens', expect: [{ sku: 'FONE', precoCentavos: 19990, quantidade: 1 }] },
      ],
    },
    {
      name: 'Quantidade e preço inválidos',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 100, 0], throws: 'QuantidadeInvalidaError' },
        { call: 'c.adicionarItem', args: ['A', 100, -2], throws: 'QuantidadeInvalidaError' },
        { call: 'c.adicionarItem', args: ['A', 100, 1.5], throws: 'QuantidadeInvalidaError' },
        { call: 'c.adicionarItem', args: ['A', -1, 1], throws: 'PrecoInvalidoError' },
        { call: 'c.adicionarItem', args: ['A', 9.99, 1], throws: 'PrecoInvalidoError' },
        { call: 'c.itens', expect: [] },
      ],
    },
    {
      name: 'Alterar quantidade',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 1000, 1] },
        { call: 'c.adicionarItem', args: ['B', 200, 1] },
        { call: 'c.alterarQuantidade', args: ['A', 3] },
        { call: 'c.alterarQuantidade', args: ['A', 6], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.alterarQuantidade', args: ['A', -1], throws: 'QuantidadeInvalidaError' },
        { call: 'c.alterarQuantidade', args: ['Z', 1], throws: 'ItemNaoEncontradoError' },
        { call: 'c.subtotal', expect: 3200 },
        { call: 'c.alterarQuantidade', args: ['B', 0] },
        { call: 'c.itens', expect: [{ sku: 'A', precoCentavos: 1000, quantidade: 3 }] },
      ],
    },
    {
      name: 'Remover item',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 1000, 1] },
        { call: 'c.adicionarItem', args: ['B', 200, 2] },
        { call: 'c.removerItem', args: ['A'] },
        { call: 'c.removerItem', args: ['A'], throws: 'ItemNaoEncontradoError' },
        { call: 'c.subtotal', expect: 400 },
        { call: 'c.quantidadeTotal', expect: 2 },
      ],
    },
    {
      name: 'Cupom inválido',
      steps: [
        carrinho,
        { call: 'c.aplicarCupom', args: [10], throws: 'CupomInvalidoError' },
        { call: 'c.adicionarItem', args: ['A', 1000, 1] },
        { call: 'c.aplicarCupom', args: [0], throws: 'CupomInvalidoError' },
        { call: 'c.aplicarCupom', args: [51], throws: 'CupomInvalidoError' },
        { call: 'c.aplicarCupom', args: [90], throws: 'CupomInvalidoError' },
        { call: 'c.aplicarCupom', args: [12.5], throws: 'CupomInvalidoError' },
        { call: 'c.cupom', expect: null },
        { call: 'c.aplicarCupom', args: [50] },
        { call: 'c.total', expect: 500 },
      ],
    },
    {
      name: 'Novo cupom substitui o anterior',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 10000, 1] },
        { call: 'c.aplicarCupom', args: [10] },
        { call: 'c.aplicarCupom', args: [20] },
        { call: 'c.cupom', expect: 20 },
        { call: 'c.total', expect: 8000 },
        { call: 'c.aplicarCupom', args: [60], throws: 'CupomInvalidoError' },
        { call: 'c.cupom', expect: 20 },
      ],
    },
    {
      name: 'Carrinho vazio perde o cupom',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 1000, 1] },
        { call: 'c.aplicarCupom', args: [15] },
        { call: 'c.removerItem', args: ['A'] },
        { call: 'c.cupom', expect: null },
        { call: 'c.total', expect: 0 },
        { call: 'c.adicionarItem', args: ['B', 2000, 1] },
        { call: 'c.total', expect: 2000 },
        { call: 'c.aplicarCupom', args: [15] },
        { call: 'c.alterarQuantidade', args: ['B', 0] },
        { call: 'c.cupom', expect: null },
      ],
    },
    {
      name: 'Desconto arredonda para baixo',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 999, 1] },
        { call: 'c.aplicarCupom', args: [15] },
        { call: 'c.desconto', expect: 149 },
        { call: 'c.total', expect: 850 },
      ],
    },
    {
      name: 'Operação que falha não altera o carrinho',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 1000, 4] },
        { call: 'c.adicionarItem', args: ['A', 1000, 2], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.adicionarItem', args: ['A', 1200, 1], throws: 'ConflitoDePrecoError' },
        { call: 'c.alterarQuantidade', args: ['A', 9], throws: 'LimiteDoCarrinhoError' },
        { call: 'c.itens', expect: [{ sku: 'A', precoCentavos: 1000, quantidade: 4 }] },
        { call: 'c.subtotal', expect: 4000 },
      ],
    },
    {
      name: 'Total acompanha mudanças com cupom ativo',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 2000, 1] },
        { call: 'c.aplicarCupom', args: [25] },
        { call: 'c.total', expect: 1500 },
        { call: 'c.alterarQuantidade', args: ['A', 4] },
        { call: 'c.desconto', expect: 2000 },
        { call: 'c.total', expect: 6000 },
        { call: 'c.adicionarItem', args: ['B', 333, 1] },
        { call: 'c.desconto', expect: 2083 },
        { call: 'c.total', expect: 6250 },
      ],
    },
    {
      name: 'Consultas refletem o estado mais recente',
      steps: [
        carrinho,
        { call: 'c.adicionarItem', args: ['A', 1000, 1] },
        { call: 'c.itens', as: 'copia' },
        { call: 'c.adicionarItem', args: ['A', 1000, 1] },
        { call: 'c.itens', expect: [{ sku: 'A', precoCentavos: 1000, quantidade: 2 }] },
        { call: 'c.quantidadeTotal', expect: 2 },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson23: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'DDD (Domain-Driven Design) Tático',
  summary: 'Modelar o código refletindo a linguagem real do negócio (Entities, Value Objects, Aggregates).',
  content: {
    introduction: `**Domain-Driven Design** (DDD), proposto por Eric Evans em 2003, parte de uma ideia simples: em sistemas de negócio, a parte difícil não é a tecnologia, é **entender o domínio** — as regras de cobrança, frete, estoque, crédito. O código deve ser um modelo fiel dessas regras, escrito com as mesmas palavras que o especialista do negócio usa.

O DDD tem uma parte **estratégica** (como dividir um sistema grande em contextos delimitados) e uma parte **tática**, que é o foco desta aula: os blocos de construção usados dentro de um contexto. Você vai aprender a diferença entre **Value Objects** (definidos pelo valor), **Entidades** (definidas pela identidade e pelo ciclo de vida) e **Agregados** (grupos de objetos que mudam juntos e protegem suas invariantes), além de **eventos de domínio** e **repositórios**.`,
    sections: [
      {
        heading: 'Linguagem ubíqua: o código fala a língua do negócio',
        explanation: `A **linguagem ubíqua** é o vocabulário comum entre desenvolvedores e especialistas do negócio, usado **em todo lugar**: nas conversas, nos tickets, nos testes e no código.

Se o time financeiro fala em "conciliação", "estorno" e "boleto compensado", o código deve ter \`Conciliacao\`, \`estornar()\` e \`BoletoCompensado\` — e não \`ProcessTransactionHelper\`, \`updateStatus(3)\` e \`flag_ok\`. Quando o especialista diz "um pedido pago pode ser cancelado, mas um pedido enviado não", você deve conseguir apontar o trecho do código que diz exatamente isso.

Na prática:
- **Prefira verbos do negócio a setters.** \`pedido.pagar()\` em vez de \`pedido.setStatus('PAGO')\`.
- **Dê nome aos conceitos escondidos.** Se três funções recebem \`(valor, moeda)\`, existe um conceito \`Money\` esperando para nascer.
- **Mantenha um glossário vivo** e mude o código quando o entendimento do negócio muda.

Nos exercícios desta aula, o código usa nomes em português (\`Pedido\`, \`CarrinhoDeCompras\`, \`aplicarCupom\`) justamente para espelhar a forma como um time de negócio brasileiro fala.`,
        realWorldExample: `Em uma seguradora, desenvolvedores chamavam de "registro" o que a área de sinistros chamava de "aviso de sinistro" — e havia três tipos diferentes de aviso. Os bugs só pararam quando o código ganhou as classes \`AvisoDeSinistro\`, \`AvisoPreliminar\` e \`AvisoRegulado\`, cada uma com suas regras.`,
      },
      {
        heading: 'Value Objects: definidos pelo valor',
        explanation: `Um **Value Object** representa um conceito descritivo sem identidade própria: dinheiro, e-mail, CPF, endereço, período de datas, coordenada. Três características:

- **Igualdade por valor**: duas notas de R$ 10 são intercambiáveis. \`Money(1000, 'BRL').equals(Money(1000, 'BRL'))\` é verdadeiro.
- **Imutabilidade**: operações devolvem um objeto novo. Somar não altera o original — assim ele pode ser compartilhado sem medo.
- **Autovalidação**: o construtor rejeita valores inválidos. Se um \`Email\` existe, ele é válido; o resto do sistema não precisa revalidar.

Dinheiro é o exemplo clássico. \`0.1 + 0.2\` em ponto flutuante dá \`0.30000000000000004\`; por isso dinheiro deve ser guardado em **centavos inteiros** (ou em tipo decimal) **junto com a moeda**, e somar BRL com USD deve ser um erro, não um número sem sentido.`,
        realWorldExample: `Um marketplace dividia o valor de cada venda entre vendedor, plataforma e frete com \`valor * 0.85\`, \`valor * 0.10\` e \`valor * 0.05\`. Centavos sumiam em arredondamentos e a conciliação mensal nunca fechava. A troca por \`Money.allocate([85, 10, 5])\` garantiu que a soma das partes é sempre igual ao total.`,
        codeExample: {
          python: `from dataclasses import dataclass


@dataclass(frozen=True)          # imutável: atribuições lançam erro
class Money:
    cents: int
    currency: str

    def __post_init__(self):
        if self.cents < 0:
            raise ValueError("dinheiro não pode ser negativo")

    def add(self, other: "Money") -> "Money":
        if other.currency != self.currency:
            raise ValueError("moedas diferentes")
        return Money(self.cents + other.cents, self.currency)


preco = Money(1990, "BRL")
frete = Money(1500, "BRL")
total = preco.add(frete)
print(total)                       # Money(cents=3490, currency='BRL')
print(total == Money(3490, "BRL"))  # True: igualdade por valor`,
          javascript: `class Money {
  #cents;
  #currency;

  constructor(cents, currency) {
    if (!Number.isInteger(cents) || cents < 0) throw new RangeError('valor inválido');
    this.#cents = cents;
    this.#currency = currency;
    Object.freeze(this); // imutável
  }

  add(other) {
    if (other.currency !== this.#currency) throw new Error('moedas diferentes');
    return new Money(this.#cents + other.cents, this.#currency);
  }

  equals(other) {
    return other.cents === this.#cents && other.currency === this.#currency;
  }

  get cents() { return this.#cents; }
  get currency() { return this.#currency; }
}

const total = new Money(1990, 'BRL').add(new Money(1500, 'BRL'));
console.log(total.cents, total.equals(new Money(3490, 'BRL'))); // 3490 true`,
          php: `<?php
final class Money
{
    public function __construct(
        public readonly int $cents,       // readonly: imutável
        public readonly string $currency,
    ) {
        if ($cents < 0) {
            throw new InvalidArgumentException('dinheiro não pode ser negativo');
        }
    }

    public function add(Money $other): self
    {
        if ($other->currency !== $this->currency) {
            throw new DomainException('moedas diferentes');
        }
        return new self($this->cents + $other->cents, $this->currency);
    }

    public function equals(Money $other): bool
    {
        return $this->cents === $other->cents && $this->currency === $other->currency;
    }
}

$total = (new Money(1990, 'BRL'))->add(new Money(1500, 'BRL'));
var_dump($total->equals(new Money(3490, 'BRL'))); // bool(true)`,
        },
      },
      {
        heading: 'Entidades: identidade e ciclo de vida',
        explanation: `Uma **Entidade** é definida pela **identidade**, não pelos atributos. Um cliente que muda de endereço e de nome continua sendo o mesmo cliente; dois pedidos com os mesmos itens são pedidos diferentes. Por isso entidades têm um **id estável** e são comparadas por ele.

Entidades também têm **ciclo de vida**: um pedido nasce como rascunho, é pago, enviado e entregue. As transições permitidas formam uma **máquina de estados**, e a entidade é quem a protege:

- O status **não tem setter público**. Ele só muda por métodos com nome de negócio (\`pagar\`, \`enviar\`).
- Cada método **verifica a transição antes de alterar qualquer campo**. Uma transição inválida lança erro e deixa o objeto intacto.
- As regras específicas de cada passo ficam no próprio método ("pagar exige ao menos um item").

Representar as transições como **dados** (uma tabela \`estado → destinos permitidos\`) deixa a regra explícita, fácil de testar e de mostrar para o especialista do negócio.`,
        realWorldExample: `Uma transportadora tinha 23 lugares no código que faziam \`entrega.status = ...\`. Depois de concentrar as transições em métodos da entidade \`Entrega\`, apareceram 4 fluxos ilegais que ocorriam em produção (como "devolvida" virar "em rota" sem nova coleta).`,
        codeExample: {
          python: `TRANSICOES = {
    "RASCUNHO": {"PAGO", "CANCELADO"},
    "PAGO": {"ENVIADO", "CANCELADO"},
    "ENVIADO": {"ENTREGUE"},
    "ENTREGUE": set(),
    "CANCELADO": set(),
}


class Pedido:
    def __init__(self, pedido_id):
        self.id = pedido_id            # identidade: nunca muda
        self._status = "RASCUNHO"

    @property
    def status(self):                  # leitura pública, escrita só por métodos
        return self._status

    def _mudar_para(self, destino):
        if destino not in TRANSICOES[self._status]:
            raise ValueError(f"{self._status} -> {destino} não é permitido")
        self._status = destino

    def pagar(self):
        self._mudar_para("PAGO")

    def enviar(self):
        self._mudar_para("ENVIADO")

    def __eq__(self, other):           # igualdade por identidade
        return isinstance(other, Pedido) and other.id == self.id`,
          javascript: `const TRANSICOES = {
  RASCUNHO: ['PAGO', 'CANCELADO'],
  PAGO: ['ENVIADO', 'CANCELADO'],
  ENVIADO: ['ENTREGUE'],
  ENTREGUE: [],
  CANCELADO: [],
};

class Pedido {
  #status = 'RASCUNHO';

  constructor(id) {
    this.id = id; // identidade: nunca muda
  }

  get status() {
    return this.#status; // leitura pública, escrita só por métodos
  }

  #mudarPara(destino) {
    if (!TRANSICOES[this.#status].includes(destino)) {
      throw new Error(this.#status + ' -> ' + destino + ' não é permitido');
    }
    this.#status = destino;
  }

  pagar() { this.#mudarPara('PAGO'); }
  enviar() { this.#mudarPara('ENVIADO'); }

  equals(other) {
    return other instanceof Pedido && other.id === this.id; // igualdade por identidade
  }
}`,
          php: `<?php
enum StatusPedido: string
{
    case Rascunho = 'RASCUNHO';
    case Pago = 'PAGO';
    case Enviado = 'ENVIADO';
    case Entregue = 'ENTREGUE';
    case Cancelado = 'CANCELADO';

    /** @return StatusPedido[] */
    public function destinos(): array
    {
        return match ($this) {
            self::Rascunho => [self::Pago, self::Cancelado],
            self::Pago => [self::Enviado, self::Cancelado],
            self::Enviado => [self::Entregue],
            self::Entregue, self::Cancelado => [],
        };
    }
}

final class Pedido
{
    private StatusPedido $status = StatusPedido::Rascunho;

    public function __construct(public readonly string $id) {}

    private function mudarPara(StatusPedido $destino): void
    {
        if (!in_array($destino, $this->status->destinos(), true)) {
            throw new DomainException("{$this->status->value} -> {$destino->value} não é permitido");
        }
        $this->status = $destino;
    }

    public function pagar(): void { $this->mudarPara(StatusPedido::Pago); }
    public function enviar(): void { $this->mudarPara(StatusPedido::Enviado); }
    public function status(): StatusPedido { return $this->status; }
}`,
        },
      },
      {
        heading: 'Agregados e a raiz de agregação',
        explanation: `Um **Agregado** é um grupo de entidades e value objects que precisa ficar **consistente como um todo**. Um deles é a **raiz** (aggregate root): o único objeto que o mundo externo pode referenciar e chamar.

Regras práticas:
- **Toda mudança passa pela raiz.** O código externo nunca altera um \`ItemDoCarrinho\` diretamente; ele chama \`carrinho.alterarQuantidade(...)\`.
- **A raiz garante as invariantes** que envolvem o conjunto: "no máximo 10 itens distintos", "o total é a soma dos itens", "cupom só em carrinho com itens".
- **Uma transação = um agregado.** Salve o agregado inteiro de uma vez; se uma regra envolve dois agregados, use eventos e consistência eventual.
- **Referencie outros agregados pelo id.** O carrinho guarda \`clienteId\`, não o objeto \`Cliente\` inteiro.
- **Mantenha agregados pequenos.** Um agregado gigante (o "Cliente com todos os pedidos da vida") vira gargalo de concorrência e de memória.`,
        realWorldExample: `Um e-commerce tinha o total do carrinho salvo em uma coluna separada, atualizada por um job. Em picos de acesso, clientes viam um total diferente da soma dos itens e o checkout cobrava o valor errado. Calcular o total dentro da raiz do agregado, a partir dos itens, eliminou a classe inteira de bugs.`,
        diagramSvg: aggregateDiagram,
        codeExample: {
          python: `class LimiteDoCarrinhoError(Exception):
    pass


class CarrinhoDeCompras:
    MAX_ITENS = 10

    def __init__(self, cliente_id):
        self.cliente_id = cliente_id      # outro agregado: só o id
        self._itens = {}                  # privado: ninguém mexe por fora

    def adicionar_item(self, sku, preco, quantidade):
        if sku not in self._itens and len(self._itens) >= self.MAX_ITENS:
            raise LimiteDoCarrinhoError("máximo de 10 itens distintos")
        atual = self._itens.get(sku, {"preco": preco, "quantidade": 0})
        self._itens[sku] = {"preco": preco, "quantidade": atual["quantidade"] + quantidade}

    def total(self):                      # derivado: calculado, nunca armazenado
        return sum(i["preco"] * i["quantidade"] for i in self._itens.values())

    def itens(self):
        return [dict(sku=s, **i) for s, i in self._itens.items()]   # cópias`,
          javascript: `class LimiteDoCarrinhoError extends Error {}

class CarrinhoDeCompras {
  static MAX_ITENS = 10;
  #itens = new Map(); // privado: ninguém mexe por fora

  constructor(clienteId) {
    this.clienteId = clienteId; // outro agregado: só o id
  }

  adicionarItem(sku, preco, quantidade) {
    if (!this.#itens.has(sku) && this.#itens.size >= CarrinhoDeCompras.MAX_ITENS) {
      throw new LimiteDoCarrinhoError('máximo de 10 itens distintos');
    }
    const atual = this.#itens.get(sku) ?? { preco, quantidade: 0 };
    this.#itens.set(sku, { preco, quantidade: atual.quantidade + quantidade });
  }

  total() {
    // derivado: calculado, nunca armazenado
    let soma = 0;
    for (const { preco, quantidade } of this.#itens.values()) soma += preco * quantidade;
    return soma;
  }

  itens() {
    return [...this.#itens].map(([sku, item]) => ({ sku, ...item })); // cópias
  }
}`,
          php: `<?php
final class LimiteDoCarrinhoError extends DomainException {}

final class CarrinhoDeCompras
{
    private const MAX_ITENS = 10;
    /** @var array<string, array{preco: int, quantidade: int}> */
    private array $itens = [];   // privado: ninguém mexe por fora

    public function __construct(public readonly string $clienteId) {} // outro agregado: só o id

    public function adicionarItem(string $sku, int $preco, int $quantidade): void
    {
        if (!isset($this->itens[$sku]) && count($this->itens) >= self::MAX_ITENS) {
            throw new LimiteDoCarrinhoError('máximo de 10 itens distintos');
        }
        $atual = $this->itens[$sku]['quantidade'] ?? 0;
        $this->itens[$sku] = ['preco' => $preco, 'quantidade' => $atual + $quantidade];
    }

    public function total(): int   // derivado: calculado, nunca armazenado
    {
        return array_sum(array_map(fn ($i) => $i['preco'] * $i['quantidade'], $this->itens));
    }
}`,
        },
      },
      {
        heading: 'Eventos de domínio e repositórios',
        explanation: `**Eventos de domínio** registram fatos relevantes que já aconteceram, sempre no passado: \`PedidoPago\`, \`PedidoCancelado\`, \`EstoqueReservado\`. Eles permitem que outras partes do sistema reajam sem que a entidade conheça essas partes: o pedido não sabe que existe um serviço de e-mail ou de nota fiscal.

O padrão mais seguro é a entidade **acumular** os eventos durante a operação e a camada de aplicação **publicá-los depois de salvar**:

1. O caso de uso carrega o agregado pelo **repositório**.
2. Chama o método de negócio (\`pedido.pagar()\`), que registra \`PedidoPago\`.
3. Salva o agregado.
4. Puxa os eventos (\`puxarEventos()\`) e publica cada um.

O **repositório** é a porta de persistência de um agregado: \`porId(id)\` e \`salvar(agregado)\`. Existe **um repositório por agregado** (não por tabela), e ele sempre devolve o agregado inteiro e consistente. Na Fase 4 você verá como o padrão **Outbox** garante que salvar e publicar aconteçam de forma atômica.`,
        realWorldExample: `Um sistema de assinaturas disparava o e-mail de boas-vindas dentro do método \`ativar()\`. Quando o banco falhava ao salvar, o cliente recebia o e-mail de uma assinatura que não existia. Mover o envio para um handler do evento \`AssinaturaAtivada\`, publicado após o commit, resolveu o problema.`,
        codeExample: {
          python: `class PagarPedido:
    """Caso de uso: orquestra repositório, entidade e publicação de eventos."""

    def __init__(self, pedidos, publicador):
        self._pedidos = pedidos
        self._publicador = publicador

    def executar(self, pedido_id):
        pedido = self._pedidos.por_id(pedido_id)
        pedido.pagar()                         # registra PedidoPago internamente
        self._pedidos.salvar(pedido)           # 1º persiste
        for evento in pedido.puxar_eventos():  # 2º publica
            self._publicador.publicar(evento)


# Handlers reagem sem que o Pedido saiba que eles existem
def emitir_nota_fiscal(evento):
    if evento["tipo"] == "PedidoPago":
        print("emitindo NF do pedido", evento["pedidoId"])`,
          javascript: `export class PagarPedido {
  constructor(pedidos, publicador) {
    this.pedidos = pedidos;
    this.publicador = publicador;
  }

  async executar(pedidoId) {
    const pedido = await this.pedidos.porId(pedidoId);
    pedido.pagar(); // registra PedidoPago internamente
    await this.pedidos.salvar(pedido); // 1º persiste
    for (const evento of pedido.puxarEventos()) {
      await this.publicador.publicar(evento); // 2º publica
    }
  }
}

// Handlers reagem sem que o Pedido saiba que eles existem
export function emitirNotaFiscal(evento) {
  if (evento.tipo === 'PedidoPago') console.log('emitindo NF do pedido', evento.pedidoId);
}`,
          php: `<?php
final class PagarPedido
{
    public function __construct(
        private PedidoRepository $pedidos,
        private PublicadorDeEventos $publicador,
    ) {}

    public function executar(string $pedidoId): void
    {
        $pedido = $this->pedidos->porId($pedidoId);
        $pedido->pagar();                         // registra PedidoPago internamente
        $this->pedidos->salvar($pedido);          // 1º persiste
        foreach ($pedido->puxarEventos() as $evento) {
            $this->publicador->publicar($evento); // 2º publica
        }
    }
}

// Handlers reagem sem que o Pedido saiba que eles existem
function emitirNotaFiscal(array $evento): void
{
    if ($evento['tipo'] === 'PedidoPago') {
        echo "emitindo NF do pedido {$evento['pedidoId']}\\n";
    }
}`,
        },
      },
    ],
    keyTakeaways: [
      'Use no código as mesmas palavras que o negócio usa (linguagem ubíqua); prefira verbos de negócio a setters.',
      'Value Objects são imutáveis, autovalidados e comparados pelo valor; dinheiro vive em centavos inteiros com moeda.',
      'Entidades têm identidade estável e protegem o próprio ciclo de vida com uma máquina de estados explícita.',
      'A raiz do agregado é a única porta de entrada e garante as invariantes do conjunto após cada operação.',
      'Eventos de domínio descrevem fatos passados e são publicados depois que o agregado é salvo pelo seu repositório.',
    ],
  },
  exercises: [ex231, ex232, ex233],
};
