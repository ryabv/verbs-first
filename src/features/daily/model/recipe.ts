import type { QuizItem } from '@/entities/alphabet';
import { isServiceWord } from '@/entities/dictionary';
import type { LessonMaterial } from '@/entities/lesson';
import type { PracticeTask, StorySentence } from '@/entities/story';
import { RUSSIAN_PRONOUNS, TENSE_LABELS, type Person, type Tense, type TextToken } from '@/entities/verb';
import { stripAccents } from '@/shared/lib/greek';
import { seeded, seededShuffle } from '@/shared/lib/random';

/**
 * Сборка дня по рецепту (docs/product/daily.md): день не пишется руками, а собирается из уже вычитанного —
 * пройденных шагов уроков (решение владельца, 2026-12-18; раньше — главы «Истории»). Типы заданий — из PRACTICE_KINDS.
 *
 * Ключ задания постоянный и сам определяет задание: варианты-ловушки выбираются по ключу, а не по дате,
 * поэтому набор дня хранится как список ключей (таблица daily_days).
 */

/** Словарь сайта — передаёт страница (он в features/card-add, а фичи не импортируют друг друга). */
export interface DailyLexicon {
  analyze(text: string): TextToken[];
  lookup(token: TextToken): { greek: string; russian: string; kind: 'verb' | 'word' } | undefined;
}

/** Группа задания — часть дня. */
export type DailyGroup = 'form' | 'listen' | 'translate' | 'word' | 'text';

export interface DailyTask {
  key: string;
  group: DailyGroup;
  /**
   * Урок, к материалу которого задание: 0 — алфавит (урок 0), −1 — слова урока 1 для новичка (пока ничего не пройдено),
   * −2 — прочитанные сказки и тексты (`READ_LESSON`).
   */
  lesson: number;
  task: PracticeTask;
  /** Текст, на который ссылаются номера предложений задания. */
  sentences: readonly StorySentence[];
  /** Перевод под пропуском: у отдельных фраз иначе не понять лицо и время. */
  withTranslation: boolean;
  /** Фраза задания — её слова идут в карточки, если ответ пришлось показать. */
  phrase: StorySentence;
  /** Подпись источника: «Урок 1», «Урок 1 · Сценка в кафе». */
  source: string;
}

/**
 * Части дня — по нарастающей: от узнавания к сборке фраз. На входе в день — оглавление из частей.
 * `size` — сколько заданий части, `seconds` — примерно на одно задание (для «≈ N мин» в оглавлении).
 * Вместе — около 24 заданий, минут на пять.
 */
export interface DailyPart {
  id: string;
  title: string;
  note: string;
  groups: readonly DailyGroup[];
  size: number;
  seconds: number;
}
export const DAY_PARTS: readonly DailyPart[] = [
  { id: 'word', title: 'Слова', note: 'что значит и как читается', groups: ['word'], size: 6, seconds: 6 },
  { id: 'listen', title: 'На слух', note: 'услышать и узнать', groups: ['listen'], size: 5, seconds: 10 },
  { id: 'form', title: 'Формы', note: 'глагол в нужной форме', groups: ['form'], size: 5, seconds: 15 },
  { id: 'translate', title: 'Перевод', note: 'собрать фразу из слов', groups: ['translate'], size: 4, seconds: 25 },
  { id: 'text', title: 'Сценки', note: 'вопросы к сценкам и текстам', groups: ['text'], size: 4, seconds: 20 },
];
/** Часть дня, к которой относится задание. */
export const partOf = (t: Pick<DailyTask, 'group'>): DailyPart => DAY_PARTS.find((p) => p.groups.includes(t.group)) ?? DAY_PARTS[0]!;

/** Заданий в дне (сумма частей). */
export const DAY_SIZE = DAY_PARTS.reduce((n, p) => n + p.size, 0);

// ---------- случайность по ключу ----------

const shuffled = seededShuffle;

/** n ловушек из списка, не совпадающих с верным (по `same`). */
function decoys<T>(pool: readonly T[], right: T, n: number, seed: string, same: (a: T, b: T) => boolean): T[] {
  const out: T[] = [];
  for (const x of shuffled(pool, seed)) {
    if (out.length >= n) break;
    if (!same(x, right) && !out.some((y) => same(x, y))) out.push(x);
  }
  return out;
}

