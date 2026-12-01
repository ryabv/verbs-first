import { READING_COURSE } from '@/entities/alphabet';
import { SCENE_LESSONS, type Course } from '@/entities/lesson';
import { progressKey, readProgress } from './storage';

export interface LessonState {
  /** Номер урока (с 1). */
  n: number;
  lesson: Course;
  done: number;
  total: number;
  /** Номер первого непройденного шага (с 1); урок пройден — 1. */
  nextStep: number;
}

/** Сколько шагов урока-сценки пройдено и с какого продолжать. */
export function lessonState(n: number): LessonState | undefined {
  const lesson = SCENE_LESSONS[n - 1];
  if (!lesson) return undefined;
  const completed = new Set(readProgress(progressKey.scene(n)).completed);
  const done = lesson.steps.filter((s) => completed.has(s.id)).length;
  const first = lesson.steps.findIndex((s) => !completed.has(s.id));
  return { n, lesson, done, total: lesson.steps.length, nextStep: first === -1 ? 1 : first + 1 };
}

/** Урок «сейчас»: первый непройденный, а если все пройдены — последний. */
export function currentLesson(): LessonState {
  const all = SCENE_LESSONS.map((_, i) => lessonState(i + 1)!);
  return all.find((s) => s.done < s.total) ?? all.at(-1)!;
}

/** Доля пройденных шагов алфавита (курс чтения, урок 0). */
export function alphabetPart(): number {
  const done = new Set(readProgress(progressKey.reading).completed);
  return READING_COURSE.steps.filter((s) => done.has(s.id)).length / READING_COURSE.steps.length;
}

/** Новичку — сначала алфавит: ни один урок не начат и алфавит не пройден (docs/product/home.md). */
export function startWithAlphabet(): boolean {
  return alphabetPart() < 1 && SCENE_LESSONS.every((_, i) => (lessonState(i + 1)?.done ?? 0) === 0);
}
