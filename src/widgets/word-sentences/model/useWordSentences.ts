import { useMemo } from 'react';
import { analyzePhrase, lookupToken } from '@/features/card-add';
import type { SentenceSource } from '@/features/card-training';
import { useStudiedLessons } from '@/features/lesson-progress';
import { buildSentenceIndex } from '../lib';

const LEXICON = { analyze: analyzePhrase, lookup: lookupToken };

/**
 * Фразы для карточек — только из пройденного: фразы и сценки пройденных шагов уроков
 * (решение владельца, 2026-12-18; раньше — прочитанные шаги глав и материал недели).
 */
export function useWordSentences(): SentenceSource {
  const studied = useStudiedLessons();
  return useMemo(() => buildSentenceIndex(studied, LEXICON), [studied]);
}
