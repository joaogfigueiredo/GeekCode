/**
 * Drivers de teste por linguagem. Cada driver lê `CASES` (JSON no formato de
 * spec.ts), executa os passos contra o código do aluno e emite um único JSON:
 *   { results: [{ name, hidden, passed, expected?, actual?, error?, runtime? }], timeMs, memoryMb }
 *
 * O prelúdio (gerado pelo runner a cada execução) define:
 *   JS:     __emit(obj), __MODE, __memMb()
 *   Python: __GC_MODE, __gc_emit(obj), __gc_peak_mb()
 *   PHP:    $GLOBALS['__GC_MODE'], __gc_emit($obj)
 *
 * Os drivers evitam crase e "${" porque vivem em String.raw.
 */

export const JS_DRIVER = String.raw`
const __gcRun = (__CASES, __SYM) => {
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const norm = (v) => {
    if (v === undefined) return null;
    if (typeof v === 'function') return '[function]';
    try {
      const s = JSON.stringify(v, (k, x) => (x instanceof Map ? Object.fromEntries(x) : x instanceof Set ? Array.from(x) : x));
      return s === undefined ? null : JSON.parse(s);
    } catch (e) { return String(v); }
  };
  const eq = (a, b) => {
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a));
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return Object.keys(a).length === 0 && Object.keys(b).length === 0;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && eq(a[k], b[k]));
  };
  const show = (v) => {
    let s;
    try { s = JSON.stringify(v); } catch (e) { s = String(v); }
    if (s === undefined) s = 'undefined';
    return s.length > 400 ? s.slice(0, 400) + '…' : s;
  };
  const errName = (e) => (e && e.constructor && e.constructor.name) || (e && e.name) || 'Error';
  const errChain = (e) => {
    const names = [];
    let p = e !== null && typeof e === 'object' ? Object.getPrototypeOf(e) : null;
    while (p && p !== Object.prototype) { if (p.constructor) names.push(p.constructor.name); p = Object.getPrototypeOf(p); }
    if (e && e.name) names.push(e.name);
    return names;
  };
  const errMsg = (e) => (e && e.message !== undefined ? String(e.message) : String(e));
  class Fail extends Error {
    constructor(message, expected, actual, runtime) { super(message); this.expected = expected; this.actual = actual; this.runtime = !!runtime; }
  }
  const tpl = (v, i) => {
    if (v === '$i') return i;
    if (typeof v === 'string') return v.split('{i}').join(String(i));
    if (Array.isArray(v)) return v.map((x) => tpl(x, i));
    if (isObj(v)) { const o = {}; for (const k of Object.keys(v)) o[k] = tpl(v[k], i); return o; }
    return v;
  };
  const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

  const runCase = (tc) => {
    const refs = Object.create(null), spies = Object.create(null), log = [];
    const play = (id, script, args) => {
      if (!script) return null;
      let entry = null;
      if (Array.isArray(script)) {
        const n = spies[id].length - 1;
        entry = script.length ? script[Math.min(n, script.length - 1)] : null;
      } else {
        const a0 = args.length ? args[0] : null;
        const key = typeof a0 === 'string' ? a0 : JSON.stringify(a0);
        const map = script.map || {};
        entry = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : (script.default || null);
      }
      if (!entry) return null;
      if (Object.prototype.hasOwnProperty.call(entry, 'throw')) throw new Error(entry.throw);
      return clone(entry.return);
    };
    const mkSpy = (id, script) => {
      if (!spies[id]) spies[id] = [];
      return (...args) => { spies[id].push(norm(args)); log.push(id); return play(id, script, args); };
    };
    const resolve = (v) => {
      if (Array.isArray(v)) return v.map(resolve);
      if (isObj(v)) {
        if ('$ref' in v) {
          if (!(v.$ref in refs)) throw new Fail('Referência "' + v.$ref + '" não foi criada (um passo anterior falhou?)');
          return refs[v.$ref];
        }
        if ('$spy' in v) return mkSpy(v.$spy, v.script);
        if ('$fake' in v) { const o = {}; for (const m of Object.keys(v.$fake)) o[m] = mkSpy(v.id + '.' + m, v.$fake[m]); return o; }
        const o = {}; for (const k of Object.keys(v)) o[k] = resolve(v[k]); return o;
      }
      return v;
    };
    const target = (path) => {
      const dot = path.indexOf('.');
      if (dot < 0) {
        const f = path in refs ? refs[path] : __SYM[path];
        if (typeof f !== 'function') throw new Fail('Função "' + path + '" não encontrada. Use exatamente o nome pedido no enunciado.', path, 'indefinido', true);
        return { fn: f, self: undefined };
      }
      const head = path.slice(0, dot), m = path.slice(dot + 1);
      const idx = /^([A-Za-z_$][\w$]*)\[(\d+)\]$/.exec(head);
      const obj = idx && idx[1] in refs ? (refs[idx[1]] || [])[Number(idx[2])] : head in refs ? refs[head] : __SYM[head];
      if (obj === undefined || obj === null) throw new Fail('Classe ou objeto "' + head + '" não encontrado.', head, 'indefinido', true);
      const fn = obj[m];
      if (typeof fn !== 'function') throw new TypeError('Método ' + m + '() não encontrado em ' + head + '.');
      return { fn, self: obj };
    };
    const steps = tc.steps;
    for (let si = 0; si < steps.length; si++) {
      const st = steps[si];
      const where = 'Passo ' + (si + 1);
      if ('spy' in st) {
        const got = spies[st.spy] || [];
        if (!eq(st.calls, got)) throw new Fail(where + ': chamadas registradas em "' + st.spy + '" não conferem', show(st.calls), show(got));
        continue;
      }
      if ('log' in st) {
        if (!eq(st.log, log)) throw new Fail(where + ': ordem das chamadas não confere', show(st.log), show(log));
        continue;
      }
      const times = st.repeat || 1;
      for (let i = 0; i < times; i++) {
        const raw = times > 1 ? tpl(st.args || [], i) : (st.args || []);
        const label = (st.new ? 'new ' + st.new : st.call) + '(' + show(raw).slice(1, -1) + ')';
        const args = resolve(raw);
        let out, err = null, threw = false;
        try {
          if (st.new) {
            const C = __SYM[st.new];
            if (typeof C !== 'function') throw new Fail('Classe "' + st.new + '" não encontrada. Use exatamente o nome pedido no enunciado.', st.new, 'indefinido', true);
            out = new C(...args);
          } else {
            const t = target(st.call);
            out = t.fn.apply(t.self, args);
          }
        } catch (e) {
          if (e instanceof Fail) throw e;
          err = e; threw = true;
        }
        if (st.throws !== undefined) {
          const want = st.throws === true ? 'um erro' : st.throws;
          if (!threw) throw new Fail(where + ': ' + label + ' deveria lançar ' + want, want, 'retornou ' + show(norm(out)));
          if (st.throws !== true && errChain(err).indexOf(st.throws) < 0)
            throw new Fail(where + ': ' + label + ' lançou o tipo de erro errado', st.throws, errName(err) + ': ' + errMsg(err));
          continue;
        }
        if (threw) throw new Fail(where + ': ' + label + ' lançou ' + errName(err) + ': ' + errMsg(err), undefined, undefined, true);
        if (st.as) refs[st.as] = out;
        if ('expect' in st) {
          const exp = times > 1 ? tpl(st.expect, i) : st.expect;
          const got = norm(out);
          if (!eq(exp, got)) throw new Fail(where + ': ' + label, show(exp), show(got));
        }
      }
    }
  };

  const selected = __MODE === 'run' ? __CASES.filter((c) => !c.hidden) : __CASES;
  const results = [];
  const t0 = performance.now();
  for (const tc of selected) {
    try {
      runCase(tc);
      results.push({ name: tc.name, hidden: !!tc.hidden, passed: true });
    } catch (e) {
      if (e instanceof Fail) {
        results.push({ name: tc.name, hidden: !!tc.hidden, passed: false, error: e.message, expected: e.expected, actual: e.actual, runtime: e.runtime });
      } else {
        results.push({ name: tc.name, hidden: !!tc.hidden, passed: false, error: errName(e) + ': ' + errMsg(e), runtime: true });
      }
    }
  }
  __emit({ results, timeMs: performance.now() - t0, memoryMb: __memMb() });
};
`;

