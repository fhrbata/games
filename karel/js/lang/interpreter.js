// Interpreter: runs a parsed program one small step at a time.
//
// It is a generator. Each "yield" is one visible step, so the game can
// animate the robot and highlight the current line between steps.
//
// Events it yields:
//   { type: 'action', node, name }        the robot should do a built-in command
//   { type: 'test',   node, value }       a condition of "když" / "dokud" was checked
//   { type: 'loop',   node, i, n }        a new round of "opakuj" starts (round i of n)
//   { type: 'call',   node }              a command defined by the player starts
//
// The interpreter does not change the world. For an 'action' event the caller
// does the command and then asks for the next event. The interpreter only reads
// the world through env.sense(name) and env.stateKey().
//
// Endless programs are detected exactly. The world has a finite number of
// states. If a "dokud" loop sees the same world state twice at its start, it
// will repeat forever. The same holds for a command that calls itself in the
// same world state.

import { KarelError, q } from './errors.js';

export const MAX_DEPTH = 150;

/**
 * @param {object} program  result of parse()
 * @param {{sense: (sensor: string) => boolean, stateKey?: () => string}} env
 */
export function* execute(program, env) {
  const state = { defs: program.defs, env, calls: [] };
  yield* runBlock(program.body, state);
}

function* runBlock(statements, state) {
  for (const s of statements) yield* runStatement(s, state);
}

function test(cond, state) {
  const value = Boolean(state.env.sense(cond.sensor));
  return cond.neg ? !value : value;
}

function* runStatement(s, state) {
  switch (s.type) {
    case 'cmd':
      yield { type: 'action', node: s, name: s.name };
      break;

    case 'call': {
      const def = state.defs.get(s.name);
      const key = state.env.stateKey?.();
      const endless = key !== undefined && state.calls.some((c) => c.name === s.name && c.key === key);
      if (endless || state.calls.length >= MAX_DEPTH) {
        throw new KarelError(`Příkaz ${q(def.label)} spouští sám sebe pořád dokola a nikdy neskončí.`, s,
          { code: 'infinite', tip: 'Když příkaz spouští sám sebe, musí se někdy zastavit. Třeba pomocí `když`.' });
      }
      yield { type: 'call', node: s };
      state.calls.push({ name: s.name, key });
      yield* runBlock(def.body, state);
      state.calls.pop();
      break;
    }

    case 'repeat':
      for (let i = 1; i <= s.count; i++) {
        yield { type: 'loop', node: s, i, n: s.count };
        yield* runBlock(s.body, state);
      }
      break;

    case 'while': {
      const seen = new Set();
      for (;;) {
        const value = test(s.cond, state);
        if (value) {
          const key = state.env.stateKey?.();
          if (key !== undefined) {
            if (seen.has(key)) {
              throw new KarelError(`Tenhle cyklus ${q('dokud')} nikdy neskončí.`, s,
                { code: 'infinite', tip: 'Robot je ve stejné situaci jako předtím. Podmínka proto bude platit pořád. Uvnitř `dokud` se musí něco změnit.' });
            }
            seen.add(key);
          }
        }
        yield { type: 'test', node: s, value };
        if (!value) break;
        yield* runBlock(s.body, state);
      }
      break;
    }

    case 'if': {
      const value = test(s.cond, state);
      yield { type: 'test', node: s, value };
      if (value) yield* runBlock(s.then, state);
      else if (s.else) yield* runBlock(s.else, state);
      break;
    }

    default:
      throw new Error('unknown statement type: ' + s.type);
  }
}
