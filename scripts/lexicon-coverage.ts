/**
 * Какие слова на сайте нельзя добавить в карточки словарной формой.
 * Запуск: pnpm lexicon:check. Непокрытые слова — дописать в src/entities/dictionary/data/words.ts.
 */
import { COMBINATIONS, LETTERS, READING_COURSE, STRESS_EXAMPLES } from '@/entities/alphabet';
import { getLesson, getLessonCatalog, SCENE_LESSONS, type Lesson } from '@/entities/lesson';
import { LIBRARY_TEXTS } from '@/entities/library';
import { DICTIONARY } from '@/entities/dictionary';
import { GRAMMAR_TOPICS } from '@/entities/grammar';
import { TALES } from '@/entities/tale';
import { STORY_CHAPTERS, STORY_PRAISE, WEEK_MATERIAL } from '@/entities/story';
import { analyzePhrase, lookupToken } from '@/features/card-add/lib/lexicon';
import { OLYMPUS, SETTLEMENTS } from '@/pages/story/lib/cyprus';
import { VESSELS } from '@/entities/vessel/data/catalog';
import { GREETINGS } from '@/pages/main/lib/greeting';
import { PROVERBS } from '@/entities/proverb';
import { allVerbs } from '@/entities/verb';
import { isVerbLemma } from './verb-lemmas';

const texts: string[] = [];
const lessons = getLessonCatalog()
  .map((c) => getLesson(c.id))
  .filter((l): l is Lesson => l !== undefined);
