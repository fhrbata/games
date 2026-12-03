// Czech texts for things that happen while a program runs.

const FALL = {
  louka: 'Žbluňk! Spadl jsem do vody.',
  poust: 'Ajaj! Zapadl jsem do písku.',
  led: 'Brrr! Spadl jsem do ledové vody.',
  sopka: 'Au, to pálí! Spadl jsem do lávy.',
  vesmir: 'Ááá! Uletěl jsem do vesmíru.',
};

/**
 * Describes why a run failed.
 * @param {object} done    the "done" object from Session.next()
 * @param {object} context { worldId, result, level, commands }
 * @returns {{say: string, title: string, tip: string}}
 *   say = what the robot says, title = headline, tip = advice
 */
export function failureText(done, { worldId, result, level, commands } = {}) {
  switch (done.code) {
    case 'bump':
      return result?.what === 'gate'
        ? { say: 'Au! Brána je zavřená.', title: 'Robot narazil do zavřené brány.', tip: 'Bránu otevře tlačítko. Najdi ho a stoupni na něj.' }
        : { say: 'Au! Narazil jsem.', title: 'Robot narazil do zdi.', tip: 'Spočítej si políčka. Před zdí se robot musí zastavit nebo zatočit.' };
    case 'fall':
      return { say: FALL[worldId] ?? 'Ááá! Spadl jsem.', title: 'Robot spadl z cesty.', tip: 'Robot se dostal tam, kde není políčko. Spočítej si kroky a zatáčky.' };
    case 'nopick':
      return { say: 'Tady není co sebrat.', title: 'Na tomhle políčku žádný krystal není.', tip: 'Příkaz `seber` funguje jen na políčku s krystalem.' };
    case 'notgoal':
      return { say: 'Program skončil a já ještě nejsem v cíli.', title: 'Program skončil dřív, než robot došel do cíle.', tip: 'Přidej další příkazy, aby robot došel až do cíle.' };
    case 'locked':
      return { say: 'Cíl je zamčený. Chybí mi krystaly.', title: 'Cíl je zamčený.', tip: 'Otevře se, až robot sebere všechny krystaly.' };
    case 'empty':
      return { say: 'Nemám žádné příkazy.', title: 'Program je prázdný.', tip: 'Napiš do editoru aspoň jeden příkaz. Třeba `krok`.' };
    case 'onlydefs':
      return { say: 'Naučil jsem se nové slovo. A co s ním?', title: 'Program robota nový příkaz jen učí, ale nepoužívá ho.', tip: 'Pod poslední `konec` napiš jméno svého příkazu. Teprve tím ho spustíš.' };
    case 'toomany':
      return { say: 'Tolik příkazů se mi do paměti nevejde!', title: `Program má ${commands} ${commandsWord(commands)}. Smí jich mít nejvýše ${level.maxCommands}.`, tip: 'Zkus program zkrátit. Co se opakuje, napiš jen jednou.' };
    case 'toolong':
      return { say: 'Uf, už nemůžu.', title: 'Program běží moc dlouho.', tip: 'Nejspíš se točí pořád dokola. Zkontroluj cykly.' };
    case 'infinite':
    default:
      return { say: 'Točím se pořád dokola!', title: done.error?.message ?? 'Program se pokazil.', tip: done.error?.tip ?? '' };
  }
}

// Short cheers after a level.
export const CHEERS = ['Výborně!', 'Paráda!', 'Skvělá práce!', 'Jupí!', 'To se povedlo!', 'Jsi šikula!', 'Bezva!'];

// Czech plural for "příkaz".
export function commandsWord(n) {
  if (n === 1) return 'příkaz';
  if (n >= 2 && n <= 4) return 'příkazy';
  return 'příkazů';
}
// Czech plural for "krystal".
export function crystalsWord(n) {
  if (n === 1) return 'krystal';
  if (n >= 2 && n <= 4) return 'krystaly';
  return 'krystalů';
}
