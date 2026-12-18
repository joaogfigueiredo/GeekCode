import { defineExercise } from '../../harness/build';
import { fake, ok, type Json, type Step, type TestCase } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';
import { cleanArchitectureDiagram } from '../diagrams';

const LESSON = 'l2-1';
const PHASE = 'phase-2';

/* ------------------------------------------------------------------ */
/* 2.1.1 — Use case puro: transferência                                */
/* ------------------------------------------------------------------ */

const ACC: Record<string, Json> = {
  A: { id: 'A', balance: 10000, active: true },
  B: { id: 'B', balance: 500, active: true },
  C: { id: 'C', balance: 9999, active: false },
};

const accountsFake = () =>
  fake('accounts', { findById: { map: { A: ok(ACC.A), B: ok(ACC.B), C: ok(ACC.C) }, default: ok(null) }, save: [] });

const setupTransfer: Step[] = [{ new: 'TransferFunds', args: [accountsFake(), fake('ledger', { record: [] })], as: 'uc' }];

const transfer = (fromId: string, toId: string, amount: Json) => ({ fromId, toId, amount });

const ex211 = defineExercise({
  id: 'ex-2-1-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Use case puro de transferência financeira',
  difficulty: 'Essencial',
  description: `A transferência entre contas de um banco digital está dentro de um controller HTTP que abre transação no ORM, lê o JSON da requisição e devolve status 400/404. Não dá para reutilizar a regra num job de agendamento nem testá-la sem subir o framework.

Extraia um **caso de uso puro** (Interactor) que não conhece HTTP nem ORM — apenas **portas** recebidas no construtor:

- \`accounts.findById(id)\` → \`{ id, balance, active }\` ou \`null\`
- \`accounts.save(account)\` → persiste um objeto \`{ id, balance, active }\`
- \`ledger.record(entry)\` → registra \`{ fromId, toId, amount }\`

\`TransferFunds(accounts, ledger).execute({ fromId, toId, amount })\` valida **nesta ordem** e lança:
1. \`InvalidAmountError\` — \`amount\` não é inteiro positivo (centavos). **Sem consultar o repositório.**
2. \`SameAccountError\` — origem igual ao destino. **Sem consultar o repositório.**
3. \`AccountNotFoundError\` — origem ou destino inexistente (busque a origem primeiro).
4. \`AccountInactiveError\` — alguma das contas inativa.
5. \`InsufficientFundsError\` — saldo da origem menor que \`amount\`.

No sucesso: salva a **origem** e depois o **destino** com os novos saldos, registra no ledger e devolve \`{ status: 'ok', fromBalance, toBalance }\`. Em qualquer erro, nada é salvo nem registrado.`,
  examples: [
    {
      input: "execute({ fromId: 'A', toId: 'B', amount: 2500 })  // A tem 10000, B tem 500",
      output: "{ status: 'ok', fromBalance: 7500, toBalance: 3000 }",
    },
    { input: "execute({ fromId: 'B', toId: 'A', amount: 600 })", output: 'lança InsufficientFundsError' },
  ],
  constraints: ['O caso de uso não importa nada de framework, banco ou HTTP.', 'Ordem das chamadas: findById(origem), findById(destino), save(origem), save(destino), record.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class InvalidAmountError(ValueError):
    pass


class SameAccountError(ValueError):
    pass


class AccountNotFoundError(LookupError):
    pass


class AccountInactiveError(Exception):
    pass


class InsufficientFundsError(Exception):
    pass


class TransferFunds:
    def __init__(self, accounts, ledger):
        self._accounts = accounts
        self._ledger = ledger

    def execute(self, command):
        raise NotImplementedError
`,
    javascript: `class InvalidAmountError extends Error {}
class SameAccountError extends Error {}
class AccountNotFoundError extends Error {}
class AccountInactiveError extends Error {}
class InsufficientFundsError extends Error {}

class TransferFunds {
  constructor(accounts, ledger) {
    this.accounts = accounts;
    this.ledger = ledger;
  }

  execute({ fromId, toId, amount }) {
    throw new Error('Não implementado');
  }
}
`,
    php: `<?php

class InvalidAmountError extends InvalidArgumentException {}
class SameAccountError extends InvalidArgumentException {}
class AccountNotFoundError extends RuntimeException {}
class AccountInactiveError extends RuntimeException {}
class InsufficientFundsError extends RuntimeException {}

class TransferFunds
{
    public function __construct(private object $accounts, private object $ledger) {}

    public function execute(array $command): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `class InvalidAmountError(ValueError):
    pass


class SameAccountError(ValueError):
    pass


class AccountNotFoundError(LookupError):
    pass


class AccountInactiveError(Exception):
    pass


class InsufficientFundsError(Exception):
    pass


class TransferFunds:
    def __init__(self, accounts, ledger):
        self._accounts = accounts
        self._ledger = ledger

    def execute(self, command):
        from_id, to_id, amount = command["fromId"], command["toId"], command["amount"]

        # 1. Validações baratas, sem I/O
        if not isinstance(amount, int) or isinstance(amount, bool) or amount <= 0:
            raise InvalidAmountError("o valor deve ser um inteiro positivo em centavos")
        if from_id == to_id:
            raise SameAccountError("origem e destino são a mesma conta")

        # 2. Carrega o estado necessário
        source = self._load(from_id)
        target = self._load(to_id)

        # 3. Regras de negócio
        if not source["active"] or not target["active"]:
            raise AccountInactiveError("contas inativas não movimentam saldo")
        if source["balance"] < amount:
            raise InsufficientFundsError("saldo insuficiente")

        # 4. Efeitos colaterais, só depois de tudo validado
        source = {**source, "balance": source["balance"] - amount}
        target = {**target, "balance": target["balance"] + amount}
        self._accounts.save(source)
        self._accounts.save(target)
        self._ledger.record({"fromId": from_id, "toId": to_id, "amount": amount})
        return {"status": "ok", "fromBalance": source["balance"], "toBalance": target["balance"]}

    def _load(self, account_id):
        account = self._accounts.find_by_id(account_id)
        if account is None:
            raise AccountNotFoundError(f"conta {account_id} não existe")
        return account
`,
    javascript: `class InvalidAmountError extends Error {}
class SameAccountError extends Error {}
class AccountNotFoundError extends Error {}
class AccountInactiveError extends Error {}
class InsufficientFundsError extends Error {}

class TransferFunds {
  constructor(accounts, ledger) {
    this.accounts = accounts;
    this.ledger = ledger;
  }

  execute({ fromId, toId, amount }) {
    // 1. Validações baratas, sem I/O
    if (!Number.isInteger(amount) || amount <= 0) throw new InvalidAmountError('o valor deve ser um inteiro positivo em centavos');
    if (fromId === toId) throw new SameAccountError('origem e destino são a mesma conta');

    // 2. Carrega o estado necessário
    const source = this.#load(fromId);
    const target = this.#load(toId);

    // 3. Regras de negócio
    if (!source.active || !target.active) throw new AccountInactiveError('contas inativas não movimentam saldo');
    if (source.balance < amount) throw new InsufficientFundsError('saldo insuficiente');

    // 4. Efeitos colaterais, só depois de tudo validado
    const debited = { ...source, balance: source.balance - amount };
    const credited = { ...target, balance: target.balance + amount };
    this.accounts.save(debited);
    this.accounts.save(credited);
    this.ledger.record({ fromId, toId, amount });
    return { status: 'ok', fromBalance: debited.balance, toBalance: credited.balance };
  }

  #load(id) {
    const account = this.accounts.findById(id);
    if (!account) throw new AccountNotFoundError(\`conta \${id} não existe\`);
    return account;
  }
}
`,
    php: `<?php

class InvalidAmountError extends InvalidArgumentException {}
class SameAccountError extends InvalidArgumentException {}
class AccountNotFoundError extends RuntimeException {}
class AccountInactiveError extends RuntimeException {}
class InsufficientFundsError extends RuntimeException {}

final class TransferFunds
{
    public function __construct(private object $accounts, private object $ledger) {}

    public function execute(array $command): array
    {
        ['fromId' => $fromId, 'toId' => $toId, 'amount' => $amount] = $command;

        // 1. Validações baratas, sem I/O
        if (!is_int($amount) || $amount <= 0) {
            throw new InvalidAmountError('o valor deve ser um inteiro positivo em centavos');
        }
        if ($fromId === $toId) {
            throw new SameAccountError('origem e destino são a mesma conta');
        }

        // 2. Carrega o estado necessário
        $source = $this->load($fromId);
        $target = $this->load($toId);

        // 3. Regras de negócio
        if (!$source['active'] || !$target['active']) {
            throw new AccountInactiveError('contas inativas não movimentam saldo');
        }
        if ($source['balance'] < $amount) {
            throw new InsufficientFundsError('saldo insuficiente');
        }

        // 4. Efeitos colaterais, só depois de tudo validado
        $source['balance'] -= $amount;
        $target['balance'] += $amount;
        $this->accounts->save($source);
        $this->accounts->save($target);
        $this->ledger->record(['fromId' => $fromId, 'toId' => $toId, 'amount' => $amount]);
        return ['status' => 'ok', 'fromBalance' => $source['balance'], 'toBalance' => $target['balance']];
    }

    private function load(string $id): array
    {
        $account = $this->accounts->findById($id);
        if ($account === null) {
            throw new AccountNotFoundError("conta {$id} não existe");
        }
        return $account;
    }
}
`,
  },
  solutionExplanation: `O caso de uso segue a sequência **validar → carregar → decidir → efetuar**. Validações que não dependem de estado vêm primeiro e não tocam no repositório — mais rápido e sem efeitos. Os efeitos colaterais (\`save\`, \`record\`) só acontecem depois que **todas** as regras passaram, então nenhum caminho de erro deixa dados pela metade.

As dependências entram pelo construtor como **portas**: o mesmo \`TransferFunds\` roda dentro de um controller HTTP, de um consumidor de fila ou de um teste com dublês, sem mudar uma linha. Em produção, o adaptador do repositório envolveria os dois \`save\` numa transação do banco — essa é uma preocupação da infraestrutura, não da regra.`,
  tests: [
    {
      name: 'Transferência bem-sucedida',
      hidden: false,
      steps: [
        ...setupTransfer,
        { call: 'uc.execute', args: [transfer('A', 'B', 2500)], expect: { status: 'ok', fromBalance: 7500, toBalance: 3000 } },
        { spy: 'accounts.save', calls: [[{ id: 'A', balance: 7500, active: true }], [{ id: 'B', balance: 3000, active: true }]] },
        { spy: 'ledger.record', calls: [[{ fromId: 'A', toId: 'B', amount: 2500 }]] },
      ],
    },
    {
      name: 'Saldo insuficiente não salva nada',
      hidden: false,
      steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('B', 'A', 600)], throws: 'InsufficientFundsError' }, { spy: 'accounts.save', calls: [] }, { spy: 'ledger.record', calls: [] }],
    },
    { name: 'Conta de destino inexistente', hidden: false, steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'Z', 100)], throws: 'AccountNotFoundError' }] },
    {
      name: 'Valor zero é rejeitado sem consultar o repositório',
      steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'B', 0)], throws: 'InvalidAmountError' }, { spy: 'accounts.findById', calls: [] }],
    },
    { name: 'Valor fracionário é rejeitado', steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'B', 10.5)], throws: 'InvalidAmountError' }] },
    { name: 'Valor negativo é rejeitado', steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'B', -100)], throws: 'InvalidAmountError' }] },
    { name: 'Valor em texto é rejeitado', steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'B', '100')], throws: 'InvalidAmountError' }] },
    {
      name: 'Mesma conta é rejeitada sem consultar o repositório',
      steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'A', 100)], throws: 'SameAccountError' }, { spy: 'accounts.findById', calls: [] }],
    },
    {
      name: 'Conta de destino inativa',
      steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'C', 100)], throws: 'AccountInactiveError' }, { spy: 'accounts.save', calls: [] }],
    },
    { name: 'Conta de origem inativa', steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('C', 'A', 100)], throws: 'AccountInactiveError' }] },
    {
      name: 'Origem inexistente é buscada primeiro',
      steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('Z', 'A', 100)], throws: 'AccountNotFoundError' }, { spy: 'accounts.findById', calls: [['Z']] }],
    },
    {
      name: 'Transferir o saldo inteiro',
      steps: [...setupTransfer, { call: 'uc.execute', args: [transfer('A', 'B', 10000)], expect: { status: 'ok', fromBalance: 0, toBalance: 10500 } }],
    },
    {
      name: 'Ordem das chamadas às portas',
      steps: [
        ...setupTransfer,
        { call: 'uc.execute', args: [transfer('A', 'B', 1)] },
        { log: ['accounts.findById', 'accounts.findById', 'accounts.save', 'accounts.save', 'ledger.record'] },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 2.1.2 — DTOs e Mappers                                              */
/* ------------------------------------------------------------------ */

const RAW: Record<string, Json> = {
  ID: ' 42 ',
  customer: { Name: '  ana  SILVA ', e_mail: ' ANA@X.COM ' },
  items: [{ sku: ' a1 ', qty: '2', price: '10.50' }],
  created: '2026-01-05T10:00:00Z',
};
const DTO: Json = {
  id: 42,
  customerName: 'Ana Silva',
  customerEmail: 'ana@x.com',
  items: [{ sku: 'A1', quantity: 2, unitPriceCents: 1050 }],
  totalCents: 2100,
  createdAt: '2026-01-05',
};

const mapThrows = (name: string, raw: Json): TestCase => ({ name, steps: [{ call: 'mapOrderPayload', args: [raw], throws: 'ValidationError' }] });

const ex212 = defineExercise({
  id: 'ex-2-1-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'DTOs e Mappers: camada anticorrupção',
  difficulty: 'Intermediário',
  description: `Pedidos chegam de um parceiro com chaves inconsistentes, números como texto e espaços sobrando. Hoje esse JSON "sujo" atravessa a aplicação inteira e cada camada faz sua própria limpeza.

Crie uma **camada anticorrupção** com dois mappers puros.

**\`mapOrderPayload(raw)\`** → DTO de entrada limpo:
- \`id\`: \`raw.ID\` sem espaços, só dígitos → inteiro.
- \`customerName\`: \`raw.customer.Name\` com espaços extras colapsados e cada palavra capitalizada (\`'  ana  SILVA '\` → \`'Ana Silva'\`).
- \`customerEmail\`: \`raw.customer.e_mail\` sem espaços e em minúsculas; precisa ter o formato \`algo@dominio.ext\`.
- \`items\`: lista não vazia; cada item vira \`{ sku, quantity, unitPriceCents }\`:
  - \`sku\` sem espaços e em maiúsculas (não vazio);
  - \`qty\` inteiro ou texto só com dígitos, maior que zero;
  - \`price\` número (reais) ou texto com até 2 casas decimais usando \`.\` ou \`,\` → centavos inteiros.
- \`totalCents\`: soma de \`quantity × unitPriceCents\`.
- \`createdAt\`: os 10 primeiros caracteres de \`raw.created\`, que precisam estar no formato \`AAAA-MM-DD\`.

Qualquer violação lança \`ValidationError\`.

**\`toOrderResponse(dto)\`** → DTO de saída para a API pública:
\`{ id, customer: 'Nome <email>', itemCount: Σ quantity, total: 'R$ 1.234,56', date: 'DD/MM/AAAA' }\``,
  examples: [
    {
      input: "mapOrderPayload({ ID: ' 42 ', customer: { Name: '  ana  SILVA ', e_mail: ' ANA@X.COM ' }, items: [{ sku: ' a1 ', qty: '2', price: '10.50' }], created: '2026-01-05T10:00:00Z' })",
      output: "{ id: 42, customerName: 'Ana Silva', customerEmail: 'ana@x.com', items: [{ sku: 'A1', quantity: 2, unitPriceCents: 1050 }], totalCents: 2100, createdAt: '2026-01-05' }",
    },
    {
      input: 'toOrderResponse(dto acima)',
      output: "{ id: 42, customer: 'Ana Silva <ana@x.com>', itemCount: 2, total: 'R$ 21,00', date: '05/01/2026' }",
    },
  ],
  constraints: ['Não use float para somar dinheiro: converta para centavos primeiro.', 'Os mappers são funções puras: não alteram o objeto recebido.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import re


class ValidationError(ValueError):
    pass


def map_order_payload(raw):
    raise NotImplementedError


def to_order_response(dto):
    raise NotImplementedError
`,
    javascript: `class ValidationError extends Error {}

function mapOrderPayload(raw) {
  throw new Error('Não implementado');
}

function toOrderResponse(dto) {
  throw new Error('Não implementado');
}
`,
    php: `<?php

class ValidationError extends InvalidArgumentException {}

function mapOrderPayload(array $raw): array
{
    throw new Exception('Não implementado');
}

function toOrderResponse(array $dto): array
{
    throw new Exception('Não implementado');
}
`,
  },
  officialSolutions: {
    python: `import re


class ValidationError(ValueError):
    pass


EMAIL = re.compile(r"^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")
PRICE = re.compile(r"^(\\d+)(?:[.,](\\d{1,2}))?$")
DATE = re.compile(r"^(\\d{4})-(\\d{2})-(\\d{2})$")


def _require(condition, message):
    if not condition:
        raise ValidationError(message)


def _to_cents(price):
    if isinstance(price, (int, float)) and not isinstance(price, bool):
        _require(price >= 0, "preço negativo")
        return round(price * 100)
    match = PRICE.match(str(price).strip())
    _require(match is not None, f"preço inválido: {price!r}")
    reais, cents = match.group(1), (match.group(2) or "0").ljust(2, "0")
    return int(reais) * 100 + int(cents)


def _to_quantity(qty):
    if isinstance(qty, int) and not isinstance(qty, bool):
        value = qty
    else:
        text = str(qty).strip()
        _require(text.isdigit(), f"quantidade inválida: {qty!r}")
        value = int(text)
    _require(value > 0, "quantidade deve ser positiva")
    return value


def _map_item(raw):
    sku = str(raw.get("sku", "")).strip().upper()
    _require(sku != "", "sku obrigatório")
    return {"sku": sku, "quantity": _to_quantity(raw.get("qty")), "unitPriceCents": _to_cents(raw.get("price"))}


def map_order_payload(raw):
    raw_id = str(raw.get("ID", "")).strip()
    _require(raw_id.isdigit(), "id inválido")

    customer = raw.get("customer") or {}
    name = " ".join(word.capitalize() for word in str(customer.get("Name", "")).split())
    _require(name != "", "nome obrigatório")
    email = str(customer.get("e_mail", "")).strip().lower()
    _require(EMAIL.match(email) is not None, "e-mail inválido")

    raw_items = raw.get("items")
    _require(isinstance(raw_items, list) and len(raw_items) > 0, "pedido sem itens")
    items = [_map_item(i) for i in raw_items]

    created = str(raw.get("created", ""))[:10]
    _require(DATE.match(created) is not None, "data inválida")

    return {
        "id": int(raw_id),
        "customerName": name,
        "customerEmail": email,
        "items": items,
        "totalCents": sum(i["quantity"] * i["unitPriceCents"] for i in items),
        "createdAt": created,
    }


def _format_brl(cents):
    reais, rest = divmod(cents, 100)
    grouped = f"{reais:,}".replace(",", ".")
    return f"R$ {grouped},{rest:02d}"


def to_order_response(dto):
    year, month, day = dto["createdAt"].split("-")
    return {
        "id": dto["id"],
        "customer": f"{dto['customerName']} <{dto['customerEmail']}>",
        "itemCount": sum(i["quantity"] for i in dto["items"]),
        "total": _format_brl(dto["totalCents"]),
        "date": f"{day}/{month}/{year}",
    }
`,
    javascript: `class ValidationError extends Error {}

const EMAIL = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/;
const PRICE = /^(\\d+)(?:[.,](\\d{1,2}))?$/;
const DATE = /^\\d{4}-\\d{2}-\\d{2}$/;

function require(condition, message) {
  if (!condition) throw new ValidationError(message);
}

function toCents(price) {
  if (typeof price === 'number') {
    require(price >= 0, 'preço negativo');
    return Math.round(price * 100);
  }
  const match = PRICE.exec(String(price ?? '').trim());
  require(match !== null, \`preço inválido: \${price}\`);
  const cents = (match[2] ?? '0').padEnd(2, '0');
  return Number(match[1]) * 100 + Number(cents);
}

function toQuantity(qty) {
  let value = qty;
  if (typeof qty !== 'number') {
    const text = String(qty ?? '').trim();
    require(/^\\d+$/.test(text), \`quantidade inválida: \${qty}\`);
    value = Number(text);
  }
  require(Number.isInteger(value) && value > 0, 'quantidade deve ser um inteiro positivo');
  return value;
}

function mapItem(raw) {
  const sku = String(raw.sku ?? '').trim().toUpperCase();
  require(sku !== '', 'sku obrigatório');
  return { sku, quantity: toQuantity(raw.qty), unitPriceCents: toCents(raw.price) };
}

const capitalize = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

function mapOrderPayload(raw) {
  const rawId = String(raw.ID ?? '').trim();
  require(/^\\d+$/.test(rawId), 'id inválido');

  const customer = raw.customer ?? {};
  const name = String(customer.Name ?? '').trim().split(/\\s+/).filter(Boolean).map(capitalize).join(' ');
  require(name !== '', 'nome obrigatório');
  const email = String(customer.e_mail ?? '').trim().toLowerCase();
  require(EMAIL.test(email), 'e-mail inválido');

  require(Array.isArray(raw.items) && raw.items.length > 0, 'pedido sem itens');
  const items = raw.items.map(mapItem);

  const createdAt = String(raw.created ?? '').slice(0, 10);
  require(DATE.test(createdAt), 'data inválida');

  return {
    id: Number(rawId),
    customerName: name,
    customerEmail: email,
    items,
    totalCents: items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
    createdAt,
  };
}

function formatBrl(cents) {
  const reais = Math.floor(cents / 100).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
  return \`R$ \${reais},\${String(cents % 100).padStart(2, '0')}\`;
}

function toOrderResponse(dto) {
  const [year, month, day] = dto.createdAt.split('-');
  return {
    id: dto.id,
    customer: \`\${dto.customerName} <\${dto.customerEmail}>\`,
    itemCount: dto.items.reduce((sum, i) => sum + i.quantity, 0),
    total: formatBrl(dto.totalCents),
    date: \`\${day}/\${month}/\${year}\`,
  };
}
`,
    php: `<?php

class ValidationError extends InvalidArgumentException {}

function requireThat(bool $condition, string $message): void
{
    if (!$condition) {
        throw new ValidationError($message);
    }
}

function toCents(mixed $price): int
{
    if (is_int($price) || is_float($price)) {
        requireThat($price >= 0, 'preço negativo');
        return (int) round($price * 100);
    }
    $ok = preg_match('/^(\\d+)(?:[.,](\\d{1,2}))?$/', trim((string) $price), $m);
    requireThat($ok === 1, "preço inválido: {$price}");
    $cents = str_pad($m[2] ?? '0', 2, '0');
    return (int) $m[1] * 100 + (int) $cents;
}

function toQuantity(mixed $qty): int
{
    if (!is_int($qty)) {
        $text = trim((string) $qty);
        requireThat(preg_match('/^\\d+$/', $text) === 1, "quantidade inválida: {$qty}");
        $qty = (int) $text;
    }
    requireThat($qty > 0, 'quantidade deve ser positiva');
    return $qty;
}

function mapItem(array $raw): array
{
    $sku = strtoupper(trim((string) ($raw['sku'] ?? '')));
    requireThat($sku !== '', 'sku obrigatório');
    return ['sku' => $sku, 'quantity' => toQuantity($raw['qty'] ?? null), 'unitPriceCents' => toCents($raw['price'] ?? null)];
}

function mapOrderPayload(array $raw): array
{
    $rawId = trim((string) ($raw['ID'] ?? ''));
    requireThat(preg_match('/^\\d+$/', $rawId) === 1, 'id inválido');

    $customer = $raw['customer'] ?? [];
    $words = preg_split('/\\s+/', trim((string) ($customer['Name'] ?? '')), -1, PREG_SPLIT_NO_EMPTY);
    $name = implode(' ', array_map(fn ($w) => ucfirst(strtolower($w)), $words));
    requireThat($name !== '', 'nome obrigatório');
    $email = strtolower(trim((string) ($customer['e_mail'] ?? '')));
    requireThat(preg_match('/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/', $email) === 1, 'e-mail inválido');

    $rawItems = $raw['items'] ?? null;
    requireThat(is_array($rawItems) && count($rawItems) > 0, 'pedido sem itens');
    $items = array_map('mapItem', $rawItems);

    $createdAt = substr((string) ($raw['created'] ?? ''), 0, 10);
    requireThat(preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $createdAt) === 1, 'data inválida');

    return [
        'id' => (int) $rawId,
        'customerName' => $name,
        'customerEmail' => $email,
        'items' => $items,
        'totalCents' => array_sum(array_map(fn ($i) => $i['quantity'] * $i['unitPriceCents'], $items)),
        'createdAt' => $createdAt,
    ];
}

function toOrderResponse(array $dto): array
{
    [$year, $month, $day] = explode('-', $dto['createdAt']);
    return [
        'id' => $dto['id'],
        'customer' => "{$dto['customerName']} <{$dto['customerEmail']}>",
        'itemCount' => array_sum(array_column($dto['items'], 'quantity')),
        'total' => 'R$ ' . number_format($dto['totalCents'] / 100, 2, ',', '.'),
        'date' => "{$day}/{$month}/{$year}",
    ];
}
`,
  },
  solutionExplanation: `O mapper de entrada é a **fronteira**: tudo que passa por ele sai com tipos certos, nomes do domínio e invariantes garantidas. Por isso ele valida campo a campo com uma função \`require\` curta e lança \`ValidationError\` na primeira violação — o restante do sistema nunca vê um \`'2'\` no lugar de \`2\`.

Dinheiro é convertido para **centavos inteiros** já na entrada, analisando o texto com uma expressão regular em vez de \`float('10.50') * 100\` (que dá \`1049.9999…\` em várias linguagens). O mapper de saída é o espelho: formata para o consumidor externo (moeda brasileira, data \`DD/MM/AAAA\`) sem que o domínio precise conhecer esses formatos. Entrada e saída ficam desacopladas: o parceiro pode mudar o JSON e só um arquivo muda.`,
  tests: [
    { name: 'Mapeia o payload completo', hidden: false, steps: [{ call: 'mapOrderPayload', args: [RAW], expect: DTO }] },
    {
      name: 'Monta a resposta pública',
      hidden: false,
      steps: [{ call: 'toOrderResponse', args: [DTO], expect: { id: 42, customer: 'Ana Silva <ana@x.com>', itemCount: 2, total: 'R$ 21,00', date: '05/01/2026' } }],
    },
    {
      name: 'Preço com vírgula e quantidade numérica',
      steps: [
        { call: 'mapOrderPayload', args: [{ ...RAW, items: [{ sku: 'b2', qty: 3, price: '7,9' }] }], as: 'dto' },
        { call: 'toOrderResponse', args: [{ $ref: 'dto' }], expect: { id: 42, customer: 'Ana Silva <ana@x.com>', itemCount: 3, total: 'R$ 23,70', date: '05/01/2026' } },
      ],
    },
    {
      name: 'Preço numérico em reais',
      steps: [
        {
          call: 'mapOrderPayload',
          args: [{ ...RAW, items: [{ sku: 'c3', qty: 1, price: 19.9 }] }],
          expect: { ...(DTO as Record<string, Json>), items: [{ sku: 'C3', quantity: 1, unitPriceCents: 1990 }], totalCents: 1990 },
        },
      ],
    },
    {
      name: 'Formata milhares na resposta',
      steps: [{ call: 'toOrderResponse', args: [{ ...(DTO as Record<string, Json>), totalCents: 123456789 }], expect: { id: 42, customer: 'Ana Silva <ana@x.com>', itemCount: 2, total: 'R$ 1.234.567,89', date: '05/01/2026' } }],
    },
    {
      name: 'Formata centavos menores que 10',
      steps: [{ call: 'toOrderResponse', args: [{ ...(DTO as Record<string, Json>), totalCents: 5 }], expect: { id: 42, customer: 'Ana Silva <ana@x.com>', itemCount: 2, total: 'R$ 0,05', date: '05/01/2026' } }],
    },
    mapThrows('ID ausente', { ...RAW, ID: undefined as unknown as Json }),
    mapThrows('ID não numérico', { ...RAW, ID: 'abc' }),
    mapThrows('E-mail sem @', { ...RAW, customer: { Name: 'Ana', e_mail: 'ana.x.com' } }),
    mapThrows('Pedido sem itens', { ...RAW, items: [] }),
    mapThrows('Quantidade zero', { ...RAW, items: [{ sku: 'a', qty: '0', price: '1.00' }] }),
    mapThrows('Quantidade fracionária', { ...RAW, items: [{ sku: 'a', qty: '2.5', price: '1.00' }] }),
    mapThrows('Preço com três casas decimais', { ...RAW, items: [{ sku: 'a', qty: '1', price: '10.505' }] }),
    mapThrows('Data inválida', { ...RAW, created: 'ontem' }),
    {
      name: 'Colapsa espaços e capitaliza o nome',
      steps: [
        {
          call: 'mapOrderPayload',
          args: [{ ...RAW, customer: { Name: '  joão   da  silva', e_mail: 'joao@x.com.br' } }],
          expect: { ...(DTO as Record<string, Json>), customerName: 'João Da Silva', customerEmail: 'joao@x.com.br' },
        },
      ],
    },
    {
      name: 'Soma vários itens',
      steps: [
        {
          call: 'mapOrderPayload',
          args: [{ ...RAW, items: [{ sku: 'a', qty: '2', price: '10.50' }, { sku: 'b', qty: '1', price: '0,99' }, { sku: 'c', qty: 4, price: '3' }] }],
          expect: {
            ...(DTO as Record<string, Json>),
            items: [
              { sku: 'A', quantity: 2, unitPriceCents: 1050 },
              { sku: 'B', quantity: 1, unitPriceCents: 99 },
              { sku: 'C', quantity: 4, unitPriceCents: 300 },
            ],
            totalCents: 3399,
          },
        },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 2.1.3 — Inversão de dependência: repositório e relógio              */
/* ------------------------------------------------------------------ */

const T = 1_700_000_000;
const DAY = 86_400;

const subService = (stored: Record<string, Json>, clockTimes: number[] = [T]): Step[] => [
  {
    new: 'SubscriptionService',
    args: [
      fake('repo', { findByUser: { map: Object.fromEntries(Object.entries(stored).map(([k, v]) => [k, ok(v)])), default: ok(null) }, save: [] }),
      fake('clock', { now: clockTimes.map((t) => ok(t)) }),
    ],
    as: 'svc',
  },
];

const sub = (plan: string, startedAt: number, expiresAt: number, userId = 'u1') => ({ userId, plan, startedAt, expiresAt });

const ex213 = defineExercise({
  id: 'ex-2-1-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Inversão de dependência: repositório e relógio',
  difficulty: 'Intermediário',
  description: `O serviço de assinaturas chama \`time()\` e o ORM diretamente. Os testes de renovação só passam em certos dias do mês e precisam de um banco de verdade.

Reescreva o serviço recebendo **duas portas** no construtor:
- \`repo.findByUser(userId)\` → assinatura \`{ userId, plan, startedAt, expiresAt }\` ou \`null\`; \`repo.save(subscription)\`.
- \`clock.now()\` → instante atual em **segundos** (Unix). Chame-o **uma única vez por operação**.

Planos: \`monthly\` = 30 dias, \`yearly\` = 365 dias (1 dia = 86400 s).

\`SubscriptionService(repo, clock)\`:
- \`subscribe(userId, plan)\`: plano desconhecido → \`InvalidPlanError\`; assinatura ainda ativa → \`AlreadySubscribedError\`. Senão salva e devolve \`{ userId, plan, startedAt: now, expiresAt: now + duração }\`.
- \`isActive(userId)\` → \`true\` se existir e \`now < expiresAt\`.
- \`renew(userId)\`: sem assinatura → \`SubscriptionNotFoundError\`. Estende a partir de \`max(now, expiresAt)\` pela duração do **mesmo plano**, mantém \`startedAt\`, salva e devolve a assinatura atualizada.
- \`daysLeft(userId)\` → \`ceil((expiresAt − now) / 86400)\` se ativa; senão \`0\`.`,
  examples: [
    {
      input: "clock.now() = 1700000000 → subscribe('u1', 'monthly')",
      output: "{ userId: 'u1', plan: 'monthly', startedAt: 1700000000, expiresAt: 1702592000 }",
    },
    { input: 'renew de assinatura que vence em 1 dia', output: 'expiresAt = vencimento atual + 30 dias', explanation: 'Renovar antes do fim não desperdiça dias.' },
  ],
  constraints: ['Não use o relógio do sistema.', 'clock.now() é chamado exatamente uma vez por operação.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `import math


class InvalidPlanError(ValueError):
    pass


class AlreadySubscribedError(Exception):
    pass


class SubscriptionNotFoundError(LookupError):
    pass


DAY = 86_400
PLANS = {"monthly": 30, "yearly": 365}


class SubscriptionService:
    def __init__(self, repo, clock):
        self._repo = repo
        self._clock = clock

    def subscribe(self, user_id, plan):
        raise NotImplementedError

    def is_active(self, user_id):
        raise NotImplementedError

    def renew(self, user_id):
        raise NotImplementedError

    def days_left(self, user_id):
        raise NotImplementedError
`,
    javascript: `class InvalidPlanError extends Error {}
class AlreadySubscribedError extends Error {}
class SubscriptionNotFoundError extends Error {}

const DAY = 86_400;
const PLANS = { monthly: 30, yearly: 365 };

class SubscriptionService {
  constructor(repo, clock) {
    this.repo = repo;
    this.clock = clock;
  }

  subscribe(userId, plan) {}

  isActive(userId) {}

  renew(userId) {}

  daysLeft(userId) {}
}
`,
    php: `<?php

class InvalidPlanError extends InvalidArgumentException {}
class AlreadySubscribedError extends RuntimeException {}
class SubscriptionNotFoundError extends RuntimeException {}

const DAY = 86400;
const PLANS = ['monthly' => 30, 'yearly' => 365];

class SubscriptionService
{
    public function __construct(private object $repo, private object $clock) {}

    public function subscribe(string $userId, string $plan): array
    {
        throw new Exception('Não implementado');
    }

    public function isActive(string $userId): bool
    {
        throw new Exception('Não implementado');
    }

    public function renew(string $userId): array
    {
        throw new Exception('Não implementado');
    }

    public function daysLeft(string $userId): int
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import math


class InvalidPlanError(ValueError):
    pass


class AlreadySubscribedError(Exception):
    pass


class SubscriptionNotFoundError(LookupError):
    pass


DAY = 86_400
PLANS = {"monthly": 30, "yearly": 365}


def _duration(plan):
    if plan not in PLANS:
        raise InvalidPlanError(f"plano desconhecido: {plan}")
    return PLANS[plan] * DAY


def _active(subscription, now):
    return subscription is not None and now < subscription["expiresAt"]


class SubscriptionService:
    def __init__(self, repo, clock):
        self._repo = repo
        self._clock = clock

    def subscribe(self, user_id, plan):
        duration = _duration(plan)
        now = self._clock.now()
        if _active(self._repo.find_by_user(user_id), now):
            raise AlreadySubscribedError(f"{user_id} já possui assinatura ativa")
        subscription = {"userId": user_id, "plan": plan, "startedAt": now, "expiresAt": now + duration}
        self._repo.save(subscription)
        return subscription

    def is_active(self, user_id):
        return _active(self._repo.find_by_user(user_id), self._clock.now())

    def renew(self, user_id):
        current = self._repo.find_by_user(user_id)
        if current is None:
            raise SubscriptionNotFoundError(f"{user_id} não possui assinatura")
        now = self._clock.now()
        base = max(now, current["expiresAt"])
        renewed = {**current, "expiresAt": base + _duration(current["plan"])}
        self._repo.save(renewed)
        return renewed

    def days_left(self, user_id):
        subscription = self._repo.find_by_user(user_id)
        now = self._clock.now()
        if not _active(subscription, now):
            return 0
        return math.ceil((subscription["expiresAt"] - now) / DAY)
`,
    javascript: `class InvalidPlanError extends Error {}
class AlreadySubscribedError extends Error {}
class SubscriptionNotFoundError extends Error {}

const DAY = 86_400;
const PLANS = { monthly: 30, yearly: 365 };

function duration(plan) {
  if (!Object.hasOwn(PLANS, plan)) throw new InvalidPlanError(\`plano desconhecido: \${plan}\`);
  return PLANS[plan] * DAY;
}

const isActiveAt = (subscription, now) => subscription != null && now < subscription.expiresAt;

class SubscriptionService {
  constructor(repo, clock) {
    this.repo = repo;
    this.clock = clock;
  }

  subscribe(userId, plan) {
    const length = duration(plan);
    const now = this.clock.now();
    if (isActiveAt(this.repo.findByUser(userId), now)) throw new AlreadySubscribedError(\`\${userId} já possui assinatura ativa\`);
    const subscription = { userId, plan, startedAt: now, expiresAt: now + length };
    this.repo.save(subscription);
    return subscription;
  }

  isActive(userId) {
    return isActiveAt(this.repo.findByUser(userId), this.clock.now());
  }

  renew(userId) {
    const current = this.repo.findByUser(userId);
    if (!current) throw new SubscriptionNotFoundError(\`\${userId} não possui assinatura\`);
    const now = this.clock.now();
    const base = Math.max(now, current.expiresAt);
    const renewed = { ...current, expiresAt: base + duration(current.plan) };
    this.repo.save(renewed);
    return renewed;
  }

  daysLeft(userId) {
    const subscription = this.repo.findByUser(userId);
    const now = this.clock.now();
    if (!isActiveAt(subscription, now)) return 0;
    return Math.ceil((subscription.expiresAt - now) / DAY);
  }
}
`,
    php: `<?php

class InvalidPlanError extends InvalidArgumentException {}
class AlreadySubscribedError extends RuntimeException {}
class SubscriptionNotFoundError extends RuntimeException {}

const DAY = 86400;
const PLANS = ['monthly' => 30, 'yearly' => 365];

final class SubscriptionService
{
    public function __construct(private object $repo, private object $clock) {}

    private static function duration(string $plan): int
    {
        if (!array_key_exists($plan, PLANS)) {
            throw new InvalidPlanError("plano desconhecido: {$plan}");
        }
        return PLANS[$plan] * DAY;
    }

    private static function activeAt(?array $subscription, int $now): bool
    {
        return $subscription !== null && $now < $subscription['expiresAt'];
    }

    public function subscribe(string $userId, string $plan): array
    {
        $duration = self::duration($plan);
        $now = $this->clock->now();
        if (self::activeAt($this->repo->findByUser($userId), $now)) {
            throw new AlreadySubscribedError("{$userId} já possui assinatura ativa");
        }
        $subscription = ['userId' => $userId, 'plan' => $plan, 'startedAt' => $now, 'expiresAt' => $now + $duration];
        $this->repo->save($subscription);
        return $subscription;
    }

    public function isActive(string $userId): bool
    {
        return self::activeAt($this->repo->findByUser($userId), $this->clock->now());
    }

    public function renew(string $userId): array
    {
        $current = $this->repo->findByUser($userId);
        if ($current === null) {
            throw new SubscriptionNotFoundError("{$userId} não possui assinatura");
        }
        $now = $this->clock->now();
        $current['expiresAt'] = max($now, $current['expiresAt']) + self::duration($current['plan']);
        $this->repo->save($current);
        return $current;
    }

    public function daysLeft(string $userId): int
    {
        $subscription = $this->repo->findByUser($userId);
        $now = $this->clock->now();
        if (!self::activeAt($subscription, $now)) {
            return 0;
        }
        return (int) ceil(($subscription['expiresAt'] - $now) / DAY);
    }
}
`,
  },
  solutionExplanation: `O serviço não sabe **que horas são** nem **onde as assinaturas moram** — ele pergunta às portas. Isso deixa cada operação determinística: com \`clock.now()\` fixo, "renovar um dia antes do vencimento" é um teste de milissegundos que passa em qualquer data do calendário.

Ler o relógio **uma vez por operação** é uma regra sutil e importante: se \`subscribe\` lesse o tempo duas vezes (uma para validar, outra para \`startedAt\`), um segundo de diferença poderia gerar inconsistências difíceis de reproduzir. As regras puras (\`duration\`, \`activeAt\`) ficam em funções pequenas sem dependências; o serviço só orquestra.`,
  tests: [
    {
      name: 'Assinatura mensal',
      hidden: false,
      steps: [
        ...subService({}),
        { call: 'svc.subscribe', args: ['u1', 'monthly'], expect: sub('monthly', T, T + 30 * DAY) },
        { spy: 'repo.save', calls: [[sub('monthly', T, T + 30 * DAY)]] },
      ],
    },
    { name: 'Assinatura ativa', hidden: false, steps: [...subService({ u1: sub('monthly', T - 1000, T + 100) }), { call: 'svc.isActive', args: ['u1'], expect: true }] },
    {
      name: 'Renovação antecipada soma ao vencimento',
      hidden: false,
      steps: [...subService({ u1: sub('monthly', T - 1000, T + DAY) }), { call: 'svc.renew', args: ['u1'], expect: sub('monthly', T - 1000, T + DAY + 30 * DAY) }],
    },
    {
      name: 'Renovação de assinatura vencida parte de agora',
      steps: [...subService({ u1: sub('monthly', T - 40 * DAY, T - 5) }), { call: 'svc.renew', args: ['u1'], expect: sub('monthly', T - 40 * DAY, T + 30 * DAY) }],
    },
    { name: 'Vence exatamente agora: inativa', steps: [...subService({ u1: sub('monthly', T - 30 * DAY, T) }), { call: 'svc.isActive', args: ['u1'], expect: false }] },
    { name: 'Sem assinatura: inativa', steps: [...subService({}), { call: 'svc.isActive', args: ['u1'], expect: false }] },
    {
      name: 'Plano desconhecido',
      steps: [...subService({}), { call: 'svc.subscribe', args: ['u1', 'weekly'], throws: 'InvalidPlanError' }, { spy: 'repo.save', calls: [] }],
    },
    {
      name: 'Não assina duas vezes',
      steps: [...subService({ u1: sub('monthly', T - 10, T + 10) }), { call: 'svc.subscribe', args: ['u1', 'yearly'], throws: 'AlreadySubscribedError' }, { spy: 'repo.save', calls: [] }],
    },
    {
      name: 'Pode assinar de novo depois de vencer',
      steps: [...subService({ u1: sub('monthly', T - 60 * DAY, T - 30 * DAY) }), { call: 'svc.subscribe', args: ['u1', 'yearly'], expect: sub('yearly', T, T + 365 * DAY) }],
    },
    { name: 'Renovar sem assinatura', steps: [...subService({}), { call: 'svc.renew', args: ['u9'], throws: 'SubscriptionNotFoundError' }] },
    {
      name: 'Dias restantes arredondam para cima',
      steps: [
        ...subService({ u1: sub('monthly', T - 10, T + 2 * DAY + 1), u2: sub('monthly', T - 99, T - 1) }, [T, T]),
        { call: 'svc.daysLeft', args: ['u1'], expect: 3 },
        { call: 'svc.daysLeft', args: ['u2'], expect: 0 },
      ],
    },
    {
      name: 'Plano anual',
      steps: [...subService({}), { call: 'svc.subscribe', args: ['u2', 'yearly'], expect: sub('yearly', T, T + 365 * DAY, 'u2') }],
    },
    {
      name: 'Relógio é lido uma vez por operação',
      steps: [...subService({}), { call: 'svc.subscribe', args: ['u1', 'monthly'] }, { spy: 'clock.now', calls: [[]] }],
    },
    {
      name: 'Renovação mantém plano e início',
      steps: [...subService({ u1: sub('yearly', T - 300 * DAY, T + 65 * DAY) }), { call: 'svc.renew', args: ['u1'], expect: sub('yearly', T - 300 * DAY, T + 430 * DAY) }],
    },
  ],
});

export const lesson21: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Arquitetura em Camadas e Clean Architecture',
  summary: 'Isolar a regra de negócio de frameworks (React, Laravel, FastAPI) e do banco de dados.',
  content: {
    introduction: `Frameworks mudam a cada poucos anos; regras de negócio duram décadas. Um cálculo de juros escrito em 2010 provavelmente ainda vale — mas o controller do framework de 2010 que o hospedava já foi reescrito duas vezes. Quando a regra está **misturada** com o framework, cada migração vira uma reescrita da regra também.

**Arquitetura em camadas** e **Clean Architecture** organizam o código para que o que é mais estável (o negócio) não dependa do que muda mais rápido (framework, banco, UI). A ideia central cabe numa frase: **as dependências apontam para dentro, em direção às regras de negócio**.`,
    sections: [
      {
        heading: 'Das camadas tradicionais à regra de dependência',
        explanation: `A arquitetura em camadas clássica tem **apresentação → aplicação → domínio → infraestrutura**. O problema é que, nela, o domínio costuma depender da infraestrutura: a entidade herda do ORM, o serviço importa o client HTTP.

A **Clean Architecture** (Robert C. Martin) corrige isso com a **regra de dependência**:
- **Entidades**: regras corporativas, sem dependências.
- **Casos de uso**: regras da aplicação; orquestram entidades e declaram as **portas** de que precisam.
- **Adaptadores**: controllers, presenters e gateways que convertem dados entre o mundo externo e os casos de uso.
- **Frameworks e drivers**: web, banco, filas — detalhes plugáveis.

Nada nos círculos internos conhece nomes dos externos. Quando o caso de uso precisa salvar algo, ele define uma interface e a infraestrutura a implementa (inversão de dependência).`,
        realWorldExample: `Um banco digital roda a mesma regra "transferir entre contas" a partir da API REST, de um app mobile via GraphQL e de um job de agendamento. Os três são adaptadores diferentes chamando o mesmo caso de uso \`TransferFunds\`.`,
        diagramSvg: cleanArchitectureDiagram,
      },
      {
        heading: 'Casos de uso: o coração testável da aplicação',
        explanation: `Um caso de uso representa **uma intenção do usuário** ("transferir dinheiro", "cancelar pedido"). Ele recebe um comando simples, coordena entidades e portas e devolve um resultado simples. Não recebe \`Request\`, não devolve \`Response\`, não abre transação do ORM.

Um formato que funciona bem: **validar entrada → carregar estado → aplicar regras → persistir efeitos → devolver resultado**. Erros de negócio são exceções do domínio (\`InsufficientFundsError\`), que o adaptador HTTP traduz para 422, o consumidor de fila para "descartar mensagem" e o CLI para uma mensagem amigável.`,
        realWorldExample: `Em uma fintech, o caso de uso de transferência é testado com repositórios em memória em menos de 50 ms por cenário — mais de 80 cenários de regra rodam a cada commit sem subir banco nem servidor web.`,
        codeExample: {
          python: `# domínio/aplicação: nenhum import de framework
class CancelOrder:
    def __init__(self, orders, payments):
        self._orders = orders        # porta: OrderRepository
        self._payments = payments    # porta: PaymentGateway

    def execute(self, order_id, reason):
        order = self._orders.get(order_id)
        order.cancel(reason)                 # regra na entidade
        if order.was_paid:
            self._payments.refund(order.payment_id)
        self._orders.save(order)
        return {"id": order.id, "status": order.status}


# adaptador HTTP (FastAPI) — só traduz
@app.post("/orders/{order_id}/cancel")
def cancel(order_id: str, body: CancelBody):
    try:
        return use_cases.cancel_order.execute(order_id, body.reason)
    except OrderAlreadyShipped as err:
        raise HTTPException(422, str(err))`,
          javascript: `// domínio/aplicação: nenhum import de framework
export class CancelOrder {
  constructor(orders, payments) {
    this.orders = orders;     // porta: OrderRepository
    this.payments = payments; // porta: PaymentGateway
  }

  async execute(orderId, reason) {
    const order = await this.orders.get(orderId);
    order.cancel(reason); // regra na entidade
    if (order.wasPaid) await this.payments.refund(order.paymentId);
    await this.orders.save(order);
    return { id: order.id, status: order.status };
  }
}

// adaptador HTTP (Express) — só traduz
app.post('/orders/:id/cancel', async (req, res) => {
  try {
    res.json(await useCases.cancelOrder.execute(req.params.id, req.body.reason));
  } catch (err) {
    if (err instanceof OrderAlreadyShipped) return res.status(422).json({ error: err.message });
    throw err;
  }
});`,
          php: `<?php
// domínio/aplicação: nenhum import de framework
final class CancelOrder
{
    public function __construct(
        private OrderRepository $orders,
        private PaymentGateway $payments,
    ) {}

    public function execute(string $orderId, string $reason): array
    {
        $order = $this->orders->get($orderId);
        $order->cancel($reason); // regra na entidade
        if ($order->wasPaid()) {
            $this->payments->refund($order->paymentId());
        }
        $this->orders->save($order);
        return ['id' => $order->id(), 'status' => $order->status()];
    }
}

// adaptador HTTP (Laravel) — só traduz
Route::post('/orders/{id}/cancel', function (string $id, Request $request, CancelOrder $useCase) {
    try {
        return $useCase->execute($id, $request->input('reason'));
    } catch (OrderAlreadyShipped $e) {
        return response()->json(['error' => $e->getMessage()], 422);
    }
});`,
        },
      },
      {
        heading: 'DTOs, mappers e camada anticorrupção',
        explanation: `Dados atravessam fronteiras o tempo todo: JSON de um parceiro, linha do banco, resposta para o front-end. Se o mesmo objeto serve para todas as fronteiras, uma mudança em qualquer ponta vaza para o domínio.

- **DTO (Data Transfer Object)**: estrutura simples, sem comportamento, desenhada para uma fronteira específica (entrada de um caso de uso, saída de uma API).
- **Mapper**: função pura que converte de um formato para outro, validando e normalizando.
- **Camada anticorrupção**: o conjunto de mappers e adapters que protege o seu modelo da "linguagem" de um sistema externo legado ou de terceiros.

Converta tipos **na borda** (texto → número, reais → centavos, data → ISO) e nunca mais no meio do sistema.`,
        realWorldExample: `Integrações com marketplaces recebem pedidos em formatos diferentes de cada canal. Um mapper por canal produz o mesmo \`CreateOrderInput\`; o caso de uso de criação de pedido é um só, e um canal novo é um arquivo novo.`,
        codeExample: {
          python: `from dataclasses import dataclass


@dataclass(frozen=True)
class CreateOrderInput:          # DTO de entrada do caso de uso
    customer_email: str
    total_cents: int


def from_partner(payload: dict) -> CreateOrderInput:   # mapper / anticorrupção
    email = payload["buyer"]["mail"].strip().lower()
    reais, _, cents = payload["amount"].replace(",", ".").partition(".")
    return CreateOrderInput(email, int(reais) * 100 + int(cents.ljust(2, "0") or 0))


print(from_partner({"buyer": {"mail": " ANA@X.COM "}, "amount": "59,9"}))
# CreateOrderInput(customer_email='ana@x.com', total_cents=5990)`,
          javascript: `// DTO de entrada do caso de uso (objeto simples e congelado)
const createOrderInput = (customerEmail, totalCents) => Object.freeze({ customerEmail, totalCents });

// mapper / anticorrupção
function fromPartner(payload) {
  const email = payload.buyer.mail.trim().toLowerCase();
  const [reais, cents = '0'] = payload.amount.replace(',', '.').split('.');
  return createOrderInput(email, Number(reais) * 100 + Number(cents.padEnd(2, '0')));
}

console.log(fromPartner({ buyer: { mail: ' ANA@X.COM ' }, amount: '59,9' }));
// { customerEmail: 'ana@x.com', totalCents: 5990 }`,
          php: `<?php
final class CreateOrderInput            // DTO de entrada do caso de uso
{
    public function __construct(
        public readonly string $customerEmail,
        public readonly int $totalCents,
    ) {}
}

function fromPartner(array $payload): CreateOrderInput   // mapper / anticorrupção
{
    $email = strtolower(trim($payload['buyer']['mail']));
    [$reais, $cents] = array_pad(explode('.', str_replace(',', '.', $payload['amount'])), 2, '0');
    return new CreateOrderInput($email, (int) $reais * 100 + (int) str_pad($cents, 2, '0'));
}`,
        },
      },
      {
        heading: 'Determinismo: injetando relógio, IDs e aleatoriedade',
        explanation: `Três dependências escondidas tornam regras de negócio não determinísticas: **tempo** (\`now()\`), **identificadores** (\`uuid4()\`) e **aleatoriedade** (\`random()\`). Elas parecem inofensivas porque não são "infraestrutura" — mas são entradas externas como qualquer banco de dados.

Trate-as como portas: injete um \`Clock\`, um \`IdGenerator\`, um \`Random\`. Em produção, implementações reais; em testes, valores fixos. Uma consequência prática: leia o relógio **uma vez por operação** e passe o valor adiante, para que todas as decisões daquela operação usem o mesmo instante.`,
        realWorldExample: `Bugs de "virada de mês" (uma fatura gerada às 23:59:59.999 do dia 31) quase nunca são reproduzidos em testes que usam o relógio real. Com um relógio injetado, o cenário vira um teste com \`FixedClock('2026-01-31T23:59:59')\`.`,
        codeExample: {
          python: `from datetime import datetime, timezone


class SystemClock:
    def now(self):
        return datetime.now(timezone.utc)


class FixedClock:
    def __init__(self, instant):
        self._instant = instant

    def now(self):
        return self._instant


class InvoiceService:
    def __init__(self, clock):
        self._clock = clock

    def due_date_label(self, invoice):
        today = self._clock.now().date()        # uma leitura por operação
        return "vencida" if invoice.due < today else "em dia"`,
          javascript: `const systemClock = { now: () => new Date() };
const fixedClock = (iso) => ({ now: () => new Date(iso) });

class InvoiceService {
  constructor(clock) {
    this.clock = clock;
  }

  dueDateLabel(invoice) {
    const today = this.clock.now(); // uma leitura por operação
    return invoice.due < today ? 'vencida' : 'em dia';
  }
}

const service = new InvoiceService(fixedClock('2026-01-31T23:59:59Z'));`,
          php: `<?php
interface Clock { public function now(): DateTimeImmutable; }

final class SystemClock implements Clock
{
    public function now(): DateTimeImmutable { return new DateTimeImmutable('now', new DateTimeZone('UTC')); }
}

final class FixedClock implements Clock
{
    public function __construct(private DateTimeImmutable $instant) {}
    public function now(): DateTimeImmutable { return $this->instant; }
}

final class InvoiceService
{
    public function __construct(private Clock $clock) {}

    public function dueDateLabel(Invoice $invoice): string
    {
        $today = $this->clock->now(); // uma leitura por operação
        return $invoice->due < $today ? 'vencida' : 'em dia';
    }
}`,
        },
      },
    ],
    keyTakeaways: [
      'Dependências apontam para dentro: domínio e casos de uso não importam frameworks.',
      'Um caso de uso representa uma intenção do usuário e recebe suas portas pelo construtor.',
      'Valide e converta tipos na borda com DTOs e mappers; o domínio só vê dados limpos.',
      'Relógio, geradores de ID e aleatoriedade são dependências: injete-as para ter testes determinísticos.',
      'Adaptadores traduzem exceções de negócio para o protocolo (HTTP 422, nack na fila, mensagem no CLI).',
    ],
  },
  exercises: [ex211, ex212, ex213],
};
