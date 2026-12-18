import { DICTIONARY } from '../data/words';

/** Значение формы слова, если у слова оно своё у каждой формы (`senses`): το — «артикль среднего рода». */
export function formSense(greek: string, form: string): string | undefined {
  return DICTIONARY.find((e) => e.greek === greek)?.senses?.[form.toLowerCase()];
}
