import { defineExercise } from '../../harness/build';
import type { Json, Step } from '../../harness/spec';
import type { Lesson } from '../../types/curriculum';

const LESSON = 'l3-1';
const PHASE = 'phase-3';

/* ------------------------------------------------------------------ */
/* 3.1.1 — Full table scan vs. índice hash composto e índice ordenado  */
/* ------------------------------------------------------------------ */

const CLIENTES: Json[] = [
  { id: 1, nome: 'Ana', uf: 'SP', cidade: 'Campinas', status: 'ativo', idade: 31 },
  { id: 2, nome: 'Bruno', uf: 'RJ', cidade: 'Niterói', status: 'ativo', idade: 45 },
  { id: 3, nome: 'Carla', uf: 'SP', cidade: 'São Paulo', status: 'inativo', idade: 28 },
  { id: 4, nome: 'Davi', uf: 'SP', cidade: 'Campinas', status: 'inativo', idade: 52 },
  { id: 5, nome: 'Elisa', uf: 'MG', cidade: 'Uberlândia', status: 'ativo', idade: 28 },
  { id: 6, nome: 'Fábio', uf: 'SP', cidade: 'Campinas', status: 'ativo', idade: 39 },
];

const tabelaClientes: Step[] = [
  { new: 'Table', as: 't' },
  ...CLIENTES.map((row): Step => ({ call: 't.insert', args: [row] })),
];

const C = CLIENTES as Record<string, Json>[];