const plain = (s: string) => stripAccents(s.toLowerCase()).replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Первое значение перевода: «дом; στο σπίτι — дома» → «дом». */
// Пояснение в скобках после слова отрезаем («евро (не меняется…)» → «евро»), местоимение в начале — нет: «(я) есть».
const firstSense = (ru: string) => ru.split(';')[0]!.replace(/\s+\(.*$/, '').trim();
const isName = (ru: string) => /^[А-ЯЁ]/.test(ru);
const capitalize = (form: string, like: string) => (like[0] === like[0]!.toUpperCase() ? form[0]!.toUpperCase() + form.slice(1) : form);
const firstForm = (forms: string) => forms.split('/')[0]!.trim();

// ---------- пул заданий ----------

interface PoolInput {
  /** Материал пройденных шагов уроков, по порядку (`lessonMaterial` с пройденными шагами). */
  material: readonly LessonMaterial[];
  /** Знакомые времена: ловушки «формы» — только в них. Не задано — все. */
  tenses?: ReadonlySet<Tense>;
  /** Урок 1 целиком — для новичка: его слова и «услышь слово», пока не пройден ни один шаг. */
  first?: LessonMaterial;
  /** Пройденные задания алфавита (курс чтения): «Как читается?», «Что прозвучало?», «Какой звук?». */
  alphabet?: readonly AlphabetDrill[];
  lexicon: DailyLexicon;
}

/**
 * Все задания, которые можно дать ученику: ключ → задание. Ключи уроков — с `u`: `v:u1:слово`, `w:u1:s:N:listen`,
 * `w:u1:t:сценка:q:N` (у прежних глав были `v:1:…`, `w:1:…` — не пересекаются).
 */
/** Задание курса чтения с вариантами (шаг `choice` урока 0). */
export interface AlphabetDrill {
  id: string;
  question: string;
  items: readonly QuizItem[];
  listen?: boolean;
}

export function buildPool({ material: lessons, tenses, first, alphabet = [], lexicon }: PoolInput): Map<string, DailyTask> {
  const pool = new Map<string, DailyTask>();
  const add = (t: DailyTask) => pool.set(t.key, t);
  const words = (text: string) => lexicon.analyze(text).filter((t) => t.isWord);

  for (const material of lessons) {
    const id = material.key;
    const label = material.label;
    const lesson = material.lesson;
    // 1. Слова урока: «что значит» — из пройденных фраз.
    addWords(pool, id, lesson, material.sentences, label, lexicon);

    // 2. Фразы: на слух, перевод, формы.
    const list = material.sentences;
    list.forEach((s, i) => {
      const base = `w:${id}:s:${i}`;
      const others = list.filter((_, j) => j !== i);
      const tokens = words(s.greek);

      // На слух: верная фраза и две другие того же урока (сказки, текста); длинные фразы сказок — не на слух.
      const wrong = decoys(others, s, 2, `${base}:listen`, (a, b) => plain(a.greek) === plain(b.greek) || a.russian === b.russian);
      if (wrong.length === 2 && tokens.length <= 12) {
        const options = [s, ...wrong];
        add({
          key: `${base}:listen`,
          group: 'listen',
          lesson,
          task: { id: `${base}:listen`, kind: 'listen', audio: s.greek, options: options.map((o) => o.greek), meanings: options.map((o) => o.russian), answer: 0 },
          sentences: [s],
          withTranslation: false,
          phrase: s,
          source: label,
        });
      }

      // Перевод: короткие фразы (плитки на лёгком). Подсказка — словарные формы слов.
      if (tokens.length >= 2 && tokens.length <= 7) {
        const own = new Set(tokens.map((t) => plain(t.text)));
        const spare = others.flatMap((o) => words(o.greek).map((t) => t.text.toLowerCase())).filter((w) => !own.has(plain(w)));
        const hint = [
          ...new Set(
            tokens
              .map((t) => lexicon.lookup(t))
              .filter((e) => e && !isServiceWord(e))
              .map((e) => e!.greek),
          ),
        ].join(', ');
        add({
          key: `${base}:tr`,
          group: 'translate',
          lesson,
          task: {
            id: `${base}:tr`,
            kind: 'translate',
            russian: s.russian,
            greek: [s.greek],
            decoys: decoys([...new Set(spare)], '', 2, `${base}:tr`, (a, b) => plain(a) === plain(b)),
            hint,
          },
          sentences: [s],
          withTranslation: false,
          phrase: s,
          source: label,
        });
      }

      // Формы: глагол в настоящем или прошедшем (будущее с θα — нет: θα γράφω тоже верно).
      const verb = tokens.find((t) => t.verb && t.verb.tense !== 'future');
      const m = verb?.verb;
      if (verb && m) {
        const p = m.persons[0]!;
        const table = m.tense === 'present' ? m.verb.greek.present : m.verb.greek.past;
        const otherTense = m.tense === 'present' ? m.verb.greek.past : m.verb.greek.present;
        const otherPerson = ((p + (p === 2 ? 3 : 2)) % 6) as Person;
        const thirdPerson = ((otherPerson + 1 === p ? otherPerson + 2 : otherPerson + 1) % 6) as Person;
        // Другое время в ловушках — только если оно уже встречалось; иначе — другие лица того же времени.
        const otherKnown = !tenses || tenses.has(m.tense === 'present' ? 'past' : 'present');
        const candidates = [firstForm(otherKnown ? otherTense[p] : table[thirdPerson]), firstForm(table[otherPerson])].map((f) => capitalize(f, verb.text));
        const options = [verb.text, ...candidates.filter((f, j, all) => plain(f) !== plain(verb.text) && all.findIndex((g) => plain(g) === plain(f)) === j)];
        if (options.length === 3) {
          const who = m.persons.map((x) => RUSSIAN_PRONOUNS[x]).join(' или ');
          add({
            key: `${base}:form`,
            group: 'form',
            lesson,
            task: {
              id: `${base}:form`,
              kind: 'gap',
              sentence: 1,
              word: verb.text,
              hint: `${m.verb.lemma}, ${who}, ${TENSE_LABELS[m.tense].toLowerCase()}`,
              options,
              meaning: firstSense(m.verb.translation),
            },
            sentences: [s],
            withTranslation: true,
            phrase: s,
            source: label,
          });
        }
      }
    });

    // 3. Сценки: вопросы на понимание, текст перед глазами.
    for (const text of material.texts) {
      text.questions.forEach((q, k) => {
        const key = `w:${id}:t:${text.id}:q:${k}`;
        add({
          key,
          group: 'text',
          lesson,
          task: { id: key, kind: 'choose', prompt: q.prompt, options: q.options, answer: q.answer, sentences: [1, text.sentences.length] },
          sentences: text.sentences,
          withTranslation: false,
          phrase: text.sentences[0]!,
          source: text.title === label ? label : `${label} · ${text.title}`,
        });
      });
    }
  }

  // Новичок: слова урока 1 — услышать и узнать написание, значение. В пуле всегда: дни новичка хранятся ключами,
  // и после первых шагов они должны открываться так же; в новые дни их не берём (buildDay).
  if (first) {
    // Слова урока 1 для новичка: те, что ещё не пришли из пройденного, — с уроком 0 (только в днях новичка).
    const novice = new Map<string, DailyTask>();
    addWords(novice, first.key, -1, first.sentences, 'Слова урока 1', lexicon);
    for (const [k, t] of novice) if (!pool.has(k)) pool.set(k, t);
    const forms = [
      ...new Map(
        first.sentences
          .flatMap((s) => words(s.greek))
          // Служебные слова (στη, της) на слух не различить — только слова от 4 букв.
          .filter((t) => [...t.text].length >= 4)
          .map((t) => [plain(t.text), t] as const),
      ).values(),
    ];
    for (const t of forms) {
      const entry = lexicon.lookup(t);
      if (!entry || isServiceWord(entry)) continue;
      const key = `au:${plain(t.text)}`;
      const wrong = decoys(forms, t, 2, key, (a, b) => plain(a.text) === plain(b.text));
      if (wrong.length < 2) continue;
      const options = [t, ...wrong];
      add({
        key,
        group: 'listen',
        lesson: -1,
        task: {
          id: key,
          kind: 'listen',
          audio: t.text,
          options: options.map((o) => o.text),
          meanings: options.map((o) => firstSense(lexicon.lookup(o)?.russian ?? '…')),
          answer: 0,
        },
        sentences: [],
        withTranslation: false,
        phrase: { greek: entry.greek, russian: entry.russian },
        source: 'Слова урока 1',
      });
    }
  }
  addAlphabet(pool, alphabet);
  return pool;
}

/**
 * Алфавит (урок 0): задания пройденных шагов курса чтения с их же вариантами (ошибки чтения, похожие на слух).
 * «Что прозвучало?» — на слух (у неверных вариантов нет смысла — на среднем уровне те же написания); остальное —
 * в часть «Слова». Ключ `r:шаг:N`.
 */
function addAlphabet(pool: Map<string, DailyTask>, drills: readonly AlphabetDrill[]) {
  for (const d of drills) {
    d.items.forEach((item, i) => {
      const key = `r:${d.id}:${i}`;
      const others = d.items.filter((x) => x.answer !== item.answer).map((x) => x.answer);
      const wrong = item.distractors?.length ? item.distractors.slice(0, 3) : decoys(others, item.answer, 3, key, (a, b) => a === b);
      if (wrong.length < 2) return;
      const options = [item.answer, ...wrong];
      const reading = d.question === 'Как читается?';
      const task: PracticeTask = d.listen
        ? { id: key, kind: 'listen', audio: item.speak ?? item.prompt, options, meanings: options, answer: 0 }
        : { id: key, kind: 'choose', prompt: reading ? `Как читается «${item.prompt}»?` : d.question === 'Какой звук?' ? `Какой звук у «${item.prompt}»?` : item.prompt, options, answer: 0 };
      pool.set(key, {
        key,
        group: d.listen ? 'listen' : 'word',
        lesson: 0,
        task,
        sentences: [],
        withTranslation: false,
        // В карточки при подсказке — только слово «Как читается» (у букв и звуков слова нет).
        phrase: reading && item.note ? { greek: item.prompt, russian: item.note } : { greek: '', russian: '' },
        source: 'Алфавит',
      });
    });
  }
}

/** «Что значит X?» — по словарным формам слов из фраз урока. */
function addWords(pool: Map<string, DailyTask>, id: string, lesson: number, sentences: readonly StorySentence[], label: string, lexicon: DailyLexicon) {
  const entries = new Map<string, { greek: string; russian: string }>();
  for (const s of sentences) {
    for (const t of lexicon.analyze(s.greek)) {
      if (!t.isWord) continue;
      const e = lexicon.lookup(t);
      if (!e || isServiceWord(e) || isName(e.russian) || plain(e.greek).replace(/\s/g, '').length < 3) continue;
      if (!entries.has(e.greek)) entries.set(e.greek, { greek: e.greek, russian: firstSense(e.russian) });
    }
  }
  const list = [...entries.values()];
  for (const e of list) {
    const key = `v:${id}:${e.greek}`;
    const wrong = decoys(list, e, 2, key, (a, b) => a.russian === b.russian);
    if (wrong.length < 2) continue;
    const options = [e, ...wrong].map((x) => x.russian);
    pool.set(key, {
      key,
      group: 'word',
      lesson,
      task: { id: key, kind: 'choose', prompt: `Что значит «${e.greek}»?`, options, answer: 0 },
      sentences: [],
      withTranslation: false,
      phrase: e,
      source: label,
    });
  }
}

// ---------- день ----------

export interface DayInput {
  date: string;
  pool: ReadonlyMap<string, DailyTask>;
  /** Урок, который ученик проходит сейчас (последний начатый): его материала в дне больше. */
  current?: number;
  /** Ошибки последней недели (ключи): до двух в день. */
  mistakes: readonly string[];
  /** Задания других дней этой недели: без повторов, где хватает материала. */
  usedThisWeek: ReadonlySet<string>;
  /** Карточки ученика (id): пора повторить — по сроку; новые — по порядку добавления. Часть «Слова» — из них. */
  cards?: { due: readonly string[]; fresh: readonly string[] };
}

/** Новых слов в день: знакомство и проверка — два задания на слово. */
export const DAILY_NEW_WORDS = 2;
/** Ключи заданий-карточек: `ci:id` — знакомство, `c:id` — проверка (ступень — по прочности слова). */
export const cardKeyOf = (id: string, intro = false) => `${intro ? 'ci' : 'c'}:${id}`;
export const parseCardKey = (key: string): { id: string; intro: boolean } | undefined => {
  const m = /^(ci?):(.+)$/.exec(key);
  return m ? { id: m[2]!, intro: m[1] === 'ci' } : undefined;
};

/**
 * Часть «Слова» из карточек: сначала то, что пора повторить; осталось место — новые слова (знакомство в начале
 * части, проверка — в конце, чтобы между ними прошло несколько заданий).
 */
function cardKeys(cards: NonNullable<DayInput['cards']>, size: number): string[] {
  const fresh = cards.fresh.slice(0, Math.min(DAILY_NEW_WORDS, Math.floor(Math.max(0, size - cards.due.length) / 2)));
  const due = cards.due.slice(0, size - fresh.length * 2);
  return [...fresh.map((id) => cardKeyOf(id, true)), ...due.map((id) => cardKeyOf(id)), ...fresh.map((id) => cardKeyOf(id))];
}

/**
 * Собрать день: ключи заданий по частям (DAY_PARTS). Одна дата и тот же прогресс — тот же набор.
 * Каждая часть набирается до своего размера; не хватило материала в одной — добирают другие, чтобы день не худел.
 */
export function buildDay({ date, pool, current, mistakes, usedThisWeek, cards }: DayInput): string[] {
  const picked = new Map<string, string[]>(DAY_PARTS.map((p) => [p.id, []]));
  // Часть «Слова» — сначала карточки ученика (интервальные повторения); не хватило — слова уроков.
  if (cards) picked.get('word')!.push(...cardKeys(cards, DAY_PARTS.find((p) => p.id === 'word')!.size));
  const has = (k: string) => [...picked.values()].some((ks) => ks.includes(k));
  const total = () => [...picked.values()].reduce((n, ks) => n + ks.length, 0);
  /** Взять задание в его часть; `force` — сверх размера части (добор). */
  const take = (k: string, force = false) => {
    const t = pool.get(k);
    if (!t || has(k) || total() >= DAY_SIZE) return false;
    const part = partOf(t);
    const keys = picked.get(part.id)!;
    if (!force && keys.length >= part.size) return false;
    keys.push(k);
    return true;
  };
  // Слова урока 1 для новичка (−1) — только пока ничего не пройдено (ни урок, ни алфавит).
  const all = [...pool.values()].filter((t) => current === undefined || t.lesson !== -1);
  /** Свежие — сначала, повторы недели — в запас; урок «сейчас» — вдвое чаще прошлых. */
  const ordered = (tasks: readonly DailyTask[], seed: string) => {
    const fresh = tasks.filter((t) => !usedThisWeek.has(t.key));
    const used = tasks.filter((t) => usedThisWeek.has(t.key));
    const weave = (xs: readonly DailyTask[]) => {
      const now = shuffled(
        xs.filter((t) => t.lesson === current),
        `${seed}:now`,
      );
      const past = shuffled(
        xs.filter((t) => t.lesson !== current),
        `${seed}:past`,
      );
      const out: DailyTask[] = [];
      while (now.length || past.length) {
        out.push(...now.splice(0, 2), ...past.splice(0, 1));
      }
      return out;
    };
    return [...weave(fresh), ...weave(used)].map((t) => t.key);
  };

  // Сначала ошибки недели — в свои части.
  shuffled(mistakes, `${date}:mistakes`)
    .slice(0, 3)
    .forEach((k) => take(k));
  // Остальное — каждая часть из своих групп.
  const queues = new Map(
    DAY_PARTS.map((p) => [
      p.id,
      ordered(
        all.filter((t) => p.groups.includes(t.group)),
        `${date}:mix:${p.id}`,
      ),
    ]),
  );
  for (const p of DAY_PARTS) {
    for (const k of queues.get(p.id)!) if (picked.get(p.id)!.length < p.size) take(k);
  }
  // Добор: где материала не хватило, день добирают части с запасом — по одному по кругу.
  const start = Math.floor(seeded(`${date}:start`)() * DAY_PARTS.length);
  for (let round = 0; total() < DAY_SIZE && [...queues.values()].some((q) => q.some((k) => !has(k))); round++) {
    const q = queues.get(DAY_PARTS[(start + round) % DAY_PARTS.length]!.id)!;
    const k = q.find((x) => !has(x));
    if (k) take(k, true);
  }
  return DAY_PARTS.flatMap((p) => picked.get(p.id)!);
}
