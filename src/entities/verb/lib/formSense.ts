import { VERBS } from '../data/verbs';
import { RUSSIAN_PRONOUNS } from '../model/labels';
import { PERSONS, type Person, type Tense } from '../model/types';

/** Где искать форму: настоящее, прошедшее, совершенная основа (после θα — будущее). */
const SOURCES: readonly ['present' | 'past' | 'perfective', Tense][] = [
  ['present', 'present'],
  ['past', 'past'],
  ['perfective', 'future'],
];

/**
 * Значение формы глагола из таблицы: είσαι — «(ты) есть», μένεις — «живёшь», έμεινε — «(он / она) жил(а)».
 * Местоимение — в скобках, когда без него лицо не узнать (та же русская форма у другого лица). Словарная форма
 * или глагол не из таблицы — undefined: значение — перевод слова.
 */
export function verbFormSense(lemma: string, form: string): string | undefined {
  const verb = Object.values(VERBS).find((v) => v.lemma === lemma);
  const f = form.toLowerCase();
  if (!verb || f === lemma) return undefined;
  for (const [greekKey, tense] of SOURCES) {
    const greek = verb.greek[greekKey];
    const russian = verb.russian[tense];
    const persons = PERSONS.filter((p) => greek[p].split('/').includes(f));
    if (persons.length === 0) continue;
    const words = [...new Set(persons.map((p) => russian[p]))];
    const ambiguous = persons.some((p) => PERSONS.some((q) => !persons.includes(q) && russian[q] === russian[p]));
    const who = ambiguous ? `(${persons.map((p: Person) => RUSSIAN_PRONOUNS[p]).join(', ')}) ` : '';
    return who + words.join(' / ');
  }
  return undefined;
}