const ex311 = defineExercise({
  id: 'ex-3-1-1',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Motor de índices: full scan vs. índice composto',
  difficulty: 'Intermediário',
  description: `A tela de clientes faz \`WHERE uf = ? AND cidade = ?\` em uma tabela com milhões de linhas e leva 9 segundos. Antes de criar índices às cegas no banco, você vai construir um **motor de consulta em memória** que mostra, para cada busca, **quantas linhas precisou examinar**.

Implemente a classe \`Table\`:

- \`insert(row)\` guarda uma cópia da linha e devolve o id interno (\`0\`, \`1\`, \`2\`…). Os índices existentes são atualizados.
- \`createIndex(name, columns)\` cria um **índice hash composto** sobre a lista de colunas (indexa as linhas que já existem e as futuras).
- \`createSortedIndex(name, column)\` cria um **índice ordenado** (como uma B-Tree) para buscas por intervalo.
- Nomes de índice são únicos entre os dois tipos; repetir → \`IndexExistsError\`.

**\`find(criteria)\`** — \`criteria\` é um objeto \`coluna → valor\` (igualdade; coluna ausente na linha vale \`null\`). Devolve \`{ rows, scanned, usedIndex }\`:
- Um índice hash só pode ser usado se **todas as suas colunas** estiverem em \`criteria\`. Entre os utilizáveis, escolha o de **mais colunas**; em empate, o criado primeiro.
- Com índice: \`scanned\` = tamanho do bucket encontrado; as demais condições filtram esse bucket.
- Sem índice: full scan, \`scanned\` = total de linhas, \`usedIndex\` = \`null\`.
- \`rows\` vem na ordem de inserção.

**\`range(column, min, max)\`** — intervalo **inclusivo**. Devolve \`{ rows, scanned, usedIndex }\` com as linhas ordenadas pelo valor da coluna e, em empate, pela ordem de inserção.
- Com índice ordenado na coluna: busca binária até o início do intervalo; \`scanned\` = quantidade de entradas dentro do intervalo.
- Sem índice: full scan (\`scanned\` = total de linhas). Linhas sem a coluna são ignoradas.`,
  examples: [
    {
      input: "t.find({ uf: 'SP', cidade: 'Campinas' })  // sem índice",
      output: "{ rows: [Ana, Davi, Fábio], scanned: 6, usedIndex: null }",
    },
    {
      input: "t.createIndex('idx_uf_cidade', ['uf', 'cidade']); t.find({ uf: 'SP', cidade: 'Campinas' })",
      output: "{ rows: [Ana, Davi, Fábio], scanned: 3, usedIndex: 'idx_uf_cidade' }",
      explanation: 'O índice leva direto ao bucket (SP, Campinas): só 3 linhas são examinadas.',
    },
  ],
  constraints: [
    'find com índice deve custar O(tamanho do bucket), não O(n).',
    'range com índice ordenado deve usar busca binária para achar o início do intervalo.',
  ],
  timeLimitMs: 4000,
  memoryLimitMb: 192,
  starterCode: {
    python: `class IndexExistsError(ValueError):
    pass


class Table:
    def __init__(self):
        self._rows = []

    def insert(self, row):
        raise NotImplementedError

    def create_index(self, name, columns):
        raise NotImplementedError

    def create_sorted_index(self, name, column):
        raise NotImplementedError

    def find(self, criteria):
        raise NotImplementedError

    def range(self, column, min_value, max_value):
        raise NotImplementedError
`,
    javascript: `class IndexExistsError extends Error {}

class Table {
  constructor() {
    this.rows = [];
  }

  insert(row) {}

  createIndex(name, columns) {}

  createSortedIndex(name, column) {}

  find(criteria) {}

  range(column, min, max) {}
}
`,
    php: `<?php

class IndexExistsError extends InvalidArgumentException {}

final class Table
{
    private array $rows = [];

    public function insert(array $row): int
    {
        throw new Exception('Não implementado');
    }

    public function createIndex(string $name, array $columns): void
    {
        throw new Exception('Não implementado');
    }

    public function createSortedIndex(string $name, string $column): void
    {
        throw new Exception('Não implementado');
    }

    public function find(array $criteria): array
    {
        throw new Exception('Não implementado');
    }

    public function range(string $column, int|float|string $min, int|float|string $max): array
    {
        throw new Exception('Não implementado');
    }
}
`,
  },
  officialSolutions: {
    python: `import bisect


class IndexExistsError(ValueError):
    pass


class Table:
    def __init__(self):
        self._rows = []
        self._hash = {}      # nome -> {"columns": [...], "buckets": {chave: [ids]}}
        self._sorted = {}    # nome -> {"column": c, "entries": [(valor, id)]}

    @staticmethod
    def _key(source, columns):
        return tuple(source.get(c) for c in columns)

    def insert(self, row):
        row_id = len(self._rows)
        self._rows.append(dict(row))
        for index in self._hash.values():
            index["buckets"].setdefault(self._key(row, index["columns"]), []).append(row_id)
        for index in self._sorted.values():
            if index["column"] in row:
                bisect.insort(index["entries"], (row[index["column"]], row_id))
        return row_id

    def _ensure_new(self, name):
        if name in self._hash or name in self._sorted:
            raise IndexExistsError(f"índice {name} já existe")

    def create_index(self, name, columns):
        self._ensure_new(name)
        buckets = {}
        for row_id, row in enumerate(self._rows):
            buckets.setdefault(self._key(row, columns), []).append(row_id)
        self._hash[name] = {"columns": list(columns), "buckets": buckets}

    def create_sorted_index(self, name, column):
        self._ensure_new(name)
        entries = sorted((row[column], row_id) for row_id, row in enumerate(self._rows) if column in row)
        self._sorted[name] = {"column": column, "entries": entries}

    def _matches(self, row, criteria):
        return all(row.get(column) == value for column, value in criteria.items())

    def find(self, criteria):
        best = None
        for name, index in self._hash.items():
            usable = all(column in criteria for column in index["columns"])
            if usable and (best is None or len(index["columns"]) > len(self._hash[best]["columns"])):
                best = name
        if best is None:
            candidates = list(range(len(self._rows)))
        else:
            index = self._hash[best]
            candidates = index["buckets"].get(self._key(criteria, index["columns"]), [])
        rows = [dict(self._rows[i]) for i in candidates if self._matches(self._rows[i], criteria)]
        return {"rows": rows, "scanned": len(candidates), "usedIndex": best}

    def range(self, column, min_value, max_value):
        for name, index in self._sorted.items():
            if index["column"] != column:
                continue
            entries = index["entries"]
            position = bisect.bisect_left(entries, (min_value, -1))
            ids = []
            while position < len(entries) and entries[position][0] <= max_value:
                ids.append(entries[position][1])
                position += 1
            return {"rows": [dict(self._rows[i]) for i in ids], "scanned": len(ids), "usedIndex": name}
        matches = sorted(
            (row[column], row_id)
            for row_id, row in enumerate(self._rows)
            if column in row and min_value <= row[column] <= max_value
        )
        return {
            "rows": [dict(self._rows[row_id]) for _, row_id in matches],
            "scanned": len(self._rows),
            "usedIndex": None,
        }
`,
    javascript: `class IndexExistsError extends Error {}

const valueOf = (source, column) => (source[column] === undefined ? null : source[column]);
const keyOf = (source, columns) => JSON.stringify(columns.map((c) => valueOf(source, c)));

function lowerBound(entries, value) {
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (entries[mid][0] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBound(entries, value) {
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (entries[mid][0] <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

class Table {
  #rows = [];
  #hash = new Map(); // nome -> { columns, buckets: Map<chave, ids[]> }
  #sorted = new Map(); // nome -> { column, entries: [valor, id][] }

  insert(row) {
    const id = this.#rows.length;
    this.#rows.push({ ...row });
    for (const index of this.#hash.values()) {
      const key = keyOf(row, index.columns);
      if (!index.buckets.has(key)) index.buckets.set(key, []);
      index.buckets.get(key).push(id);
    }
    for (const index of this.#sorted.values()) {
      if (index.column in row) {
        const value = row[index.column];
        index.entries.splice(upperBound(index.entries, value), 0, [value, id]);
      }
    }
    return id;
  }

  #ensureNew(name) {
    if (this.#hash.has(name) || this.#sorted.has(name)) throw new IndexExistsError('índice ' + name + ' já existe');
  }

  createIndex(name, columns) {
    this.#ensureNew(name);
    const buckets = new Map();
    this.#rows.forEach((row, id) => {
      const key = keyOf(row, columns);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(id);
    });
    this.#hash.set(name, { columns: [...columns], buckets });
  }

  createSortedIndex(name, column) {
    this.#ensureNew(name);
    const entries = [];
    this.#rows.forEach((row, id) => {
      if (column in row) entries.push([row[column], id]);
    });
    entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
    this.#sorted.set(name, { column, entries });
  }

  find(criteria) {
    let best = null;
    for (const [name, index] of this.#hash) {
      const usable = index.columns.every((c) => c in criteria);
      if (usable && (best === null || index.columns.length > this.#hash.get(best).columns.length)) best = name;
    }
    let candidates;
    if (best === null) {
      candidates = this.#rows.map((_, id) => id);
    } else {
      const index = this.#hash.get(best);
      candidates = index.buckets.get(keyOf(criteria, index.columns)) ?? [];
    }
    const matches = (row) => Object.keys(criteria).every((c) => valueOf(row, c) === criteria[c]);
    const rows = candidates.filter((id) => matches(this.#rows[id])).map((id) => ({ ...this.#rows[id] }));
    return { rows, scanned: candidates.length, usedIndex: best };
  }

  range(column, min, max) {
    for (const [name, index] of this.#sorted) {
      if (index.column !== column) continue;
      const ids = [];
      for (let i = lowerBound(index.entries, min); i < index.entries.length && index.entries[i][0] <= max; i++) {
        ids.push(index.entries[i][1]);
      }
      return { rows: ids.map((id) => ({ ...this.#rows[id] })), scanned: ids.length, usedIndex: name };
    }
    const matches = [];
    this.#rows.forEach((row, id) => {
      if (column in row && row[column] >= min && row[column] <= max) matches.push([row[column], id]);
    });
    matches.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
    return { rows: matches.map(([, id]) => ({ ...this.#rows[id] })), scanned: this.#rows.length, usedIndex: null };
  }
}
`,
    php: `<?php

class IndexExistsError extends InvalidArgumentException {}

final class Table
{
    private array $rows = [];
    /** @var array<string, array{columns: string[], buckets: array<string, int[]>}> */
    private array $hash = [];
    /** @var array<string, array{column: string, entries: array<int, array{0: mixed, 1: int}>}> */
    private array $sorted = [];

    private static function keyOf(array $source, array $columns): string
    {
        return json_encode(array_map(fn ($c) => $source[$c] ?? null, $columns));
    }

    private static function lowerBound(array $entries, mixed $value): int
    {
        $lo = 0;
        $hi = count($entries);
        while ($lo < $hi) {
            $mid = intdiv($lo + $hi, 2);
            if ($entries[$mid][0] < $value) {
                $lo = $mid + 1;
            } else {
                $hi = $mid;
            }
        }
        return $lo;
    }

    private static function upperBound(array $entries, mixed $value): int
    {
        $lo = 0;
        $hi = count($entries);
        while ($lo < $hi) {
            $mid = intdiv($lo + $hi, 2);
            if ($entries[$mid][0] <= $value) {
                $lo = $mid + 1;
            } else {
                $hi = $mid;
            }
        }
        return $lo;
    }

    public function insert(array $row): int
    {
        $id = count($this->rows);
        $this->rows[] = $row;
        foreach ($this->hash as &$index) {
            $index['buckets'][self::keyOf($row, $index['columns'])][] = $id;
        }
        unset($index);
        foreach ($this->sorted as &$index) {
            if (array_key_exists($index['column'], $row)) {
                $value = $row[$index['column']];
                array_splice($index['entries'], self::upperBound($index['entries'], $value), 0, [[$value, $id]]);
            }
        }
        unset($index);
        return $id;
    }

    private function ensureNew(string $name): void
    {
        if (isset($this->hash[$name]) || isset($this->sorted[$name])) {
            throw new IndexExistsError("índice {$name} já existe");
        }
    }

    public function createIndex(string $name, array $columns): void
    {
        $this->ensureNew($name);
        $buckets = [];
        foreach ($this->rows as $id => $row) {
            $buckets[self::keyOf($row, $columns)][] = $id;
        }
        $this->hash[$name] = ['columns' => array_values($columns), 'buckets' => $buckets];
    }

    public function createSortedIndex(string $name, string $column): void
    {
        $this->ensureNew($name);
        $entries = [];
        foreach ($this->rows as $id => $row) {
            if (array_key_exists($column, $row)) {
                $entries[] = [$row[$column], $id];
            }
        }
        usort($entries, fn ($a, $b) => [$a[0], $a[1]] <=> [$b[0], $b[1]]);
        $this->sorted[$name] = ['column' => $column, 'entries' => $entries];
    }

    public function find(array $criteria): array
    {
        $best = null;
        foreach ($this->hash as $name => $index) {
            $usable = true;
            foreach ($index['columns'] as $column) {
                if (!array_key_exists($column, $criteria)) {
                    $usable = false;
                    break;
                }
            }
            if ($usable && ($best === null || count($index['columns']) > count($this->hash[$best]['columns']))) {
                $best = $name;
            }
        }
        if ($best === null) {
            $candidates = array_keys($this->rows);
        } else {
            $index = $this->hash[$best];
            $candidates = $index['buckets'][self::keyOf($criteria, $index['columns'])] ?? [];
        }
        $rows = [];
        foreach ($candidates as $id) {
            $row = $this->rows[$id];
            $ok = true;
            foreach ($criteria as $column => $value) {
                if (($row[$column] ?? null) !== $value) {
                    $ok = false;
                    break;
                }
            }
            if ($ok) {
                $rows[] = $row;
            }
        }
        return ['rows' => $rows, 'scanned' => count($candidates), 'usedIndex' => $best];
    }

    public function range(string $column, int|float|string $min, int|float|string $max): array
    {
        foreach ($this->sorted as $name => $index) {
            if ($index['column'] !== $column) {
                continue;
            }
            $entries = $index['entries'];
            $rows = [];
            for ($i = self::lowerBound($entries, $min); $i < count($entries) && $entries[$i][0] <= $max; $i++) {
                $rows[] = $this->rows[$entries[$i][1]];
            }
            return ['rows' => $rows, 'scanned' => count($rows), 'usedIndex' => $name];
        }
        $matches = [];
        foreach ($this->rows as $id => $row) {
            if (array_key_exists($column, $row) && $row[$column] >= $min && $row[$column] <= $max) {
                $matches[] = [$row[$column], $id];
            }
        }
        usort($matches, fn ($a, $b) => [$a[0], $a[1]] <=> [$b[0], $b[1]]);
        return [
            'rows' => array_map(fn ($m) => $this->rows[$m[1]], $matches),
            'scanned' => count($this->rows),
            'usedIndex' => null,
        ];
    }
}
`,
  },
  solutionExplanation: `O índice hash composto é um mapa **chave → lista de ids**, onde a chave combina os valores das colunas indexadas (\`('SP', 'Campinas')\`). Encontrar o bucket custa O(1); depois só as linhas do bucket são examinadas. É por isso que um índice em \`(uf, cidade)\` não ajuda uma busca só por \`cidade\`: sem todos os valores da chave não há como calcular o hash (bancos com B-Tree relaxam isso para o **prefixo à esquerda** do índice).

O índice ordenado guarda pares \`(valor, id)\` em ordem. A busca binária acha o primeiro valor ≥ \`min\` em O(log n) e a leitura segue sequencialmente até passar de \`max\` — exatamente o que uma B-Tree faz com suas folhas encadeadas. Manter o índice atualizado a cada \`insert\` tem custo: é o preço de escrita que todo índice cobra em troca de leituras rápidas.

O campo \`scanned\` torna o custo visível, como o \`EXPLAIN\` de um banco real: a mesma consulta cai de 6 (ou 3000) linhas examinadas para apenas as do bucket.`,
  tests: [
    {
      name: 'Sem índice a busca faz full scan',
      hidden: false,
      steps: [
        ...tabelaClientes,
        { call: 't.find', args: [{ uf: 'SP', cidade: 'Campinas' }], expect: { rows: [C[0], C[3], C[5]], scanned: 6, usedIndex: null } },
      ],
    },
    {
      name: 'Índice composto reduz as linhas examinadas',
      hidden: false,
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_uf_cidade', ['uf', 'cidade']] },
        { call: 't.find', args: [{ uf: 'SP', cidade: 'Campinas' }], expect: { rows: [C[0], C[3], C[5]], scanned: 3, usedIndex: 'idx_uf_cidade' } },
      ],
    },
    {
      name: 'Busca por intervalo com índice ordenado',
      hidden: false,
      steps: [
        ...tabelaClientes,
        { call: 't.createSortedIndex', args: ['idx_idade', 'idade'] },
        { call: 't.range', args: ['idade', 28, 39], expect: { rows: [C[2], C[4], C[0], C[5]], scanned: 4, usedIndex: 'idx_idade' } },
      ],
    },
    {
      name: 'Índice acompanha novas inserções',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_uf_cidade', ['uf', 'cidade']] },
        { call: 't.insert', args: [{ id: 7, nome: 'Gil', uf: 'SP', cidade: 'Campinas', status: 'ativo', idade: 22 }], expect: 6 },
        {
          call: 't.find',
          args: [{ uf: 'SP', cidade: 'Campinas' }],
          expect: { rows: [C[0], C[3], C[5], { id: 7, nome: 'Gil', uf: 'SP', cidade: 'Campinas', status: 'ativo', idade: 22 }], scanned: 4, usedIndex: 'idx_uf_cidade' },
        },
      ],
    },
    {
      name: 'Critério parcial não usa índice composto',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_uf_cidade', ['uf', 'cidade']] },
        { call: 't.find', args: [{ cidade: 'Campinas' }], expect: { rows: [C[0], C[3], C[5]], scanned: 6, usedIndex: null } },
      ],
    },
    {
      name: 'Condições extras filtram o bucket',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_uf_cidade', ['uf', 'cidade']] },
        { call: 't.find', args: [{ uf: 'SP', cidade: 'Campinas', status: 'ativo' }], expect: { rows: [C[0], C[5]], scanned: 3, usedIndex: 'idx_uf_cidade' } },
      ],
    },
    {
      name: 'Escolhe o índice mais específico',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_uf', ['uf']] },
        { call: 't.createIndex', args: ['idx_uf_cidade', ['uf', 'cidade']] },
        { call: 't.find', args: [{ uf: 'SP', cidade: 'São Paulo' }], expect: { rows: [C[2]], scanned: 1, usedIndex: 'idx_uf_cidade' } },
        { call: 't.find', args: [{ uf: 'SP' }], expect: { rows: [C[0], C[2], C[3], C[5]], scanned: 4, usedIndex: 'idx_uf' } },
      ],
    },
    {
      name: 'Empate fica com o índice criado primeiro',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_status', ['status']] },
        { call: 't.createIndex', args: ['idx_uf', ['uf']] },
        { call: 't.find', args: [{ uf: 'SP', status: 'inativo' }], expect: { rows: [C[2], C[3]], scanned: 2, usedIndex: 'idx_status' } },
      ],
    },
    {
      name: 'Bucket inexistente não examina nada',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_uf_cidade', ['uf', 'cidade']] },
        { call: 't.find', args: [{ uf: 'AM', cidade: 'Manaus' }], expect: { rows: [], scanned: 0, usedIndex: 'idx_uf_cidade' } },
      ],
    },
    {
      name: 'Nomes de índice são únicos',
      steps: [
        ...tabelaClientes,
        { call: 't.createIndex', args: ['idx_a', ['uf']] },
        { call: 't.createIndex', args: ['idx_a', ['cidade']], throws: 'IndexExistsError' },
        { call: 't.createSortedIndex', args: ['idx_a', 'idade'], throws: 'IndexExistsError' },
        { call: 't.createSortedIndex', args: ['idx_b', 'idade'] },
        { call: 't.createIndex', args: ['idx_b', ['uf']], throws: 'IndexExistsError' },
      ],
    },
    {
      name: 'Intervalo sem índice faz full scan ordenado',
      steps: [
        ...tabelaClientes,
        { call: 't.range', args: ['idade', 40, 60], expect: { rows: [C[1], C[3]], scanned: 6, usedIndex: null } },
        { call: 't.range', args: ['idade', 28, 28], expect: { rows: [C[2], C[4]], scanned: 6, usedIndex: null } },
      ],
    },
    {
      name: 'Índice ordenado mantém empates e novas linhas',
      steps: [
        ...tabelaClientes,
        { call: 't.createSortedIndex', args: ['idx_idade', 'idade'] },
        { call: 't.insert', args: [{ id: 8, nome: 'Hugo', idade: 28 }] },
        { call: 't.insert', args: [{ id: 9, nome: 'Iara' }] },
        { call: 't.range', args: ['idade', 28, 28], expect: { rows: [C[2], C[4], { id: 8, nome: 'Hugo', idade: 28 }], scanned: 3, usedIndex: 'idx_idade' } },
        { call: 't.range', args: ['idade', 53, 90], expect: { rows: [], scanned: 0, usedIndex: 'idx_idade' } },
        { call: 't.range', args: ['idade', 0, 22], expect: { rows: [], scanned: 0, usedIndex: 'idx_idade' } },
      ],
    },
    {
      name: 'Critério vazio devolve tudo',
      steps: [
        { new: 'Table', as: 't' },
        { call: 't.insert', args: [{ a: 1 }], expect: 0 },
        { call: 't.insert', args: [{ a: 2 }], expect: 1 },
        { call: 't.find', args: [{}], expect: { rows: [{ a: 1 }, { a: 2 }], scanned: 2, usedIndex: null } },
        { call: 't.find', args: [{ b: null }], expect: { rows: [{ a: 1 }, { a: 2 }], scanned: 2, usedIndex: null } },
      ],
    },
    {
      name: 'Performance: busca exata em 3000 linhas',
      steps: [
        { new: 'Table', as: 't' },
        { call: 't.insert', args: [{ email: 'u{i}@exemplo.com', plano: 'basico' }], repeat: 3000 },
        { call: 't.find', args: [{ email: 'u2999@exemplo.com' }], expect: { rows: [{ email: 'u2999@exemplo.com', plano: 'basico' }], scanned: 3000, usedIndex: null } },
        { call: 't.createIndex', args: ['idx_email', ['email']] },
        { call: 't.find', args: [{ email: 'u2999@exemplo.com' }], expect: { rows: [{ email: 'u2999@exemplo.com', plano: 'basico' }], scanned: 1, usedIndex: 'idx_email' } },
      ],
    },
    {
      name: 'Performance: intervalo em 3000 linhas',
      steps: [
        { new: 'Table', as: 't' },
        { call: 't.createSortedIndex', args: ['idx_score', 'score'] },
        { call: 't.insert', args: [{ score: '$i' }], repeat: 3000 },
        {
          call: 't.range',
          args: ['score', 1500, 1503],
          expect: { rows: [{ score: 1500 }, { score: 1501 }, { score: 1502 }, { score: 1503 }], scanned: 4, usedIndex: 'idx_score' },
        },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 3.1.2 — Cache LRU com TTL                                           */
/* ------------------------------------------------------------------ */

const ex312 = defineExercise({
  id: 'ex-3-1-2',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 2,
  title: 'Cache LRU com TTL (simulador de Redis)',
  difficulty: 'Intermediário',
  description: `A API de catálogo consulta o banco a cada requisição e cai em toda promoção. A solução é um cache na frente, com **capacidade limitada**, política **LRU** (Least Recently Used) e **expiração por tempo**, como o Redis com \`maxmemory-policy allkeys-lru\`.

Implemente \`LRUCache(capacity)\` (capacidade inteira ≥ 1, senão \`InvalidCapacityError\`). O tempo é **injetado** em milissegundos (\`now\`) para os testes serem determinísticos.

- \`set(key, value, ttlMs, now)\` — grava e marca como **mais recente**. \`ttlMs = null\` significa sem expiração; senão deve ser inteiro > 0 (\`InvalidTtlError\`). A entrada expira quando \`now >= instanteDaGravação + ttlMs\`. Regravar uma chave existente troca valor e TTL, sem despejar ninguém.
- Ao inserir uma chave **nova** com o cache cheio, remova a entrada **menos recentemente usada**. Se essa entrada já estava expirada, conte como expiração; senão, como despejo (\`eviction\`).
- \`get(key, now)\` — devolve o valor e marca como mais recente (hit), ou \`null\` (miss). Encontrar uma entrada expirada a remove, conta uma expiração e um miss.
- \`delete(key)\` → \`true\` se removeu.
- \`ttl(key, now)\` → milissegundos restantes; \`-1\` se não expira; \`-2\` se não existe ou expirou (a entrada expirada é removida e conta como expiração). Não altera a recência.
- \`size(now)\` e \`keys(now)\` removem as expiradas (contando expirações); \`keys\` lista da **mais recente para a menos recente**.
- \`stats()\` → \`{ hits, misses, evictions, expirations }\`.

\`get\` e \`set\` devem ser **O(1)**.`,
  examples: [
    {
      input: "c = LRUCache(2); c.set('a', 1, null, 0); c.set('b', 2, null, 0); c.get('a', 0); c.set('c', 3, null, 0)",
      output: "c.keys(0) → ['c', 'a']",
      explanation: "'b' era o menos usado recentemente e foi despejado.",
    },
    { input: "c.set('s', 'x', 1000, 0); c.get('s', 999); c.get('s', 1000)", output: "'x', depois null (expirou)" },
  ],
  constraints: ['get e set em O(1) (estrutura de hash + ordem de uso).', 'Chaves são strings não numéricas.'],
  timeLimitMs: 4000,
  memoryLimitMb: 192,
  starterCode: {
    python: `class InvalidCapacityError(ValueError):
    pass


class InvalidTtlError(ValueError):
    pass


class LRUCache:
    def __init__(self, capacity):
        raise NotImplementedError

    def set(self, key, value, ttl_ms, now):
        raise NotImplementedError

    def get(self, key, now):
        raise NotImplementedError

    def delete(self, key):
        raise NotImplementedError

    def ttl(self, key, now):
        raise NotImplementedError

    def size(self, now):
        raise NotImplementedError

    def keys(self, now):
        raise NotImplementedError

    def stats(self):
        raise NotImplementedError
`,
    javascript: `class InvalidCapacityError extends Error {}
class InvalidTtlError extends Error {}

class LRUCache {
  constructor(capacity) {}

  set(key, value, ttlMs, now) {}

  get(key, now) {}

  delete(key) {}

  ttl(key, now) {}

  size(now) {}

  keys(now) {}

  stats() {}
}
`,
    php: `<?php

class InvalidCapacityError extends InvalidArgumentException {}
class InvalidTtlError extends InvalidArgumentException {}

final class LRUCache
{
    public function __construct(int|float $capacity)
    {
        throw new Exception('Não implementado');
    }

    public function set(string $key, mixed $value, int|float|null $ttlMs, int $now): void
    {
        throw new Exception('Não implementado');
    }

    public function get(string $key, int $now): mixed
    {
        throw new Exception('Não implementado');
    }

    public function delete(string $key): bool
    {
        throw new Exception('Não implementado');
    }

    public function ttl(string $key, int $now): int
    {
        throw new Exception('Não implementado');
    }

    public function size(int $now): int
    {
        throw new Exception('Não implementado');
    }

    public function keys(int $now): array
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
    python: `from collections import OrderedDict


class InvalidCapacityError(ValueError):
    pass


class InvalidTtlError(ValueError):
    pass


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


class LRUCache:
    def __init__(self, capacity):
        if not _is_int(capacity) or capacity < 1:
            raise InvalidCapacityError("capacidade deve ser um inteiro >= 1")
        self._capacity = capacity
        self._entries = OrderedDict()   # chave -> (valor, expira_em); fim = mais recente
        self._stats = {"hits": 0, "misses": 0, "evictions": 0, "expirations": 0}

    def _expired(self, key, now):
        expires_at = self._entries[key][1]
        if expires_at is not None and now >= expires_at:
            del self._entries[key]
            self._stats["expirations"] += 1
            return True
        return False

    def set(self, key, value, ttl_ms, now):
        if ttl_ms is not None and (not _is_int(ttl_ms) or ttl_ms <= 0):
            raise InvalidTtlError("ttl deve ser inteiro positivo ou null")
        expires_at = None if ttl_ms is None else now + ttl_ms
        if key in self._entries:
            self._entries[key] = (value, expires_at)
            self._entries.move_to_end(key)
            return
        if len(self._entries) >= self._capacity:
            oldest = next(iter(self._entries))
            if not self._expired(oldest, now):
                del self._entries[oldest]
                self._stats["evictions"] += 1
        self._entries[key] = (value, expires_at)

    def get(self, key, now):
        if key not in self._entries or self._expired(key, now):
            self._stats["misses"] += 1
            return None
        self._entries.move_to_end(key)
        self._stats["hits"] += 1
        return self._entries[key][0]

    def delete(self, key):
        return self._entries.pop(key, None) is not None

    def ttl(self, key, now):
        if key not in self._entries or self._expired(key, now):
            return -2
        expires_at = self._entries[key][1]
        return -1 if expires_at is None else expires_at - now

    def _purge(self, now):
        for key in list(self._entries):
            self._expired(key, now)

    def size(self, now):
        self._purge(now)
        return len(self._entries)

    def keys(self, now):
        self._purge(now)
        return list(reversed(self._entries))

    def stats(self):
        return dict(self._stats)
`,
    javascript: `class InvalidCapacityError extends Error {}
class InvalidTtlError extends Error {}

class LRUCache {
  #capacity;
  #entries = new Map(); // chave -> { value, expiresAt }; ordem de inserção = ordem de uso
  #stats = { hits: 0, misses: 0, evictions: 0, expirations: 0 };

  constructor(capacity) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new InvalidCapacityError('capacidade deve ser um inteiro >= 1');
    this.#capacity = capacity;
  }

  #expired(key, now) {
    const { expiresAt } = this.#entries.get(key);
    if (expiresAt !== null && now >= expiresAt) {
      this.#entries.delete(key);
      this.#stats.expirations++;
      return true;
    }
    return false;
  }

  set(key, value, ttlMs, now) {
    if (ttlMs !== null && ttlMs !== undefined && (!Number.isInteger(ttlMs) || ttlMs <= 0)) {
      throw new InvalidTtlError('ttl deve ser inteiro positivo ou null');
    }
    const expiresAt = ttlMs === null || ttlMs === undefined ? null : now + ttlMs;
    if (this.#entries.has(key)) {
      this.#entries.delete(key);
      this.#entries.set(key, { value, expiresAt });
      return;
    }
    if (this.#entries.size >= this.#capacity) {
      const oldest = this.#entries.keys().next().value;
      if (!this.#expired(oldest, now)) {
        this.#entries.delete(oldest);
        this.#stats.evictions++;
      }
    }
    this.#entries.set(key, { value, expiresAt });
  }

  get(key, now) {
    if (!this.#entries.has(key) || this.#expired(key, now)) {
      this.#stats.misses++;
      return null;
    }
    const entry = this.#entries.get(key);
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    this.#stats.hits++;
    return entry.value;
  }

  delete(key) {
    return this.#entries.delete(key);
  }

  ttl(key, now) {
    if (!this.#entries.has(key) || this.#expired(key, now)) return -2;
    const { expiresAt } = this.#entries.get(key);
    return expiresAt === null ? -1 : expiresAt - now;
  }

  #purge(now) {
    for (const key of [...this.#entries.keys()]) this.#expired(key, now);
  }

  size(now) {
    this.#purge(now);
    return this.#entries.size;
  }

  keys(now) {
    this.#purge(now);
    return [...this.#entries.keys()].reverse();
  }

  stats() {
    return { ...this.#stats };
  }
}
`,
    php: `<?php

class InvalidCapacityError extends InvalidArgumentException {}
class InvalidTtlError extends InvalidArgumentException {}

final class LRUCache
{
    private int $capacity;
    /** @var array<string, array{value: mixed, expiresAt: ?int}> ordem do array = ordem de uso */
    private array $entries = [];
    private array $stats = ['hits' => 0, 'misses' => 0, 'evictions' => 0, 'expirations' => 0];

    public function __construct(int|float $capacity)
    {
        if (!is_int($capacity) || $capacity < 1) {
            throw new InvalidCapacityError('capacidade deve ser um inteiro >= 1');
        }
        $this->capacity = $capacity;
    }

    private function expired(string $key, int $now): bool
    {
        $expiresAt = $this->entries[$key]['expiresAt'];
        if ($expiresAt !== null && $now >= $expiresAt) {
            unset($this->entries[$key]);
            $this->stats['expirations']++;
            return true;
        }
        return false;
    }

    public function set(string $key, mixed $value, int|float|null $ttlMs, int $now): void
    {
        if ($ttlMs !== null && (!is_int($ttlMs) || $ttlMs <= 0)) {
            throw new InvalidTtlError('ttl deve ser inteiro positivo ou null');
        }
        $expiresAt = $ttlMs === null ? null : $now + $ttlMs;
        if (array_key_exists($key, $this->entries)) {
            unset($this->entries[$key]);
            $this->entries[$key] = ['value' => $value, 'expiresAt' => $expiresAt];
            return;
        }
        if (count($this->entries) >= $this->capacity) {
            $oldest = (string) array_key_first($this->entries);
            if (!$this->expired($oldest, $now)) {
                unset($this->entries[$oldest]);
                $this->stats['evictions']++;
            }
        }
        $this->entries[$key] = ['value' => $value, 'expiresAt' => $expiresAt];
    }

    public function get(string $key, int $now): mixed
    {
        if (!array_key_exists($key, $this->entries) || $this->expired($key, $now)) {
            $this->stats['misses']++;
            return null;
        }
        $entry = $this->entries[$key];
        unset($this->entries[$key]);
        $this->entries[$key] = $entry;
        $this->stats['hits']++;
        return $entry['value'];
    }

    public function delete(string $key): bool
    {
        if (!array_key_exists($key, $this->entries)) {
            return false;
        }
        unset($this->entries[$key]);
        return true;
    }

    public function ttl(string $key, int $now): int
    {
        if (!array_key_exists($key, $this->entries) || $this->expired($key, $now)) {
            return -2;
        }
        $expiresAt = $this->entries[$key]['expiresAt'];
        return $expiresAt === null ? -1 : $expiresAt - $now;
    }

    private function purge(int $now): void
    {
        foreach (array_keys($this->entries) as $key) {
            $this->expired((string) $key, $now);
        }
    }

    public function size(int $now): int
    {
        $this->purge($now);
        return count($this->entries);
    }

    public function keys(int $now): array
    {
        $this->purge($now);
        return array_reverse(array_map('strval', array_keys($this->entries)));
    }

    public function stats(): array
    {
        return $this->stats;
    }
}
`,
  },
  solutionExplanation: `O truque do LRU em O(1) é combinar **hash** (achar a chave em O(1)) com **ordem de uso** (saber quem é o menos recente em O(1)). Em Python, \`OrderedDict\` tem \`move_to_end\` e acesso ao primeiro item; em JavaScript, \`Map\` preserva a ordem de inserção, então "apagar e inserir de novo" move a chave para o fim; em PHP, arrays associativos também preservam ordem e \`array_key_first\` dá o mais antigo. Em linguagens sem essa estrutura pronta, a implementação clássica é um mapa apontando para nós de uma **lista duplamente encadeada**.

A expiração é **preguiçosa** (lazy), como no Redis: ninguém varre o cache a cada milissegundo; a entrada é removida quando alguém a toca (\`get\`, \`ttl\`) ou quando uma inspeção completa é pedida (\`size\`, \`keys\`). Ao precisar de espaço, a entrada mais antiga sai; se ela já estava vencida, isso é uma expiração e não um despejo — a distinção importa porque muitos despejos indicam cache pequeno demais, enquanto muitas expirações indicam TTL curto.

\`ttl\` segue a convenção do Redis (\`-1\` sem expiração, \`-2\` inexistente), e \`stats\` expõe a taxa de acerto, a métrica que diz se o cache está realmente ajudando.`,
  tests: [
    {
      name: 'Grava e lê valores',
      hidden: false,
      steps: [
        { new: 'LRUCache', args: [3], as: 'c' },
        { call: 'c.set', args: ['produto:1', { nome: 'Teclado', preco: 25000 }, null, 0] },
        { call: 'c.get', args: ['produto:1', 10], expect: { nome: 'Teclado', preco: 25000 } },
        { call: 'c.get', args: ['produto:2', 10], expect: null },
      ],
    },
    {
      name: 'Despeja o menos usado recentemente',
      hidden: false,
      steps: [
        { new: 'LRUCache', args: [2], as: 'c' },
        { call: 'c.set', args: ['a', 1, null, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.get', args: ['a', 0], expect: 1 },
        { call: 'c.set', args: ['c', 3, null, 0] },
        { call: 'c.get', args: ['b', 0], expect: null },
        { call: 'c.keys', args: [0], expect: ['c', 'a'] },
      ],
    },
    {
      name: 'TTL expira no instante exato',
      hidden: false,
      steps: [
        { new: 'LRUCache', args: [2], as: 'c' },
        { call: 'c.set', args: ['sessao', 'x', 1000, 0] },
        { call: 'c.get', args: ['sessao', 999], expect: 'x' },
        { call: 'c.get', args: ['sessao', 1000], expect: null },
      ],
    },
    {
      name: 'Estatísticas de hits, misses, despejos e expirações',
      steps: [
        { new: 'LRUCache', args: [2], as: 'c' },
        { call: 'c.set', args: ['a', 1, 100, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.get', args: ['a', 50], expect: 1 },
        { call: 'c.get', args: ['x', 50], expect: null },
        { call: 'c.get', args: ['a', 150], expect: null },
        { call: 'c.set', args: ['c', 3, null, 150] },
        { call: 'c.set', args: ['d', 4, null, 150] },
        { call: 'c.stats', expect: { hits: 1, misses: 2, evictions: 1, expirations: 1 } },
        { call: 'c.keys', args: [150], expect: ['d', 'c'] },
      ],
    },
    {
      name: 'Regravar chave existente não despeja',
      steps: [
        { new: 'LRUCache', args: [2], as: 'c' },
        { call: 'c.set', args: ['a', 1, null, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.set', args: ['a', 10, null, 0] },
        { call: 'c.keys', args: [0], expect: ['a', 'b'] },
        { call: 'c.set', args: ['c', 3, null, 0] },
        { call: 'c.keys', args: [0], expect: ['c', 'a'] },
        { call: 'c.get', args: ['a', 0], expect: 10 },
        { call: 'c.stats', expect: { hits: 1, misses: 0, evictions: 1, expirations: 0 } },
      ],
    },
    {
      name: 'Regravar troca o TTL',
      steps: [
        { new: 'LRUCache', args: [2], as: 'c' },
        { call: 'c.set', args: ['a', 1, 100, 0] },
        { call: 'c.set', args: ['a', 2, null, 50] },
        { call: 'c.ttl', args: ['a', 10000], expect: -1 },
        { call: 'c.get', args: ['a', 10000], expect: 2 },
        { call: 'c.set', args: ['a', 3, 500, 10000] },
        { call: 'c.ttl', args: ['a', 10100], expect: 400 },
      ],
    },
    {
      name: 'ttl segue a convenção do Redis',
      steps: [
        { new: 'LRUCache', args: [3], as: 'c' },
        { call: 'c.set', args: ['k', 'v', 5000, 1000] },
        { call: 'c.ttl', args: ['k', 2500], expect: 3500 },
        { call: 'c.ttl', args: ['nada', 2500], expect: -2 },
        { call: 'c.ttl', args: ['k', 6000], expect: -2 },
        { call: 'c.stats', expect: { hits: 0, misses: 0, evictions: 0, expirations: 1 } },
      ],
    },
    {
      name: 'Entrada mais antiga expirada conta como expiração',
      steps: [
        { new: 'LRUCache', args: [2], as: 'c' },
        { call: 'c.set', args: ['a', 1, 100, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.set', args: ['c', 3, null, 200] },
        { call: 'c.keys', args: [200], expect: ['c', 'b'] },
        { call: 'c.stats', expect: { hits: 0, misses: 0, evictions: 0, expirations: 1 } },
      ],
    },
    {
      name: 'delete e size',
      steps: [
        { new: 'LRUCache', args: [5], as: 'c' },
        { call: 'c.set', args: ['a', 1, null, 0] },
        { call: 'c.set', args: ['b', 2, 10, 0] },
        { call: 'c.set', args: ['c', 3, null, 0] },
        { call: 'c.delete', args: ['a'], expect: true },
        { call: 'c.delete', args: ['a'], expect: false },
        { call: 'c.size', args: [5], expect: 2 },
        { call: 'c.size', args: [10], expect: 1 },
        { call: 'c.stats', expect: { hits: 0, misses: 0, evictions: 0, expirations: 1 } },
      ],
    },
    {
      name: 'keys reflete a ordem de uso',
      steps: [
        { new: 'LRUCache', args: [4], as: 'c' },
        { call: 'c.set', args: ['a', 1, null, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.set', args: ['c', 3, null, 0] },
        { call: 'c.get', args: ['a', 1] },
        { call: 'c.get', args: ['b', 2] },
        { call: 'c.keys', args: [3], expect: ['b', 'a', 'c'] },
        { call: 'c.ttl', args: ['c', 3], expect: -1 },
        { call: 'c.keys', args: [3], expect: ['b', 'a', 'c'] },
      ],
    },
    {
      name: 'Parâmetros inválidos',
      steps: [
        { new: 'LRUCache', args: [0], as: 'x', throws: 'InvalidCapacityError' },
        { new: 'LRUCache', args: [1.5], as: 'y', throws: 'InvalidCapacityError' },
        { new: 'LRUCache', args: [1], as: 'c' },
        { call: 'c.set', args: ['a', 1, 0, 0], throws: 'InvalidTtlError' },
        { call: 'c.set', args: ['a', 1, -5, 0], throws: 'InvalidTtlError' },
        { call: 'c.size', args: [0], expect: 0 },
      ],
    },
    {
      name: 'Leitura de entrada expirada a remove',
      steps: [
        { new: 'LRUCache', args: [3], as: 'c' },
        { call: 'c.set', args: ['a', 1, 10, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.get', args: ['a', 10], expect: null },
        { call: 'c.get', args: ['a', 11], expect: null },
        { call: 'c.stats', expect: { hits: 0, misses: 2, evictions: 0, expirations: 1 } },
        { call: 'c.keys', args: [11], expect: ['b'] },
      ],
    },
    {
      name: 'Capacidade 1',
      steps: [
        { new: 'LRUCache', args: [1], as: 'c' },
        { call: 'c.set', args: ['a', 1, null, 0] },
        { call: 'c.set', args: ['b', 2, null, 0] },
        { call: 'c.get', args: ['a', 0], expect: null },
        { call: 'c.get', args: ['b', 0], expect: 2 },
        { call: 'c.keys', args: [0], expect: ['b'] },
      ],
    },
    {
      name: 'Performance: 5000 gravações com capacidade 100',
      steps: [
        { new: 'LRUCache', args: [100], as: 'c' },
        { call: 'c.set', args: ['chave-{i}', '$i', null, '$i'], repeat: 5000 },
        { call: 'c.get', args: ['chave-{i}', 5000], expect: null, repeat: 50 },
        { call: 'c.get', args: ['chave-4999', 5000], expect: 4999 },
        { call: 'c.size', args: [5000], expect: 100 },
        { call: 'c.stats', expect: { hits: 1, misses: 50, evictions: 4900, expirations: 0 } },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* 3.1.3 — Controle de concorrência otimista                           */
/* ------------------------------------------------------------------ */

const store: Step[] = [
  { new: 'VersionedStore', as: 's' },
  { call: 's.create', args: ['conta-1', { titular: 'Ana', saldo: 1000, limite: 500 }] },
];

const ex313 = defineExercise({
  id: 'ex-3-1-3',
  lessonId: LESSON,
  phaseId: PHASE,
  order: 3,
  title: 'Controle de concorrência otimista (version)',
  difficulty: 'Avançado',
  description: `Dois atendentes abrem o mesmo cadastro ao mesmo tempo. O primeiro aumenta o limite, o segundo corrige o endereço e salva por último — e o aumento de limite **some**. Esse é o clássico **lost update**.

Implemente \`VersionedStore\`, um repositório com **controle de concorrência otimista**: cada registro tem um número \`version\`, e toda escrita informa a versão que o cliente leu. Se alguém escreveu antes, a escrita é rejeitada.

- \`create(id, data)\` → \`{ id, version: 1, data }\`. Id existente → \`RecordExistsError\`.
- \`read(id)\` → \`{ id, version, data }\` (cópia). Inexistente → \`RecordNotFoundError\`.
- \`update(id, expectedVersion, changes)\` → mescla \`changes\` em \`data\` (**rasa**: cada chave de \`changes\` substitui a chave inteira), incrementa \`version\` e devolve o registro.
  - Inexistente → \`RecordNotFoundError\`.
  - \`expectedVersion\` diferente da atual → \`ConcurrencyConflictError\` e **nada muda**.
- \`delete(id, expectedVersion)\` — mesma verificação de versão; remove o registro e seu histórico.
- \`history(id)\` → \`[{ version, data }]\` de todas as versões, da 1 até a atual.
- \`stats()\` → \`{ writes, conflicts }\`: escritas aceitas (create, update, delete) e rejeitadas por conflito.

É o mesmo que um banco faz com \`UPDATE contas SET ..., version = version + 1 WHERE id = ? AND version = ?\` e verificando se 1 linha foi afetada.`,
  examples: [
    {
      input: "a = s.read('c1'); b = s.read('c1'); s.update('c1', a.version, { limite: 800 }); s.update('c1', b.version, { cidade: 'Recife' })",
      output: 'A segunda escrita lança ConcurrencyConflictError',
      explanation: 'O cliente B leu a versão 1, mas o registro já está na versão 2: ele precisa reler e reaplicar a mudança.',
    },
  ],
  constraints: ['Uma escrita rejeitada não pode alterar dados, versão nem histórico.', 'Leituras devolvem cópias.'],
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  starterCode: {
    python: `class RecordExistsError(Exception):
    pass


class RecordNotFoundError(LookupError):
    pass


class ConcurrencyConflictError(Exception):
    pass


class VersionedStore:
    def __init__(self):
        raise NotImplementedError

    def create(self, record_id, data):
        raise NotImplementedError

    def read(self, record_id):
        raise NotImplementedError

    def update(self, record_id, expected_version, changes):
        raise NotImplementedError

    def delete(self, record_id, expected_version):
        raise NotImplementedError

    def history(self, record_id):
        raise NotImplementedError

    def stats(self):
        raise NotImplementedError
`,
    javascript: `class RecordExistsError extends Error {}
class RecordNotFoundError extends Error {}
class ConcurrencyConflictError extends Error {}

class VersionedStore {
  create(id, data) {}

  read(id) {}

  update(id, expectedVersion, changes) {}

  delete(id, expectedVersion) {}

  history(id) {}

  stats() {}
}
`,
    php: `<?php

class RecordExistsError extends RuntimeException {}
class RecordNotFoundError extends OutOfBoundsException {}
class ConcurrencyConflictError extends RuntimeException {}

final class VersionedStore
{
    public function create(string $id, array $data): array
    {
        throw new Exception('Não implementado');
    }

    public function read(string $id): array
    {
        throw new Exception('Não implementado');
    }

    public function update(string $id, int $expectedVersion, array $changes): array
    {
        throw new Exception('Não implementado');
    }

    public function delete(string $id, int $expectedVersion): void
    {
        throw new Exception('Não implementado');
    }

    public function history(string $id): array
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


class RecordExistsError(Exception):
    pass


class RecordNotFoundError(LookupError):
    pass


class ConcurrencyConflictError(Exception):
    pass


class VersionedStore:
    def __init__(self):
        self._records = {}    # id -> lista de versões [{"version", "data"}]
        self._stats = {"writes": 0, "conflicts": 0}

    def _versions(self, record_id):
        if record_id not in self._records:
            raise RecordNotFoundError(f"registro {record_id} não existe")
        return self._records[record_id]

    def _check(self, record_id, expected_version):
        versions = self._versions(record_id)
        current = versions[-1]["version"]
        if expected_version != current:
            self._stats["conflicts"] += 1
            raise ConcurrencyConflictError(
                f"{record_id}: esperava versão {expected_version}, mas a atual é {current}"
            )
        return versions

    @staticmethod
    def _view(record_id, snapshot):
        return {"id": record_id, "version": snapshot["version"], "data": copy.deepcopy(snapshot["data"])}

    def create(self, record_id, data):
        if record_id in self._records:
            raise RecordExistsError(f"registro {record_id} já existe")
        snapshot = {"version": 1, "data": copy.deepcopy(data)}
        self._records[record_id] = [snapshot]
        self._stats["writes"] += 1
        return self._view(record_id, snapshot)

    def read(self, record_id):
        return self._view(record_id, self._versions(record_id)[-1])

    def update(self, record_id, expected_version, changes):
        versions = self._check(record_id, expected_version)
        current = versions[-1]
        data = {**copy.deepcopy(current["data"]), **copy.deepcopy(changes)}
        snapshot = {"version": current["version"] + 1, "data": data}
        versions.append(snapshot)
        self._stats["writes"] += 1
        return self._view(record_id, snapshot)

    def delete(self, record_id, expected_version):
        self._check(record_id, expected_version)
        del self._records[record_id]
        self._stats["writes"] += 1

    def history(self, record_id):
        return [copy.deepcopy(snapshot) for snapshot in self._versions(record_id)]

    def stats(self):
        return dict(self._stats)
`,
    javascript: `class RecordExistsError extends Error {}
class RecordNotFoundError extends Error {}
class ConcurrencyConflictError extends Error {}

const clone = (value) => structuredClone(value);

class VersionedStore {
  #records = new Map(); // id -> [{ version, data }]
  #stats = { writes: 0, conflicts: 0 };

  #versions(id) {
    const versions = this.#records.get(id);
    if (!versions) throw new RecordNotFoundError('registro ' + id + ' não existe');
    return versions;
  }

  #check(id, expectedVersion) {
    const versions = this.#versions(id);
    const current = versions[versions.length - 1].version;
    if (expectedVersion !== current) {
      this.#stats.conflicts++;
      throw new ConcurrencyConflictError(id + ': esperava versão ' + expectedVersion + ', mas a atual é ' + current);
    }
    return versions;
  }

  #view(id, snapshot) {
    return { id, version: snapshot.version, data: clone(snapshot.data) };
  }

  create(id, data) {
    if (this.#records.has(id)) throw new RecordExistsError('registro ' + id + ' já existe');
    const snapshot = { version: 1, data: clone(data) };
    this.#records.set(id, [snapshot]);
    this.#stats.writes++;
    return this.#view(id, snapshot);
  }

  read(id) {
    const versions = this.#versions(id);
    return this.#view(id, versions[versions.length - 1]);
  }

  update(id, expectedVersion, changes) {
    const versions = this.#check(id, expectedVersion);
    const current = versions[versions.length - 1];
    const snapshot = { version: current.version + 1, data: { ...clone(current.data), ...clone(changes) } };
    versions.push(snapshot);
    this.#stats.writes++;
    return this.#view(id, snapshot);
  }

  delete(id, expectedVersion) {
    this.#check(id, expectedVersion);
    this.#records.delete(id);
    this.#stats.writes++;
  }

  history(id) {
    return this.#versions(id).map(clone);
  }

  stats() {
    return { ...this.#stats };
  }
}
`,
    php: `<?php

class RecordExistsError extends RuntimeException {}
class RecordNotFoundError extends OutOfBoundsException {}
class ConcurrencyConflictError extends RuntimeException {}

final class VersionedStore
{
    /** @var array<string, array<int, array{version: int, data: array}>> */
    private array $records = [];
    private array $stats = ['writes' => 0, 'conflicts' => 0];

    private function versions(string $id): array
    {
        if (!array_key_exists($id, $this->records)) {
            throw new RecordNotFoundError("registro {$id} não existe");
        }
        return $this->records[$id];
    }

    private function check(string $id, int $expectedVersion): array
    {
        $versions = $this->versions($id);
        $current = end($versions)['version'];
        if ($expectedVersion !== $current) {
            $this->stats['conflicts']++;
            throw new ConcurrencyConflictError("{$id}: esperava versão {$expectedVersion}, mas a atual é {$current}");
        }
        return $versions;
    }

    private static function view(string $id, array $snapshot): array
    {
        return ['id' => $id, 'version' => $snapshot['version'], 'data' => $snapshot['data']];
    }

    public function create(string $id, array $data): array
    {
        if (array_key_exists($id, $this->records)) {
            throw new RecordExistsError("registro {$id} já existe");
        }
        $snapshot = ['version' => 1, 'data' => $data];
        $this->records[$id] = [$snapshot];
        $this->stats['writes']++;
        return self::view($id, $snapshot);
    }

    public function read(string $id): array
    {
        $versions = $this->versions($id);
        return self::view($id, end($versions));
    }

    public function update(string $id, int $expectedVersion, array $changes): array
    {
        $versions = $this->check($id, $expectedVersion);
        $current = end($versions);
        $snapshot = ['version' => $current['version'] + 1, 'data' => array_merge($current['data'], $changes)];
        $this->records[$id][] = $snapshot;
        $this->stats['writes']++;
        return self::view($id, $snapshot);
    }

    public function delete(string $id, int $expectedVersion): void
    {
        $this->check($id, $expectedVersion);
        unset($this->records[$id]);
        $this->stats['writes']++;
    }

    public function history(string $id): array
    {
        return $this->versions($id);
    }

    public function stats(): array
    {
        return $this->stats;
    }
}
`,
  },
  solutionExplanation: `O controle otimista parte de uma aposta: conflitos são raros, então ninguém precisa travar o registro enquanto o usuário pensa. Em vez disso, cada escrita prova que partiu da versão mais recente. Se a versão informada não é a atual, alguém escreveu no meio do caminho e a escrita é rejeitada **antes** de qualquer alteração — o cliente relê, reaplica a mudança e tenta de novo.

A verificação e a escrita acontecem juntas (no banco, na mesma instrução \`UPDATE ... WHERE version = ?\`), o que torna a operação atômica. Guardar cada versão em \`history\` dá auditoria de graça e mostra por que versões são monotônicas: elas contam escritas aceitas.

As leituras devolvem **cópias** (em PHP, arrays já são copiados por valor) para que um cliente não altere o estado guardado sem passar pela verificação de versão. O controle **pessimista** (\`SELECT ... FOR UPDATE\`) é a alternativa quando conflitos são frequentes, como em reservas de assento.`,
  tests: [
    {
      name: 'Cria na versão 1 e lê',
      hidden: false,
      steps: [
        ...store,
        { call: 's.read', args: ['conta-1'], expect: { id: 'conta-1', version: 1, data: { titular: 'Ana', saldo: 1000, limite: 500 } } },
      ],
    },
    {
      name: 'Atualização com a versão correta',
      hidden: false,
      steps: [
        ...store,
        { call: 's.update', args: ['conta-1', 1, { limite: 800 }], expect: { id: 'conta-1', version: 2, data: { titular: 'Ana', saldo: 1000, limite: 800 } } },
      ],
    },
    {
      name: 'Lost update é impedido',
      hidden: false,
      steps: [
        ...store,
        { call: 's.read', args: ['conta-1'], as: 'a' },
        { call: 's.read', args: ['conta-1'], as: 'b' },
        { call: 's.update', args: ['conta-1', 1, { limite: 800 }] },
        { call: 's.update', args: ['conta-1', 1, { titular: 'Ana Souza' }], throws: 'ConcurrencyConflictError' },
        { call: 's.read', args: ['conta-1'], expect: { id: 'conta-1', version: 2, data: { titular: 'Ana', saldo: 1000, limite: 800 } } },
      ],
    },
    {
      name: 'Reler e tentar de novo preserva as duas mudanças',
      steps: [
        ...store,
        { call: 's.update', args: ['conta-1', 1, { limite: 800 }] },
        { call: 's.update', args: ['conta-1', 1, { titular: 'Ana Souza' }], throws: 'ConcurrencyConflictError' },
        { call: 's.update', args: ['conta-1', 2, { titular: 'Ana Souza' }], expect: { id: 'conta-1', version: 3, data: { titular: 'Ana Souza', saldo: 1000, limite: 800 } } },
      ],
    },
    {
      name: 'Registro inexistente',
      steps: [
        { new: 'VersionedStore', as: 's' },
        { call: 's.read', args: ['x'], throws: 'RecordNotFoundError' },
        { call: 's.update', args: ['x', 1, { a: 1 }], throws: 'RecordNotFoundError' },
        { call: 's.delete', args: ['x', 1], throws: 'RecordNotFoundError' },
        { call: 's.history', args: ['x'], throws: 'RecordNotFoundError' },
        { call: 's.stats', expect: { writes: 0, conflicts: 0 } },
      ],
    },
    {
      name: 'Id duplicado',
      steps: [
        ...store,
        { call: 's.create', args: ['conta-1', { titular: 'Outro' }], throws: 'RecordExistsError' },
        { call: 's.read', args: ['conta-1'], expect: { id: 'conta-1', version: 1, data: { titular: 'Ana', saldo: 1000, limite: 500 } } },
      ],
    },
    {
      name: 'Delete também verifica a versão',
      steps: [
        ...store,
        { call: 's.update', args: ['conta-1', 1, { saldo: 900 }] },
        { call: 's.delete', args: ['conta-1', 1], throws: 'ConcurrencyConflictError' },
        { call: 's.read', args: ['conta-1'], expect: { id: 'conta-1', version: 2, data: { titular: 'Ana', saldo: 900, limite: 500 } } },
        { call: 's.delete', args: ['conta-1', 2] },
        { call: 's.read', args: ['conta-1'], throws: 'RecordNotFoundError' },
      ],
    },
    {
      name: 'Histórico guarda todas as versões',
      steps: [
        ...store,
        { call: 's.update', args: ['conta-1', 1, { saldo: 700 }] },
        { call: 's.update', args: ['conta-1', 2, { limite: 1000 }] },
        {
          call: 's.history',
          args: ['conta-1'],
          expect: [
            { version: 1, data: { titular: 'Ana', saldo: 1000, limite: 500 } },
            { version: 2, data: { titular: 'Ana', saldo: 700, limite: 500 } },
            { version: 3, data: { titular: 'Ana', saldo: 700, limite: 1000 } },
          ],
        },
      ],
    },
    {
      name: 'Estatísticas de escritas e conflitos',
      steps: [
        ...store,
        { call: 's.update', args: ['conta-1', 1, { saldo: 1 }] },
        { call: 's.update', args: ['conta-1', 1, { saldo: 2 }], throws: 'ConcurrencyConflictError' },
        { call: 's.update', args: ['conta-1', 5, { saldo: 3 }], throws: 'ConcurrencyConflictError' },
        { call: 's.delete', args: ['conta-1', 2] },
        { call: 's.stats', expect: { writes: 3, conflicts: 2 } },
      ],
    },
    {
      name: 'Conflito não altera o histórico',
      steps: [
        ...store,
        { call: 's.update', args: ['conta-1', 0, { saldo: 0 }], throws: 'ConcurrencyConflictError' },
        { call: 's.update', args: ['conta-1', 2, { saldo: 0 }], throws: 'ConcurrencyConflictError' },
        { call: 's.history', args: ['conta-1'], expect: [{ version: 1, data: { titular: 'Ana', saldo: 1000, limite: 500 } }] },
      ],
    },
    {
      name: 'Mesclagem é rasa',
      steps: [
        { new: 'VersionedStore', as: 's' },
        { call: 's.create', args: ['cli', { nome: 'Rui', endereco: { cidade: 'Recife', uf: 'PE' } }] },
        { call: 's.update', args: ['cli', 1, { endereco: { cidade: 'Olinda' } }], expect: { id: 'cli', version: 2, data: { nome: 'Rui', endereco: { cidade: 'Olinda' } } } },
      ],
    },
    {
      name: 'Versões são independentes por registro',
      steps: [
        ...store,
        { call: 's.create', args: ['conta-2', { titular: 'Beto', saldo: 0, limite: 0 }] },
        { call: 's.update', args: ['conta-1', 1, { saldo: 10 }] },
        { call: 's.update', args: ['conta-1', 2, { saldo: 20 }] },
        { call: 's.update', args: ['conta-2', 1, { saldo: 5 }], expect: { id: 'conta-2', version: 2, data: { titular: 'Beto', saldo: 5, limite: 0 } } },
        { call: 's.read', args: ['conta-1'], expect: { id: 'conta-1', version: 3, data: { titular: 'Ana', saldo: 20, limite: 500 } } },
      ],
    },
    {
      name: 'Recriar após delete recomeça na versão 1',
      steps: [
        ...store,
        { call: 's.delete', args: ['conta-1', 1] },
        { call: 's.create', args: ['conta-1', { titular: 'Nova' }], expect: { id: 'conta-1', version: 1, data: { titular: 'Nova' } } },
        { call: 's.history', args: ['conta-1'], expect: [{ version: 1, data: { titular: 'Nova' } }] },
      ],
    },
  ],
});

/* ------------------------------------------------------------------ */
/* Conteúdo da aula                                                    */
/* ------------------------------------------------------------------ */

export const lesson31: Lesson = {
  id: LESSON,
  phaseId: PHASE,
  order: 1,
  title: 'Bancos de Dados em Profundidade',
  summary: 'Modelagem relacional avançada, índices, transações ACID vs. NoSQL (Redis para cache, documentos).',
  content: {
    introduction: `Quase todo problema de performance em sistemas web termina no banco de dados. Saber escrever SQL é o começo; entender **como o banco encontra os dados**, **o que uma transação garante** e **quando outro tipo de armazenamento faz mais sentido** é o que separa um sistema que aguenta crescer de um que cai na primeira campanha de marketing.

Nesta aula você vai ver, por dentro, como funcionam **índices** (hash e B-Tree), o que significam as garantias **ACID** e os **níveis de isolamento**, como evitar o **lost update** com controle de concorrência otimista, e quando usar **Redis** como cache e bancos de **documentos** ao lado do banco relacional.`,
    sections: [
      {
        heading: 'Como o banco encontra uma linha: full scan, hash e B-Tree',
        explanation: `Sem índice, o banco faz um **full table scan**: lê todas as linhas e testa a condição em cada uma. Com 10 milhões de linhas, isso significa ler gigabytes do disco para devolver um único cliente.

Um **índice** é uma estrutura auxiliar que leva direto às linhas certas:

- **Índice hash**: mapa \`valor → linhas\`. Perfeito para igualdade (\`WHERE email = ?\`), inútil para intervalos e ordenação.
- **B-Tree** (o padrão do PostgreSQL e do MySQL/InnoDB): árvore balanceada e ordenada, com altura de 3 ou 4 níveis mesmo para milhões de linhas. Atende igualdade, intervalos (\`BETWEEN\`, \`>\`), \`ORDER BY\` e prefixos (\`LIKE 'abc%'\`).

Todo índice tem custo: ocupa espaço e **cada INSERT/UPDATE precisa atualizá-lo**. Por isso não se indexa tudo; indexa-se o que as consultas importantes usam, e confirma-se com \`EXPLAIN\`.`,
        realWorldExample: `Uma fintech tinha um relatório de extrato com \`WHERE conta_id = ? AND data BETWEEN ? AND ?\` levando 14 segundos. O \`EXPLAIN\` mostrou um Seq Scan em 80 milhões de linhas. Um índice composto \`(conta_id, data)\` levou a consulta para 6 ms.`,
        codeExample: {
          python: `import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE clientes (id INTEGER PRIMARY KEY, email TEXT, uf TEXT, cidade TEXT)")
db.executemany(
    "INSERT INTO clientes (email, uf, cidade) VALUES (?, ?, ?)",
    [(f"u{i}@ex.com", "SP", "Campinas") for i in range(10_000)],
)

consulta = "SELECT * FROM clientes WHERE email = ?"
print(db.execute("EXPLAIN QUERY PLAN " + consulta, ("u42@ex.com",)).fetchall())
# [(..., 'SCAN clientes')]  -> full scan

db.execute("CREATE INDEX idx_clientes_email ON clientes (email)")
print(db.execute("EXPLAIN QUERY PLAN " + consulta, ("u42@ex.com",)).fetchall())
# [(..., 'SEARCH clientes USING INDEX idx_clientes_email (email=?)')]`,
          javascript: `import pg from 'pg';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const consulta = 'SELECT * FROM clientes WHERE email = $1';
const antes = await db.query('EXPLAIN ' + consulta, ['u42@ex.com']);
console.log(antes.rows.map((r) => r['QUERY PLAN']).join('\\n'));
// Seq Scan on clientes  (cost=0.00..2041.00 rows=1 width=40)

await db.query('CREATE INDEX idx_clientes_email ON clientes (email)');
const depois = await db.query('EXPLAIN ' + consulta, ['u42@ex.com']);
console.log(depois.rows.map((r) => r['QUERY PLAN']).join('\\n'));
// Index Scan using idx_clientes_email on clientes  (cost=0.29..8.30 rows=1 width=40)`,
          php: `<?php
$db = new PDO('pgsql:host=localhost;dbname=loja', 'app', getenv('DB_PASSWORD'));

$consulta = 'SELECT * FROM clientes WHERE email = :email';
$plano = $db->prepare('EXPLAIN ' . $consulta);
$plano->execute(['email' => 'u42@ex.com']);
echo implode(PHP_EOL, $plano->fetchAll(PDO::FETCH_COLUMN)), PHP_EOL;
// Seq Scan on clientes ...

$db->exec('CREATE INDEX idx_clientes_email ON clientes (email)');
$plano->execute(['email' => 'u42@ex.com']);
echo implode(PHP_EOL, $plano->fetchAll(PDO::FETCH_COLUMN)), PHP_EOL;
// Index Scan using idx_clientes_email on clientes ...`,
        },
      },
      {
        heading: 'Índices compostos e a regra do prefixo à esquerda',
        explanation: `Um **índice composto** indexa várias colunas juntas, na ordem declarada. Um índice B-Tree em \`(uf, cidade, status)\` é como uma lista telefônica ordenada por estado, depois cidade, depois status. Ele atende consultas que usam um **prefixo à esquerda**:

- \`WHERE uf = 'SP'\` ✓
- \`WHERE uf = 'SP' AND cidade = 'Campinas'\` ✓
- \`WHERE uf = 'SP' AND cidade = 'Campinas' AND status = 'ativo'\` ✓
- \`WHERE cidade = 'Campinas'\` ✗ (pulou a primeira coluna)

Dicas práticas:
- Coloque primeiro as colunas usadas com **igualdade** e por último as de **intervalo** (\`(conta_id, data)\`, não \`(data, conta_id)\`).
- Um índice composto pode tornar índices de uma coluna redundantes (\`(uf, cidade)\` já cobre \`WHERE uf = ?\`).
- Um **índice de cobertura** inclui todas as colunas que a consulta lê, e o banco nem precisa abrir a tabela.`,
        realWorldExample: `Um time criou um índice em \`(created_at, user_id)\` para a consulta "pedidos do usuário no último mês". O banco continuou varrendo milhares de entradas por usuário. Invertendo para \`(user_id, created_at)\`, a busca virou um salto direto no usuário seguido de leitura sequencial das datas.`,
      },
      {
        heading: 'Transações ACID e níveis de isolamento',
        explanation: `Uma **transação** agrupa operações que precisam acontecer juntas. ACID descreve suas garantias:

- **Atomicidade**: tudo ou nada. Se o débito funcionou e o crédito falhou, o débito é desfeito.
- **Consistência**: a transação leva o banco de um estado válido a outro (constraints, chaves estrangeiras).
- **Isolamento**: transações concorrentes não enxergam o trabalho pela metade umas das outras — em graus que você escolhe.
- **Durabilidade**: depois do commit, o dado sobrevive a uma queda de energia (graças ao write-ahead log).

Os **níveis de isolamento** trocam segurança por concorrência: *Read Committed* (padrão do PostgreSQL) evita ler dados não confirmados, mas permite que duas transações leiam o mesmo saldo e ambas escrevam — o **lost update**. *Repeatable Read* e *Serializable* evitam mais anomalias ao custo de abortar transações em conflito.

Duas estratégias clássicas contra o lost update:
- **Pessimista**: \`SELECT ... FOR UPDATE\` trava a linha até o commit. Seguro, mas serializa o acesso.
- **Otimista**: uma coluna \`version\`; o \`UPDATE ... WHERE id = ? AND version = ?\` só afeta a linha se ninguém escreveu antes. Ideal quando conflitos são raros e o usuário passa tempo "pensando" entre ler e salvar.`,
        realWorldExample: `Em um sistema de estoque, dois pedidos simultâneos liam "1 unidade disponível" e ambos davam baixa. O resultado eram vendas de itens inexistentes. A correção foi um \`UPDATE estoque SET qtd = qtd - 1 WHERE sku = ? AND qtd > 0\` e checar se uma linha foi afetada.`,
        codeExample: {
          python: `def transferir(conn, origem, destino, valor):
    with conn:                       # BEGIN ... COMMIT (ou ROLLBACK se houver exceção)
        cur = conn.cursor()
        cur.execute(
            "UPDATE contas SET saldo = saldo - %s, version = version + 1 "
            "WHERE id = %s AND saldo >= %s",
            (valor, origem, valor),
        )
        if cur.rowcount != 1:
            raise ValueError("saldo insuficiente")   # rollback automático
        cur.execute("UPDATE contas SET saldo = saldo + %s, version = version + 1 WHERE id = %s", (valor, destino))


def salvar_cadastro(conn, cliente_id, versao_lida, mudancas):
    with conn:
        cur = conn.cursor()
        cur.execute(
            "UPDATE clientes SET nome = %s, version = version + 1 WHERE id = %s AND version = %s",
            (mudancas["nome"], cliente_id, versao_lida),
        )
        if cur.rowcount == 0:
            raise RuntimeError("outra pessoa alterou este cadastro; recarregue")`,
          javascript: `export async function transferir(pool, origem, destino, valor) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const debito = await client.query(
      'UPDATE contas SET saldo = saldo - $1, version = version + 1 WHERE id = $2 AND saldo >= $1',
      [valor, origem],
    );
    if (debito.rowCount !== 1) throw new Error('saldo insuficiente');
    await client.query('UPDATE contas SET saldo = saldo + $1, version = version + 1 WHERE id = $2', [valor, destino]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK'); // atomicidade: desfaz o débito
    throw err;
  } finally {
    client.release();
  }
}`,
          php: `<?php
function salvarCadastro(PDO $db, int $clienteId, int $versaoLida, string $nome): void
{
    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'UPDATE clientes SET nome = :nome, version = version + 1
             WHERE id = :id AND version = :versao'
        );
        $stmt->execute(['nome' => $nome, 'id' => $clienteId, 'versao' => $versaoLida]);
        if ($stmt->rowCount() === 0) {
            throw new RuntimeException('Outra pessoa alterou este cadastro; recarregue.');
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}`,
        },
      },
      {
        heading: 'Redis como cache: cache-aside, TTL e LRU',
        explanation: `**Redis** é um banco em memória, chave-valor, com latência de microssegundos. O uso mais comum é como **cache** na frente do banco principal, no padrão **cache-aside**:

1. A aplicação procura no cache.
2. Se achou (hit), devolve.
3. Se não achou (miss), busca no banco, grava no cache com **TTL** e devolve.
4. Ao alterar o dado, **invalida** (apaga) a chave do cache.

Decisões importantes:
- **TTL**: todo dado em cache deve expirar. TTL curto = dado mais fresco e mais carga no banco; TTL longo = o contrário.
- **Política de despejo**: quando a memória acaba, o Redis remove chaves. \`allkeys-lru\` remove as menos usadas recentemente — ideal para cache.
- **Cache stampede**: quando uma chave popular expira, mil requisições vão ao banco ao mesmo tempo. Mitigue com TTL com jitter, lock de recomputação ou renovação antecipada.
- **Taxa de acerto** (hits / total) é a métrica que diz se o cache vale a pena.`,
        realWorldExample: `Uma loja guardava a página de produto em cache por 1 hora. Quando o preço mudava, clientes viam o preço antigo e o checkout cobrava o novo. A solução foi invalidar a chave \`produto:{id}\` no mesmo fluxo que salva o novo preço, mantendo o TTL só como rede de segurança.`,
        codeExample: {
          python: `import json

import redis

cache = redis.Redis(host="localhost", port=6379)


def buscar_produto(produto_id, repositorio):
    chave = f"produto:{produto_id}"
    em_cache = cache.get(chave)
    if em_cache is not None:                      # hit
        return json.loads(em_cache)
    produto = repositorio.por_id(produto_id)      # miss: vai ao banco
    cache.set(chave, json.dumps(produto), ex=300)  # TTL de 5 minutos
    return produto


def atualizar_preco(produto_id, preco, repositorio):
    repositorio.atualizar_preco(produto_id, preco)
    cache.delete(f"produto:{produto_id}")          # invalida após a escrita`,
          javascript: `import { createClient } from 'redis';

const cache = createClient();
await cache.connect();

export async function buscarProduto(produtoId, repositorio) {
  const chave = 'produto:' + produtoId;
  const emCache = await cache.get(chave);
  if (emCache !== null) return JSON.parse(emCache); // hit

  const produto = await repositorio.porId(produtoId); // miss: vai ao banco
  await cache.set(chave, JSON.stringify(produto), { EX: 300 }); // TTL de 5 minutos
  return produto;
}

export async function atualizarPreco(produtoId, preco, repositorio) {
  await repositorio.atualizarPreco(produtoId, preco);
  await cache.del('produto:' + produtoId); // invalida após a escrita
}`,
          php: `<?php
$cache = new Redis();
$cache->connect('127.0.0.1', 6379);

function buscarProduto(Redis $cache, ProdutoRepository $repositorio, int $produtoId): array
{
    $chave = "produto:{$produtoId}";
    $emCache = $cache->get($chave);
    if ($emCache !== false) {
        return json_decode($emCache, true);                     // hit
    }
    $produto = $repositorio->porId($produtoId);                 // miss: vai ao banco
    $cache->setex($chave, 300, json_encode($produto));           // TTL de 5 minutos
    return $produto;
}

function atualizarPreco(Redis $cache, ProdutoRepository $repositorio, int $produtoId, int $preco): void
{
    $repositorio->atualizarPreco($produtoId, $preco);
    $cache->del("produto:{$produtoId}");                         // invalida após a escrita
}`,
        },
      },
      {
        heading: 'Relacional, documentos e a escolha certa',
        explanation: `Bancos **relacionais** (PostgreSQL, MySQL) brilham quando os dados têm relações fortes e você precisa de transações e consultas flexíveis (joins, agregações, relatórios). Bancos de **documentos** (MongoDB, DynamoDB, Firestore) guardam objetos JSON inteiros e brilham quando o acesso é quase sempre "busque este documento pelo id" e o formato varia entre registros.

Critérios de decisão:
- **Forma de acesso**: se você sempre lê o pedido inteiro com itens e endereço, um documento evita joins. Se precisa de relatórios cruzando clientes, pedidos e produtos, o relacional é mais simples.
- **Consistência**: dinheiro e estoque pedem transações fortes; contadores de visualização e feeds toleram consistência eventual.
- **Escala**: bancos de documentos particionam (sharding) com mais naturalidade; o relacional escala muito longe verticalmente e com réplicas de leitura antes de precisar disso.

A resposta comum em produção é **persistência poliglota**: PostgreSQL como fonte da verdade, Redis como cache e contador, e um índice de busca (Elasticsearch/OpenSearch) para texto livre. O PostgreSQL ainda oferece colunas \`JSONB\` indexáveis, o que cobre boa parte dos casos de "documento" sem um segundo banco.`,
        realWorldExample: `Um app de eventos começou com MongoDB porque "o schema mudava muito". Dois anos depois, os relatórios financeiros exigiam juntar ingressos, pagamentos e reembolsos com consistência. A migração para PostgreSQL (mantendo dados flexíveis em JSONB) reduziu os relatórios de horas de scripts para consultas SQL de segundos.`,
      },
    ],
    keyTakeaways: [
      'Sem índice, o banco faz full scan; índices hash servem igualdade e B-Trees servem igualdade, intervalos e ordenação.',
      'Índices compostos funcionam pelo prefixo à esquerda: igualdade primeiro, intervalo por último.',
      'ACID garante transações confiáveis; níveis de isolamento definem quais anomalias são possíveis.',
      'Controle otimista com version impede lost updates sem travar linhas.',
      'Redis em cache-aside precisa de TTL, invalidação na escrita e acompanhamento da taxa de acerto.',
    ],
  },
  exercises: [ex311, ex312, ex313],
};
