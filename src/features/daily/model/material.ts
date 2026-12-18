import type { LessonMaterial } from '@/entities/lesson';
import { knownGrammar, type Tense, type TextToken } from '@/entities/verb';

/**
 * Времена, которые ученик уже встречал в пройденных шагах уроков: ловушки «формы» — только в них
 * (решение владельца, 2026-11-27: правила — из пройденного, по шагам).
 */
export function knownTenses(material: readonly LessonMaterial[], analyze: (text: string) => TextToken[]): ReadonlySet<Tense> {
  const all = material.flatMap((m) => [...m.sentences, ...m.texts.flatMap((t) => t.sentences)]);
  return knownGrammar(all.flatMap((s) => analyze(s.greek))).tenses;
}