for (const l of lessons) {
  l.grammar.forEach((g) => g.examples?.forEach((e) => texts.push(e.greek)));
  l.topic.phrases.forEach((p) => texts.push(p.greek));
  l.topic.presentation.sample.forEach((p) => texts.push(p.greek));
  l.readings.forEach((r) => r.sentences.forEach((s) => texts.push(s.greek)));
  [...l.steps, ...l.homework, ...l.branches.flatMap((b) => b.steps)].forEach((s) => {
    if (s.kind === 'composition') s.composition.sample.forEach((p) => texts.push(p.greek));
    if (s.kind === 'story') [...(s.examples ?? []), ...(s.words ?? [])].forEach((p) => texts.push(p.greek));
  });
}
// Материал недели глав (для ежедневных).
for (const w of WEEK_MATERIAL) [...w.texts.flatMap((t) => t.sentences), ...w.sentences].forEach((s) => texts.push(s.greek));
// Карта «Истории»: названия городов над церквями.
SETTLEMENTS.forEach((t) => texts.push(t.greek));
VESSELS.forEach((v) => texts.push(v.greek));
texts.push(OLYMPUS.greek, ...(OLYMPUS.note.match(/[\p{Script=Greek}]+/gu) ?? []));
// Раздел «Тексты».
LIBRARY_TEXTS.forEach((t) => t.sentences.forEach((s) => texts.push(s.greek)));
// История: текст глав и греческий в объяснениях, подсказках, конспекте (`фрагменты` — не слова).
const GREEK_RUN = /[\p{Script=Greek}]+(?:[ \u00a0]+[\p{Script=Greek}]+)*/gu;
const greekIn = (s: string) => s.replace(/`[^`]+`/g, ' ').match(GREEK_RUN) ?? [];
texts.push(STORY_PRAISE.greek);
GREETINGS.forEach((g) => texts.push(g.greek));
PROVERBS.forEach((p) => texts.push(p.greek, ...(p.meaning.match(/[\p{Script=Greek}]+/gu) ?? [])));
for (const c of STORY_CHAPTERS) {
  c.sentences.forEach((s) => texts.push(s.greek));
  [c.title, c.teaser, c.find?.text ?? '', ...c.summary, ...c.steps.flatMap((s) => s.body)].forEach((s) => texts.push(...greekIn(s)));
  // Закрепление: всё греческое заданий, включая неверные варианты.
  for (const t of c.practice) {
    // Варианты пропуска — в предложении на месте слова: формы будущего узнаются только после θα.
    if (t.kind === 'gap') {
      const sentence = c.sentences[t.sentence - 1]!.greek;
      t.options.forEach((o) => texts.push(sentence.replace(t.word, o)));
      texts.push(...greekIn(t.hint));
    }
    if (t.kind === 'listen') texts.push(t.audio, ...t.options);
    if (t.kind === 'translate') texts.push(...t.greek, ...t.decoys, ...greekIn(t.hint));
    if (t.kind === 'choose') t.options.forEach((o) => texts.push(...greekIn(o)));
    if (t.kind === 'choose') texts.push(...greekIn(t.prompt));
  }
  for (const s of c.steps) if (s.check) [s.check.prompt, ...s.check.options].forEach((o) => texts.push(...greekIn(o)));
  // Рассказы кота: текст и примеры.
  for (const b of c.branches ?? []) {
    [b.title, b.teaser, ...b.body].forEach((s) => texts.push(...greekIn(s)));
    b.examples?.forEach((e) => texts.push(e.greek));
  }
}
// Справочник: объяснения, таблицы (`фрагменты` — не слова) и примеры.
for (const t of GRAMMAR_TOPICS) {
  for (const r of t.rules) {
    [t.lead, r.title, ...r.paragraphs, ...(r.table ?? []).flat()].forEach((s) => texts.push(...greekIn(s)));
    r.examples?.forEach((e) => texts.push(e.greek));
  }
}
LETTERS.forEach((l) => texts.push(l.example.greek));
COMBINATIONS.forEach((c) => c.examples.forEach((e) => texts.push(e.greek)));
Object.values(STRESS_EXAMPLES).forEach((e) => texts.push(e.greek));
// Урок 0: тексты, многословные слова лесенки (меню), примеры ответвлений.
// Одно слово целиком — сам себе словарная форма; разбиваются только фразы.
for (const s of [...READING_COURSE.steps, ...READING_COURSE.branches.flatMap((b) => b.steps)]) {
  const add = (greek: string) => analyzePhrase(greek).filter((t) => t.isWord).length > 1 && texts.push(greek);
  if (s.kind === 'text') s.sentences.forEach((p) => add(p.greek));
  if (s.kind === 'ladder' || s.kind === 'build') s.words.forEach((w) => add(w.plain ?? w.greek));
  if (s.kind === 'letters') s.letters.forEach((l) => add(l.example.greek));
  if (s.kind === 'story') [...(s.examples ?? []), ...(s.words ?? [])].forEach((p) => add(p.greek));
}

// Уроки-сценки: всё греческое — слова, примеры, правило, задания (и неверные варианты), сценка, образец.
for (const lesson of SCENE_LESSONS)
  for (const s of lesson.steps) {
    if (s.kind === 'vocab') s.items.forEach((i) => (i.kind !== 'verb' && texts.push(i.greek.replace(/…$/, '')), i.example && texts.push(i.example.greek)));
    if (s.kind === 'story') [...s.paragraphs.flatMap(greekIn), ...(s.examples ?? []).map((e) => e.greek)].forEach((t) => texts.push(t));
    if (s.kind === 'choice')
      s.items.forEach((q) => [q.prompt.split(' — ')[0]!.replace('___', ''), q.answer, ...(q.distractors ?? [])].filter((t) => !/[а-яё]/i.test(t)).forEach((t) => texts.push(t)));
    if (s.kind === 'tiles') s.items.forEach((t) => texts.push(t.greek, ...t.decoys));
    if (s.kind === 'text') s.sentences.forEach((p) => texts.push(p.greek));
    if (s.kind === 'composition') s.composition.sample.forEach((p) => texts.push(p.greek));
  }

// Сказки: слова сказки и текст.
for (const t of TALES) [...t.words, ...t.sentences].forEach((p) => texts.push(p.greek));

const missing = new Map<string, number>();
for (const t of texts) {
  for (const token of analyzePhrase(t)) {
    if (!token.isWord || lookupToken(token)) continue;
    const w = token.text.toLowerCase();
    missing.set(w, (missing.get(w) ?? 0) + 1);
  }
}
const list = [...missing].toSorted((a, b) => b[1] - a[1]);
console.log(`Фраз: ${texts.length}, слов без словарной формы: ${list.length}`);
console.log(list.map(([w, n]) => `${w} ×${n}`).join('\n'));

// «Почему так?»: пояснение — у формы этого слова и ведёт на существующее правило справочника.
const rules = new Set(GRAMMAR_TOPICS.flatMap((t) => t.rules.map((r) => `${t.id}#${r.id}`)));
const badWhy = DICTIONARY.flatMap((e) =>
  Object.entries(e.why ?? {}).flatMap(([form, note]) => {
    const problems: string[] = [];
    if (!rules.has(note.rule)) problems.push(`${form}: нет правила ${note.rule}`);
    if (form !== e.greek && !e.forms?.includes(form)) problems.push(`${form}: не форма слова ${e.greek}`);
    return problems;
  }),
);
if (badWhy.length) console.log(`«Почему так?» с ошибками:\n${badWhy.join('\n')}`);
// Грамматика уроков-сценок ссылается на существующие правила справочника.
const badGrammar = SCENE_LESSONS.flatMap((l) => (l.grammar ?? []).filter((g) => g.rule && !rules.has(g.rule)).map((g) => `${l.title}: нет правила ${g.rule}`));
if (badGrammar.length) console.log(`Грамматика уроков с ошибками:\n${badGrammar.join('\n')}`);
// У каждого глагола словаря — таблица форм (entities/verb/data): иначе его не потренировать (решение владельца, 2026-12-18).
const tabled = new Set(allVerbs().map((v) => v.lemma));
const noTable = [...new Set(DICTIONARY.filter((e) => isVerbLemma(e.greek) && !tabled.has(e.greek)).map((e) => e.greek))];
if (noTable.length) console.log(`Глаголы без таблицы форм (entities/verb/data/verbs-more.ts):\n${noTable.join(', ')}`);
process.exitCode = list.length || badWhy.length || badGrammar.length || noTable.length ? 1 : 0;
