// A session runs one program in one world, step by step.
// The game screen uses it with animations. The tests use it without them.

import { execute } from '../lang/interpreter.js';
import { parse } from '../lang/parser.js';
import { KarelError } from '../lang/errors.js';
import { World } from './world.js';
import { knownWords } from './levels.js';

// A safety net. Endless programs are normally found earlier by the interpreter.
export const MAX_ACTIONS = 2000;

export class Session {
  constructor(program, world) {
    this.program = program;
    this.world = world;
    this.gen = execute(program, { sense: (s) => world.sense(s), stateKey: () => world.stateKey() });
    this.actions = 0;
    this.done = null;
    if (program.body.length === 0) {
      this.done = { status: 'failed', code: program.defs.size ? 'onlydefs' : 'empty' };
    }
  }

  /**
   * Runs one step.
   * @returns {{event: object|null, result: object|null, done: object|null}}
   *   event  = what the interpreter did (see interpreter.js)
   *   result = what happened in the world (only for an 'action' event, see world.js)
   *   done   = null while the program runs. At the end: { status: 'won' } or
   *            { status: 'failed', code, error? }
   */
  next() {
    if (this.done) return { event: null, result: null, done: this.done };
    let step;
    try {
      step = this.gen.next();
    } catch (e) {
      if (!(e instanceof KarelError)) throw e;
      return this.finish(null, null, { status: 'failed', code: e.code, error: e });
    }
    if (step.done) {
      const here = this.world.cell(this.world.robot.x, this.world.robot.y);
      return this.finish(null, null, { status: 'failed', code: here.goal ? 'locked' : 'notgoal' });
    }
    const event = step.value;
    if (event.type !== 'action') return { event, result: null, done: null };
    if (++this.actions > MAX_ACTIONS) return this.finish(event, null, { status: 'failed', code: 'toolong' });
    const result = this.world.act(event.name);
    if (result.fatal) return this.finish(event, result, { status: 'failed', code: result.code });
    if (this.world.status === 'won') return this.finish(event, result, { status: 'won' });
    return { event, result, done: null };
  }

  finish(event, result, done) {
    this.done = done;
    return { event, result, done };
  }
}

// How many stars a finished level gets. One star is lost for each missed bonus task.
export function countStars(level, { allCrystals, commands }) {
  let stars = 3;
  if (!allCrystals) stars--;
  if (level.par && commands > level.par) stars--;
  return stars;
}

/**
 * Runs a program on all maps of a level without any animation.
 * @returns {{ok: boolean, error?: KarelError, code?: string, failedMap?: number,
 *            stars?: number, commands?: number, allCrystals?: boolean, actions?: number}}
 */
export function playLevel(level, source) {
  const known = knownWords(level);
  const constructs = ['opakuj', 'dokud', 'kdyz', 'prikaz'].filter((c) => known.includes(c));
  const { program, error } = parse(source, { actions: level.actions, constructs });
  if (error) return { ok: false, error, code: error.code };
  if (level.maxCommands && program.count > level.maxCommands) {
    return { ok: false, code: 'toomany', commands: program.count };
  }
  let allCrystals = true;
  let actions = 0;
  for (let i = 0; i < level.maps.length; i++) {
    const world = new World(level.maps[i], { needAll: level.needAll });
    const session = new Session(program, world);
    let frame;
    do { frame = session.next(); } while (!frame.done);
    actions += session.actions;
    if (frame.done.status !== 'won') {
      return { ok: false, code: frame.done.code, error: frame.done.error, failedMap: i, commands: program.count };
    }
    if (world.collected < world.total) allCrystals = false;
  }
  return { ok: true, commands: program.count, allCrystals, actions, stars: countStars(level, { allCrystals, commands: program.count }) };
}
