import { useMemo } from 'react';
import { analyzePhrase, lookupToken } from '@/features/card-add';
import type { SentenceSource } from '@/features/card-training';
import { useReadMaterial, useStudiedLessons } from '@/features/lesson-progress';
import { buildSentenceIndex } from '../lib';

const LEXICON = { analyze: analyzePhrase, lookup: lookupToken };

/**
 * Фразы для карточек — только из пройденного: фразы и сценки пройденных шагов уроков
 * и прочитанные сказки и тексты (решение владельца, 2026-12-18; раньше — прочитанные шаги глав и материал недели).
 */
export function useWordSentences(): SentenceSource {
  const studied = useStudiedLessons();
  const read = useReadMaterial();
  return useMemo(() => buildSentenceIndex([...studied, ...read], LEXICON), [studied, read]);
}
