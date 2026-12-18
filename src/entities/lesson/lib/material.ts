import type { Course, LessonStep, Phrase } from '../model/types';

/** Вопрос к сценке: варианты по-русски, верный — `answer`. */
export interface MaterialQuestion {
  prompt: string;
  options: string[];
  answer: number;
}

/** Сценка урока с вопросами — для чтения и вопросов на понимание. */
export interface MaterialText {
  id: string;
  title: string;
  sentences: Phrase[];
  questions: MaterialQuestion[];
}

/** Материал урока для повторения (ежедневные, фразы карточек): фразы и сценки пройденных шагов. */
export interface LessonMaterial {
  /** Номер урока (с 1). */
  lesson: number;
  /** Подпись источника: «Урок 1». */
  label: string;
  /** Отдельные фразы: примеры слов, фразы из плиток и пропусков, реплики сценки, пример рассказа о себе. */
  sentences: Phrase[];
  texts: MaterialText[];
}

/** Реплика диалога без тире: «— Καλημέρα!» → «Καλημέρα!». */
const line = (s: string) => s.replace(/^—\s*/, '');
/** Пропуск с переводом: «Η Ελένη ___ καφέ. — Элени пьёт кофе.» → русская часть. */
const GAP = /^.*___.* — (.+)$/;

function phrasesOf(step: LessonStep): Phrase[] {
  switch (step.kind) {
    case 'vocab':
      return step.items.flatMap((i) => (i.example ? [i.example] : []));
    case 'tiles':
      return step.items.map((i) => ({ greek: i.greek, russian: i.russian }));
    case 'choice':
      return step.items.flatMap((i) => {
        const m = GAP.exec(i.prompt);
        return m && i.speak ? [{ greek: i.speak, russian: m[1]! }] : [];
      });
    case 'text':
      return step.sentences.map((s) => ({ greek: line(s.greek), russian: line(s.russian) })).filter((s) => s.greek && s.russian);
    case 'composition':
      return step.composition.sample;
    case 'story':
      return step.examples ?? [];
    default:
      return [];
  }
}

/**
 * Материал урока-сценки из пройденных шагов (`done` — id шагов; не задано — весь урок). Вопросы к сценке — шаг
 * `choice` сразу после сценки (вопросы по-русски, без озвучки); идут в дело, когда пройдены и сценка, и вопросы.
 */
export function lessonMaterial(n: number, course: Course, done?: ReadonlySet<string>): LessonMaterial {
  const passed = (s: LessonStep) => !done || done.has(s.id);
  const seen = new Set<string>();
  const sentences: Phrase[] = [];
  const texts: MaterialText[] = [];
  course.steps.forEach((step, i) => {
    if (!passed(step)) return;
    for (const p of phrasesOf(step)) {
      if (seen.has(p.greek)) continue;
      seen.add(p.greek);
      sentences.push(p);
    }
    const next = course.steps[i + 1];
    if (step.kind === 'text' && next?.kind === 'choice' && passed(next) && next.items.every((q) => !q.speak)) {
      texts.push({
        id: step.id,
        title: step.title,
        sentences: step.sentences.map((s) => ({ greek: s.greek, russian: s.russian })),
        questions: next.items.map((q) => ({ prompt: q.prompt, options: [q.answer, ...(q.distractors ?? [])], answer: 0 })),
      });
    }
  });
  return { lesson: n, label: `Урок ${n}`, sentences, texts };
}