export const PY_DRIVER = String.raw`
def __gc_main(__CASES):
    import re as _re
    import json as _json
    import time as _time

    def snake(name):
        return _re.sub(r'(?<!^)(?=[A-Z])', '_', name).lower()

    def norm(v):
        if v is None or isinstance(v, (bool, int, float, str)):
            return v
        if isinstance(v, (list, tuple)):
            return [norm(x) for x in v]
        if isinstance(v, dict):
            return {str(k): norm(x) for k, x in v.items()}
        if isinstance(v, (set, frozenset)):
            return [norm(x) for x in v]
        if callable(v):
            return '[function]'
        return '<' + type(v).__name__ + '>'

    def eq(a, b):
        if isinstance(a, bool) or isinstance(b, bool):
            return isinstance(a, bool) and isinstance(b, bool) and a == b
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):
            return abs(a - b) <= 1e-6 * max(1, abs(a))
        if isinstance(a, list) and isinstance(b, list):
            return len(a) == len(b) and all(eq(x, y) for x, y in zip(a, b))
        if isinstance(a, dict) and isinstance(b, dict):
            return set(a.keys()) == set(b.keys()) and all(eq(a[k], b[k]) for k in a)
        if isinstance(a, (list, dict)) and isinstance(b, (list, dict)):
            return len(a) == 0 and len(b) == 0
        return type(a) == type(b) and a == b

    def show(v):
        try:
            s = _json.dumps(v, ensure_ascii=False, separators=(',', ':'))
        except Exception:
            s = repr(v)
        return s[:400] + '…' if len(s) > 400 else s

    def err_chain(e):
        return [c.__name__ for c in type(e).__mro__]

    def err_msg(e):
        return type(e).__name__ + ': ' + str(e)

    class Fail(Exception):
        def __init__(self, message, expected=None, actual=None, runtime=False):
            super().__init__(message)
            self.message = message
            self.expected = expected
            self.actual = actual
            self.runtime = runtime

    def tpl(v, i):
        if v == '$i':
            return i
        if isinstance(v, str):
            return v.replace('{i}', str(i))
        if isinstance(v, list):
            return [tpl(x, i) for x in v]
        if isinstance(v, dict):
            return {k: tpl(x, i) for k, x in v.items()}
        return v

    G = globals()

    def lookup(name):
        if name in G:
            return G[name]
        s = snake(name)
        return G.get(s)

    def run_case(tc):
        refs, spies, log = {}, {}, []

        def play(sid, script, args):
            if not script:
                return None
            entry = None
            if isinstance(script, list):
                n = len(spies[sid]) - 1
                entry = script[min(n, len(script) - 1)] if script else None
            else:
                a0 = args[0] if args else None
                key = a0 if isinstance(a0, str) else _json.dumps(a0)
                m = script.get('map') or {}
                entry = m[key] if key in m else script.get('default')
            if not entry:
                return None
            if 'throw' in entry:
                raise RuntimeError(entry['throw'])
            return _json.loads(_json.dumps(entry.get('return')))

        def mk_spy(sid, script):
            spies.setdefault(sid, [])
            def fn(*args):
                spies[sid].append(norm(list(args)))
                log.append(sid)
                return play(sid, script, args)
            return fn

        class Fake:
            pass

        def resolve(v):
            if isinstance(v, list):
                return [resolve(x) for x in v]
            if isinstance(v, dict):
                if '$ref' in v:
                    if v['$ref'] not in refs:
                        raise Fail('Referência "' + v['$ref'] + '" não foi criada (um passo anterior falhou?)')
                    return refs[v['$ref']]
                if '$spy' in v:
                    return mk_spy(v['$spy'], v.get('script'))
                if '$fake' in v:
                    o = Fake()
                    for m, script in v['$fake'].items():
                        f = mk_spy(v['id'] + '.' + m, script)
                        setattr(o, snake(m), f)
                        setattr(o, m, f)
                    return o
                return {k: resolve(x) for k, x in v.items()}
            return v

        def target(path):
            if '.' not in path:
                f = refs[path] if path in refs else lookup(path)
                if not callable(f):
                    raise Fail('Função "' + snake(path) + '" não encontrada. Use exatamente o nome pedido no enunciado.', snake(path), 'indefinido', True)
                return f
            head, m = path.split('.', 1)
            idx = _re.match(r'^(\w+)\[(\d+)\]$', head)
            if idx and idx.group(1) in refs:
                seq = refs[idx.group(1)] or []
                pos = int(idx.group(2))
                obj = seq[pos] if pos < len(seq) else None
            else:
                obj = refs[head] if head in refs else lookup(head)
            if obj is None:
                raise Fail('Classe ou objeto "' + head + '" não encontrado.', head, 'indefinido', True)
            fn = getattr(obj, snake(m), None)
            if fn is None:
                fn = getattr(obj, m, None)
            if not callable(fn):
                raise AttributeError('Método ' + snake(m) + '() não encontrado em ' + head + '.')
            return fn

        for si, st in enumerate(tc['steps']):
            where = 'Passo ' + str(si + 1)
            if 'spy' in st:
                got = spies.get(st['spy'], [])
                if not eq(st['calls'], got):
                    raise Fail(where + ': chamadas registradas em "' + st['spy'] + '" não conferem', show(st['calls']), show(got))
                continue
            if 'log' in st:
                if not eq(st['log'], log):
                    raise Fail(where + ': ordem das chamadas não confere', show(st['log']), show(log))
                continue
            times = st.get('repeat') or 1
            for i in range(times):
                raw = tpl(st.get('args') or [], i) if times > 1 else (st.get('args') or [])
                name = ('new ' + st['new']) if 'new' in st else st['call']
                label = name + '(' + show(raw)[1:-1] + ')'
                args = resolve(raw)
                out, err, threw = None, None, False
                try:
                    if 'new' in st:
                        C = lookup(st['new'])
                        if C is None:
                            raise Fail('Classe "' + st['new'] + '" não encontrada. Use exatamente o nome pedido no enunciado.', st['new'], 'indefinido', True)
                        out = C(*args)
                    else:
                        out = target(st['call'])(*args)
                except Fail:
                    raise
                except Exception as e:
                    err, threw = e, True
                if 'throws' in st:
                    want = 'um erro' if st['throws'] is True else st['throws']
                    if not threw:
                        raise Fail(where + ': ' + label + ' deveria lançar ' + want, want, 'retornou ' + show(norm(out)))
                    if st['throws'] is not True and st['throws'] not in err_chain(err):
                        raise Fail(where + ': ' + label + ' lançou o tipo de erro errado', st['throws'], err_msg(err))
                    continue
                if threw:
                    raise Fail(where + ': ' + label + ' lançou ' + err_msg(err), None, None, True)
                if st.get('as'):
                    refs[st['as']] = out
                if 'expect' in st:
                    exp = tpl(st['expect'], i) if times > 1 else st['expect']
                    got = norm(out)
                    if not eq(exp, got):
                        raise Fail(where + ': ' + label, show(exp), show(got))

    selected = [c for c in __CASES if not c.get('hidden')] if __GC_MODE == 'run' else __CASES
    results = []
    t0 = _time.perf_counter()
    for tc in selected:
        hidden = bool(tc.get('hidden'))
        try:
            run_case(tc)
            results.append({'name': tc['name'], 'hidden': hidden, 'passed': True})
        except Fail as f:
            results.append({'name': tc['name'], 'hidden': hidden, 'passed': False, 'error': f.message,
                            'expected': f.expected, 'actual': f.actual, 'runtime': f.runtime})
        except RecursionError as e:
            results.append({'name': tc['name'], 'hidden': hidden, 'passed': False, 'error': 'RecursionError: ' + str(e), 'runtime': True})
        except Exception as e:
            results.append({'name': tc['name'], 'hidden': hidden, 'passed': False, 'error': err_msg(e), 'runtime': True})
    __gc_emit({'results': results, 'timeMs': (_time.perf_counter() - t0) * 1000, 'memoryMb': __gc_peak_mb()})
`;

