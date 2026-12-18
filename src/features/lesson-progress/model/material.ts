import { useMemo, useSyncExternalStore } from 'react';
import { READING_COURSE } from '@/entities/alphabet';
import { lessonMaterial, readingMaterial, SCENE_LESSONS, type LessonMaterial, type LessonStep } from '@/entities/lesson';
import { LIBRARY_TEXTS, useReadTexts } from '@/entities/library';
import { TALES } from '@/entities/tale';
import { table } from '@/shared/lib/db';
import { progressKey } from './storage';

const rows = table('lesson_progress');

/**
 * Пройденное в уроках-сценках (реактивно): материал только из пройденных шагов, начатые уроки по порядку.
 * Источник ежедневных и фраз карточек (решение владельца, 2026-12-18; раньше — прочитанные шаги глав).
 */
export function useStudiedLessons(): LessonMaterial[] {
  const all = useSyncExternalStore(rows.subscribe, rows.all, rows.all);
  return useMemo(
    () =>
      SCENE_LESSONS.flatMap((course, i) => {
        const done = new Set(all.find((r) => r.id === progressKey.scene(i + 1))?.completed ?? []);
        return done.size > 0 ? [lessonMaterial(i + 1, course, done)] : [];
      }),
    [all],
  );
}

/** Задание курса чтения с вариантами: «Как читается?», «Что прозвучало?», «Какой звук?». */
export type AlphabetDrill = Extract<LessonStep, { kind: 'choice' }>;

/**
 * Пройденные задания алфавита (урок 0, реактивно): ученик начал алфавит — его пройденные задания идут в ежедневные
 * (решение владельца, 2026-12-18).
 */
export function useStudiedAlphabet(): AlphabetDrill[] {
  const all = useSyncExternalStore(rows.subscribe, rows.all, rows.all);
  return useMemo(() => {
    const done = new Set(all.find((r) => r.id === progressKey.reading)?.completed ?? []);
    return READING_COURSE.steps.filter((s): s is AlphabetDrill => s.kind === 'choice' && done.has(s.id));
  }, [all]);
}

/** Урок 1 целиком — материал новичка для ежедневных (слова, «услышь слово»), пока не пройден ни один шаг. */
export const FIRST_LESSON: LessonMaterial = lessonMaterial(1, SCENE_LESSONS[0]!);

/**
 * Прочитанное (реактивно): сказки, дочитанные до конца, и тексты с отметкой «Прочитано». Прочитал — тренируй:
 * их фразы и вопросы идут в ежедневные и фразы карточек (решение владельца, 2026-12-18).
 */
export function useReadMaterial(): LessonMaterial[] {
  const all = useSyncExternalStore(rows.subscribe, rows.all, rows.all);
  const texts = useReadTexts();
  return useMemo(() => {
    const done = new Set(all.filter((r) => r.completed.includes('read')).map((r) => r.id));
    const tales = TALES.filter((t) => done.has(progressKey.tale(t.id))).map((t) =>
      readingMaterial(`tale${t.id}`, `Сказка «${t.titleRu}»`, t.sentences),
    );
    const read = new Set(texts);
    const library = LIBRARY_TEXTS.filter((t) => read.has(t.id)).map((t) =>
      readingMaterial(`x:${t.id}`, `Текст «${t.title}»`, t.sentences, t.questions),
    );
    return [...tales, ...library];
  }, [all, texts]);
}
