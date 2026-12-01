/**
 * Проверка курса чтения (урок 0): в словах этапа — только буквы и сочетания,
 * пройденные к этому этапу (шаги letters). Иначе ученик споткнётся о незнакомую букву.
 *
 *   pnpm reading:check
 */
import { COMBINATIONS } from '@/entities/alphabet/data/combinations';
import { READ_DECOYS, READING_COURSE, SOUND_DECOYS } from '@/entities/alphabet/data/course';
import { LETTERS } from '@/entities/alphabet/data/letters';
import { STRESS_EXAMPLES } from '@/entities/alphabet/data/stress';
import type { LessonStep } from '@/entities/lesson/model/types';

/** Сочетания, которые читаются как один звук. γγ вводится вместе с γκ. */
const PAIRS = new Set(['ου', 'αι', 'ει', 'οι', 'μπ', 'ντ', 'γκ', 'γγ', 'τσ', 'τζ', 'αυ', 'ευ']);
const ALIAS: Record<string, string> = { γγ: 'γκ', ς: 'σ' };

interface Glyph {
  base: string;
  accent: boolean;
  diaeresis: boolean;
}

function glyphs(word: string): Glyph[] {
  return [...word.toLowerCase().normalize('NFC')].flatMap((ch) => {
    const parts = ch.normalize('NFD');
    const base = parts[0]!;
    if (!/\p{Script=Greek}/u.test(base)) return [];
    return [{ base: ALIAS[base] ?? base, accent: /́/.test(parts), diaeresis: /̈/.test(parts) }];
  });
}

/** Звуковые единицы слова: сочетание (если гласные не разделены ударением или точками) или буква. */
function units(word: string): string[] {
  const g = glyphs(word);
  const out: string[] = [];
  for (let i = 0; i < g.length; i++) {
    const a = g[i]!;
    const b = g[i + 1];
    const pair = b && a.base + b.base;
    // Ударение на первой гласной или точки на второй — гласные читаются раздельно.
    if (pair && PAIRS.has(pair) && !a.accent && !b.diaeresis) {
      out.push(ALIAS[pair] ?? pair);
      i++;
    } else out.push(a.base);
  }
  return out;
}

/** Греческие тексты шага, которые ученик должен прочитать. */
function textsOf(step: LessonStep): string[] {
  switch (step.kind) {
    case 'letters':
      return step.letters.map((l) => l.example.greek);
    case 'syllables':
      return step.rows.flat().map(([g]) => g);
    case 'ladder':
    case 'build':
      return step.words.map((w) => w.greek);
    case 'text':
      return step.sentences.map((s) => s.greek);
    case 'choice':
      // Вопросы с русским текстом (знаки, звуки букв) — не слова для чтения.
      return step.items.flatMap((i) => [i.prompt, ...(step.listen ? (i.distractors ?? []) : [])]).filter((t) => !/[а-яё]/i.test(t));
    default:
      return [];
  }
}

const known = new Set<string>();
const problems: string[] = [];
const stages = [...new Set(READING_COURSE.steps.map((s) => s.stage).filter((s) => s !== undefined))].toSorted((a, b) => a - b);

for (const stage of stages) {
  const steps = READING_COURSE.steps.filter((s) => s.stage === stage);
  for (const s of steps) if (s.kind === 'letters') s.letters.forEach((l) => known.add(ALIAS[l.char] ?? l.char));
  for (const s of steps)
    for (const text of textsOf(s)) {
      const unknown = [...new Set(units(text).filter((u) => !known.has(u)))];
      if (unknown.length) problems.push(`этап ${stage}, ${s.id}: «${text}» — ещё не пройдено: ${unknown.join(' ')}`);
    }
}

// «Услышь и выбери»: у каждого слова — свои варианты на слух, и ни один не звучит так же, как ответ.
const SAME: Record<string, string> = { η: 'ι', υ: 'ι', ω: 'ο', ει: 'ι', οι: 'ι', αι: 'ε', γγ: 'γκ' };
const sound = (w: string) => units(w).map((u) => SAME[u] ?? u).join('') + '|' + bareStress(w);
function bareStress(w: string): number {
  return [...w.toLowerCase().normalize('NFD')].filter((c) => /[\p{Script=Greek}\u0301]/u.test(c)).indexOf('\u0301');
}
for (const s of READING_COURSE.steps)
  if (s.kind === 'choice' && s.listen)
    for (const i of s.items) {
      if (!SOUND_DECOYS[i.answer]) problems.push(`${s.id}: у «${i.answer}» нет вариантов на слух (SOUND_DECOYS)`);
      for (const d of i.distractors ?? []) if (sound(d) === sound(i.answer)) problems.push(`${s.id}: «${d}» звучит как «${i.answer}»`);
    }