export const PHP_DRIVER = String.raw`
final class __GCFail extends Exception {
    public $expected; public $actual; public $runtime;
    public function __construct($message, $expected = null, $actual = null, $runtime = false) {
        parent::__construct($message);
        $this->expected = $expected; $this->actual = $actual; $this->runtime = $runtime;
    }
}

final class __GCFake {
    public array $methods = [];
    public function __call($name, $args) {
        if (!isset($this->methods[$name])) { throw new Error('Método ' . $name . '() não existe neste dublê'); }
        return ($this->methods[$name])(...$args);
    }
}

final class __GCCtx {
    public array $refs = [];
    public array $spies = [];
    public array $log = [];
}

function __gc_norm($v) {
    if ($v === null || is_bool($v) || is_int($v) || is_float($v) || is_string($v)) { return $v; }
    if (is_array($v)) { $o = []; foreach ($v as $k => $x) { $o[$k] = __gc_norm($x); } return $o; }
    if ($v instanceof Closure) { return '[function]'; }
    if ($v instanceof JsonSerializable) { return json_decode(json_encode($v), true); }
    if (is_object($v)) { return '<' . __gc_short(get_class($v)) . '>'; }
    return (string) $v;
}

function __gc_short($cls) { $p = strrpos($cls, '\\'); return $p === false ? $cls : substr($cls, $p + 1); }

function __gc_eq($a, $b) {
    if (is_bool($a) || is_bool($b)) { return is_bool($a) && is_bool($b) && $a === $b; }
    if ((is_int($a) || is_float($a)) && (is_int($b) || is_float($b))) { return abs($a - $b) <= 1e-6 * max(1, abs($a)); }
    if (is_array($a) && is_array($b)) {
        if (count($a) !== count($b)) { return false; }
        if (count($a) === 0) { return true; }
        $la = array_is_list($a); $lb = array_is_list($b);
        if ($la !== $lb) { return false; }
        if ($la) { foreach ($a as $i => $x) { if (!__gc_eq($x, $b[$i])) { return false; } } return true; }
        foreach ($a as $k => $x) { if (!array_key_exists($k, $b) || !__gc_eq($x, $b[$k])) { return false; } }
        return true;
    }
    return $a === $b;
}

function __gc_show($v) {
    $s = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION);
    if ($s === false) { $s = var_export($v, true); }
    return strlen($s) > 400 ? substr($s, 0, 400) . '…' : $s;
}

function __gc_chain($e) {
    $names = [__gc_short(get_class($e))];
    foreach (class_parents($e) as $p) { $names[] = __gc_short($p); }
    foreach (class_implements($e) as $p) { $names[] = __gc_short($p); }
    return $names;
}

function __gc_errmsg($e) { return __gc_short(get_class($e)) . ': ' . $e->getMessage(); }

function __gc_tpl($v, $i) {
    if ($v === '$i') { return $i; }
    if (is_string($v)) { return str_replace('{i}', (string) $i, $v); }
    if (is_array($v)) { $o = []; foreach ($v as $k => $x) { $o[$k] = __gc_tpl($x, $i); } return $o; }
    return $v;
}

function __gc_play(__GCCtx $ctx, $sid, $script, $args) {
    if ($script === null || $script === []) { return null; }
    $entry = null;
    if (array_is_list($script)) {
        $n = count($ctx->spies[$sid]) - 1;
        $entry = $script[min($n, count($script) - 1)];
    } else {
        $a0 = count($args) ? $args[0] : null;
        $key = is_string($a0) ? $a0 : json_encode($a0);
        $map = $script['map'] ?? [];
        $entry = array_key_exists($key, $map) ? $map[$key] : ($script['default'] ?? null);
    }
    if ($entry === null) { return null; }
    if (array_key_exists('throw', $entry)) { throw new RuntimeException($entry['throw']); }
    return $entry['return'] ?? null;
}

function __gc_spy(__GCCtx $ctx, $sid, $script) {
    if (!isset($ctx->spies[$sid])) { $ctx->spies[$sid] = []; }
    return function (...$args) use ($ctx, $sid, $script) {
        $ctx->spies[$sid][] = __gc_norm($args);
        $ctx->log[] = $sid;
        return __gc_play($ctx, $sid, $script, $args);
    };
}

function __gc_resolve(__GCCtx $ctx, $v) {
    if (!is_array($v)) { return $v; }
    if (array_key_exists('$ref', $v)) {
        if (!array_key_exists($v['$ref'], $ctx->refs)) { throw new __GCFail('Referência "' . $v['$ref'] . '" não foi criada (um passo anterior falhou?)'); }
        return $ctx->refs[$v['$ref']];
    }
    if (array_key_exists('$spy', $v)) { return __gc_spy($ctx, $v['$spy'], $v['script'] ?? null); }
    if (array_key_exists('$fake', $v)) {
        $o = new __GCFake();
        foreach ($v['$fake'] as $m => $script) { $o->methods[$m] = __gc_spy($ctx, $v['id'] . '.' . $m, $script); }
        return $o;
    }
    $o = [];
    foreach ($v as $k => $x) { $o[$k] = __gc_resolve($ctx, $x); }
    return $o;
}

function __gc_invoke(__GCCtx $ctx, $path, $args) {
    $dot = strpos($path, '.');
    if ($dot === false) {
        if (array_key_exists($path, $ctx->refs)) { $f = $ctx->refs[$path]; return $f(...$args); }
        if (!function_exists($path)) { throw new __GCFail('Função "' . $path . '" não encontrada. Use exatamente o nome pedido no enunciado.', $path, 'indefinido', true); }
        return $path(...$args);
    }
    $head = substr($path, 0, $dot); $m = substr($path, $dot + 1);
    if (preg_match('/^(\w+)\[(\d+)\]$/', $head, $mm) && array_key_exists($mm[1], $ctx->refs)) {
        $seq = $ctx->refs[$mm[1]];
        $ctx->refs[$head] = is_array($seq) ? ($seq[(int) $mm[2]] ?? null) : null;
    }
    if (array_key_exists($head, $ctx->refs)) {
        $obj = $ctx->refs[$head];
        if (!is_object($obj)) { throw new __GCFail('"' . $head . '" não é um objeto.', 'objeto', __gc_show(__gc_norm($obj)), true); }
        if (!method_exists($obj, $m) && !method_exists($obj, '__call')) { throw new Error('Método ' . $m . '() não encontrado em ' . $head . '.'); }
        return $obj->$m(...$args);
    }
    if (!class_exists($head)) { throw new __GCFail('Classe "' . $head . '" não encontrada.', $head, 'indefinido', true); }
    if (!method_exists($head, $m)) { throw new __GCFail('Método estático ' . $head . '::' . $m . '() não encontrado.', $m . '()', 'indefinido', true); }
    return call_user_func_array([$head, $m], $args);
}

function __gc_run_case($tc) {
    $ctx = new __GCCtx();
    foreach ($tc['steps'] as $si => $st) {
        $where = 'Passo ' . ($si + 1);
        if (array_key_exists('spy', $st)) {
            $got = $ctx->spies[$st['spy']] ?? [];
            if (!__gc_eq($st['calls'], $got)) { throw new __GCFail($where . ': chamadas registradas em "' . $st['spy'] . '" não conferem', __gc_show($st['calls']), __gc_show($got)); }
            continue;
        }
        if (array_key_exists('log', $st)) {
            if (!__gc_eq($st['log'], $ctx->log)) { throw new __GCFail($where . ': ordem das chamadas não confere', __gc_show($st['log']), __gc_show($ctx->log)); }
            continue;
        }
        $times = $st['repeat'] ?? 1;
        for ($i = 0; $i < $times; $i++) {
            $raw = $times > 1 ? __gc_tpl($st['args'] ?? [], $i) : ($st['args'] ?? []);
            $name = isset($st['new']) ? 'new ' . $st['new'] : $st['call'];
            $label = $name . '(' . substr(__gc_show($raw), 1, -1) . ')';
            $args = __gc_resolve($ctx, $raw);
            $out = null; $err = null; $threw = false;
            try {
                if (isset($st['new'])) {
                    $cls = $st['new'];
                    if (!class_exists($cls)) { throw new __GCFail('Classe "' . $cls . '" não encontrada. Use exatamente o nome pedido no enunciado.', $cls, 'indefinido', true); }
                    $out = new $cls(...$args);
                } else {
                    $out = __gc_invoke($ctx, $st['call'], $args);
                }
            } catch (__GCFail $f) {
                throw $f;
            } catch (Throwable $e) {
                $err = $e; $threw = true;
            }
            if (array_key_exists('throws', $st)) {
                $want = $st['throws'] === true ? 'um erro' : $st['throws'];
                if (!$threw) { throw new __GCFail($where . ': ' . $label . ' deveria lançar ' . $want, $want, 'retornou ' . __gc_show(__gc_norm($out))); }
                if ($st['throws'] !== true && !in_array($st['throws'], __gc_chain($err), true)) {
                    throw new __GCFail($where . ': ' . $label . ' lançou o tipo de erro errado', $st['throws'], __gc_errmsg($err));
                }
                continue;
            }
            if ($threw) { throw new __GCFail($where . ': ' . $label . ' lançou ' . __gc_errmsg($err), null, null, true); }
            if (isset($st['as'])) { $ctx->refs[$st['as']] = $out; }
            if (array_key_exists('expect', $st)) {
                $exp = $times > 1 ? __gc_tpl($st['expect'], $i) : $st['expect'];
                $got = __gc_norm($out);
                if (!__gc_eq($exp, $got)) { throw new __GCFail($where . ': ' . $label, __gc_show($exp), __gc_show($got)); }
            }
        }
    }
}

function __gc_main($cases) {
    $selected = $GLOBALS['__GC_MODE'] === 'run' ? array_values(array_filter($cases, fn($c) => empty($c['hidden']))) : $cases;
    $results = [];
    $t0 = hrtime(true);
    foreach ($selected as $tc) {
        $hidden = !empty($tc['hidden']);
        try {
            __gc_run_case($tc);
            $results[] = ['name' => $tc['name'], 'hidden' => $hidden, 'passed' => true];
        } catch (__GCFail $f) {
            $results[] = ['name' => $tc['name'], 'hidden' => $hidden, 'passed' => false, 'error' => $f->getMessage(), 'expected' => $f->expected, 'actual' => $f->actual, 'runtime' => $f->runtime];
        } catch (Throwable $e) {
            $results[] = ['name' => $tc['name'], 'hidden' => $hidden, 'passed' => false, 'error' => __gc_errmsg($e), 'runtime' => true];
        }
    }
    __gc_emit(['results' => $results, 'timeMs' => (hrtime(true) - $t0) / 1e6, 'memoryMb' => memory_get_peak_usage(true) / 1048576]);
}
`;
