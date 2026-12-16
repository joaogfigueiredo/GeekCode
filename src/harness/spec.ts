/**
 * Formato neutro de casos de teste: o mesmo JSON é interpretado por um driver
 * em cada linguagem (Python, JavaScript, PHP). Assim cada exercício descreve
 * seus testes uma única vez e as três linguagens são avaliadas pelos mesmos casos.
 *
 * Valores especiais aceitos dentro de `args`:
 *  - { "$ref": "nome" }                  → objeto guardado por um passo anterior (campo `as`)
 *  - { "$spy": "id", "script": Script }  → função espiã que registra chamadas
 *  - { "$fake": { metodo: Script }, "id": "repo" } → objeto dublê; cada método é um spy "repo.metodo"
 *
 * Em passos com `repeat`, a string "$i" vira o índice numérico e "{i}" é
 * substituído dentro de strings (útil para testes de performance).
 *
 * Em Python, nomes de funções e métodos em camelCase são convertidos para
 * snake_case automaticamente (calculateFreight → calculate_freight).
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type ScriptEntry = { return: Json } | { throw: string };
export type Script = ScriptEntry[] | { map: Record<string, ScriptEntry>; default?: ScriptEntry };

export type Step =
  | { new: string; args?: Json[]; as: string; throws?: string | true }
  | {
      call: string;
      args?: Json[];
      as?: string;
      expect?: Json;
      throws?: string | true;
      repeat?: number;
    }
  | { spy: string; calls: Json[][] }
  | { log: string[] };

export interface TestCase {
  name: string;
  /** Casos visíveis (hidden: false) rodam no botão Run; todos rodam no Submit. */
  hidden?: boolean;
  steps: Step[];
}

/** Atalho para o caso mais comum: chamar uma função e comparar o retorno. */
export function fnCase(
  name: string,
  fn: string,
  args: Json[],
  expected: Json,
  hidden = true,
): TestCase {
  return { name, hidden, steps: [{ call: fn, args, expect: expected }] };
}

/** Atalho para uma função que deve lançar um erro do tipo informado. */
export function fnThrows(
  name: string,
  fn: string,
  args: Json[],
  errorName: string | true,
  hidden = true,
): TestCase {
  return { name, hidden, steps: [{ call: fn, args, throws: errorName }] };
}

export const ref = (name: string): Json => ({ $ref: name });
export const spy = (id: string, script?: Script): Json =>
  script ? ({ $spy: id, script } as unknown as Json) : { $spy: id };
export const fake = (id: string, methods: Record<string, Script>): Json =>
  ({ $fake: methods, id } as unknown as Json);
export const ok = (value: Json): ScriptEntry => ({ return: value });
export const fail = (message: string): ScriptEntry => ({ throw: message });
