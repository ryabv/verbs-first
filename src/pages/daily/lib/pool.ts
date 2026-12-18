import { useMemo } from 'react';
import { SCENE_LESSONS } from '@/entities/lesson';
import { STORY_LEVELS, type StoryLevel } from '@/entities/story';
import { analyzePhrase, lookupToken } from '@/features/card-add';
import { buildPool, knownTenses, type DailyLexicon } from '@/features/daily';
import { FIRST_LESSON, lessonState, useReadMaterial, useStudiedAlphabet, useStudiedLessons } from '@/features/lesson-progress';
import { seededShuffle } from '@/shared/lib/random';

/** Словарь сайта для сборки дня (features/daily получает его отсюда: фичи не импортируют друг друга). */
export const LEXICON: DailyLexicon = { analyze: analyzePhrase, lookup: lookupToken };

/**
 * Задания, доступные ученику: из пройденных шагов уроков и алфавита (новичку — слова урока 1). `current` — последний
 * начатый урок (0 — алфавит): его материала в дне больше.
 */
export function useDailyPool() {
  const studied = useStudiedLessons();
  const read = useReadMaterial();
  const alphabet = useStudiedAlphabet();
  return useMemo(() => {
    // Прочитанные сказки и тексты — тоже материал дня (решение владельца, 2026-12-18): прочитал — тренируй.
    const material = [...studied, ...read];
    const pool = buildPool({ material, tenses: knownTenses(material, LEXICON.analyze), first: FIRST_LESSON, alphabet, lexicon: LEXICON });
    // Урок «сейчас» — последний начатый; начат только алфавит — алфавит (урок 0).
    return { current: studied.at(-1)?.lesson ?? (alphabet.length > 0 ? 0 : undefined), pool };
  }, [studied, read, alphabet]);
}

/**
 * Потолок уровня ежедневных — по пройденным урокам, без настройки (docs/product/daily.md): ни одного урока
 * целиком — лёгкий, один-два — средний, три и больше — сложный. Задания дня — смесь уровней до него (`dayLevels`).
 */
export function useDailyLevel(): StoryLevel {
  useStudiedLessons(); // подписка: прошли шаг — потолок пересчитается
  const finished = SCENE_LESSONS.filter((_, i) => {
    const st = lessonState(i + 1);
    return st !== undefined && st.done === st.total;
  }).length;
  return STORY_LEVELS[finished >= 3 ? 2 : finished >= 1 ? 1 : 0]!;
}

/** Доли лёгких, средних и сложных заданий в дне по потолку (решение владельца): большая часть — лёгкие. */
const MIX: Record<StoryLevel, readonly [number, number, number]> = {
  light: [1, 0, 0],
  medium: [0.7, 0.3, 0],
  hard: [0.5, 0.3, 0.2],
};

/**
 * Уровень каждого задания дня: доли — по `MIX`, какие задания строже — по сиду даты (детерминированно: тот же день —
 * те же уровни).
 */
export function dayLevels(date: string, keys: readonly string[], top: StoryLevel): Map<string, StoryLevel> {
  const [, medium, hard] = MIX[top];
  const nHard = Math.round(keys.length * hard);
  const nMedium = Math.round(keys.length * medium);
  return new Map(
    seededShuffle(keys, `levels:${date}`).map((k, i): [string, StoryLevel] => [k, i < nHard ? 'hard' : i < nHard + nMedium ? 'medium' : 'light']),
  );
}
