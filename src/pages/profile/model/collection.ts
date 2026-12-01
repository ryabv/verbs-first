import { PLANNED_LESSONS, SCENE_LESSONS } from '@/entities/lesson';
import { vesselOfMonth, type Vessel } from '@/entities/vessel';
import { lessonState } from '@/features/lesson-progress';
import { DAILY_START, monthOf, monthSummary, shiftMonth, todayKey, useAssembledMonths, useDailyDays } from '@/features/daily';

export interface VesselItem {
  month: string;
  vessel: Vessel;
  /** Найдено черепков и сколько всего (по дням месяца). */
  found: number;
  total: number;
  /** Все черепки найдены. */
  complete: boolean;
  /** Сосуд собран (черепки все и нажато «Собрать»). */
  built: boolean;
}

/** Медальон урока: урок пройден целиком — медальон получен. */
export interface MedalItem {
  lesson: number;
  title: string;
  /** Пройдено шагов и сколько всего; урока ещё нет — 0 из 0. */
  done: number;
  total: number;
  /** Урок уже есть (иначе — место под будущий). */
  written: boolean;
}

export interface Collection {
  /** Месяцы ежедневных, свежий первым. */
  vessels: VesselItem[];
  medals: MedalItem[];
  counts: Record<'vessels' | 'medals', { got: number; of: number }>;
  total: number;
}

/** Месяцы ежедневных — с первого по текущий. */
function dailyMonths(today: string): string[] {
  const months: string[] = [];
  for (let m = monthOf(DAILY_START); m <= monthOf(today); m = shiftMonth(m, 1)) months.push(m);
  return months;
}

/** Всё собранное — из уже существующего прогресса (docs/product/collection.md). */
export function useCollection(): Collection {
  const days = useDailyDays();
  const today = todayKey();
  const months = dailyMonths(today);
  const assembled = useAssembledMonths(months);
  const vessels = months
    .map((month, i): VesselItem => {
      const s = monthSummary(month, days, today);
      return { month, vessel: vesselOfMonth(month), found: s.found.length, total: s.total, complete: s.complete, built: Boolean(assembled[i]) && s.complete };
    })
    .toReversed();
  const medals = [
    ...SCENE_LESSONS.map((lesson, i): MedalItem => {
      const st = lessonState(i + 1)!;
      return { lesson: i + 1, title: lesson.title, done: st.done, total: st.total, written: true };
    }),
    ...PLANNED_LESSONS.map((p, i): MedalItem => ({ lesson: SCENE_LESSONS.length + i + 1, title: p.title, done: 0, total: 0, written: false })),
  ];
  const counts = {
    vessels: { got: vessels.filter((v) => v.built).length, of: vessels.length },
    medals: { got: medals.filter((m) => m.written && m.done === m.total).length, of: medals.length },
  };
  return { vessels, medals, counts, total: counts.vessels.got + counts.medals.got };
}

/** Разложить по группам с сохранением порядка: год. */
export function groupBy<T, K>(list: readonly T[], key: (x: T) => K): [K, T[]][] {
  const groups = new Map<K, T[]>();
  for (const x of list) {
    const k = key(x);
    const g = groups.get(k);
    if (g) g.push(x);
    else groups.set(k, [x]);
  }
  return [...groups];
}