// «Как читается»: у каждого слова — свои ошибки чтения (READ_DECOYS), все разные и не совпадают с ответом.
for (const s of READING_COURSE.steps)
  if (s.kind === 'choice' && !s.listen && s.question === 'Как читается?')
    for (const i of s.items) {
      if (!READ_DECOYS[i.prompt]) problems.push(`${s.id}: у «${i.prompt}» нет ошибок чтения (READ_DECOYS)`);
      const ds = i.distractors ?? [];
      if (new Set([i.answer, ...ds]).size !== ds.length + 1) problems.push(`${s.id}: у «${i.prompt}» вариант совпадает с ответом или повторяется`);
    }

// Чтение русскими буквами: ударение на том же слоге, что в греческом (считаем с конца слова). Безударная ι/η/υ/ει/οι
// перед гласной может слиться с ней в один слог («ья», «ьо») — тогда подходит и счёт без неё.
const VOWEL = /[αεηιουω]/;
const GLIDE = new Set(['ι', 'η', 'υ', 'ει', 'οι']);
function greekStress(word: string): number[] {
  const g = glyphs(word);
  const vowels: { unit: string; acc: boolean }[] = [];
  for (let i = 0; i < g.length; i++) {
    const a = g[i]!;
    const b = g[i + 1];
    if (!VOWEL.test(a.base)) continue;
    if (b && PAIRS.has(a.base + b.base) && !a.accent && !b.diaeresis) {
      vowels.push({ unit: a.base + b.base, acc: b.accent });
      i++;
    } else vowels.push({ unit: a.base, acc: a.accent });
  }
  const at = vowels.findIndex((v) => v.acc);
  if (at < 0) return [];
  const fused = vowels.filter((v, i) => !(i < vowels.length - 1 && !v.acc && GLIDE.has(v.unit) && VOWEL.test(vowels[i + 1]!.unit[0]!)));
  return [vowels.length - at, fused.length - fused.findIndex((v) => v.acc)];
}
function readingStress(reading: string): number | null {
  const seq: boolean[] = [];
  for (const c of reading.toLowerCase().normalize('NFD')) {
    if (c === '\u0301' && seq.length) seq[seq.length - 1] = true;
    else if ('аеёиоуыэюя'.includes(c)) seq.push(false);
  }
  const at = seq.indexOf(true);
  return at < 0 ? null : seq.length - at;
}
const split = (t: string) => t.split(/[\s,.!;?—[\]]+/).filter(Boolean);
/** Все пары «греческий — чтение» в данных алфавита (слово к слову). */
function readings(node: unknown, out: [string, string][] = []): [string, string][] {
  if (Array.isArray(node)) node.forEach((x) => readings(x, out));
  else if (node && typeof node === 'object') {
    const r = node as Record<string, unknown>;
    if (typeof r.reading === 'string' && typeof r.greek === 'string') {
      const gw = split((r.plain as string | undefined) ?? r.greek);
      const rw = split(r.reading);
      if (gw.length === rw.length) gw.forEach((w, i) => out.push([w, rw[i]!]));
    }
    Object.values(r).forEach((v) => typeof v === 'object' && readings(v, out));
  }
  return out;
}
for (const [greek, reading] of readings([READING_COURSE, COMBINATIONS, LETTERS, STRESS_EXAMPLES])) {
  const g = greekStress(greek);
  const r = readingStress(reading);
  if (g.length && r !== null && !g.includes(r)) problems.push(`ударение в чтении: «${greek}» — [${reading}]`);
}

const all = [...known].filter((u) => u.length === 1);
if (all.length < 24) problems.push(`к концу курса пройдено букв: ${all.length} из 24`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\nПроблем: ${problems.length}`);
  process.exit(1);
}
console.log(`Курс чтения в порядке: ${stages.length} этапов, все слова — из пройденных букв.`);
