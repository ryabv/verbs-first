import type { VocabItem } from '@/entities/lesson';
import { getVerb } from '@/entities/verb';
import { wordIn } from '@/features/card-add';
import { SpeakButton } from '@/features/pronounce';
import type { DeckRef } from '@/entities/card';
import styles from './Urok.module.css';

const PERSONS = ['я', 'ты', 'он, она', 'мы', 'вы', 'они'];

/** Глагол словарной формой: формы настоящего — из словаря глаголов (у είστε — без варианта через «/»). */
export function vocabWord(item: VocabItem): { greek: string; russian: string; forms?: readonly string[] } | undefined {
  if (item.kind !== 'verb') return { greek: item.greek, russian: item.russian };
  const verb = getVerb(item.verbId);
  return verb && { greek: verb.lemma, russian: verb.translation, forms: verb.greek.present.map((f) => f.split('/')[0]!) };
}

/** Новые глаголы и слова урока: слово, перевод, озвучка; у глагола — шесть форм настоящего; пример. */
export function VocabList({ items, deck }: { items: readonly VocabItem[]; deck: DeckRef }) {
  const word = wordIn(deck);
  return (
    <ul className={styles.vocab}>
      {items.map((item, i) => {
        const w = vocabWord(item);
        if (!w) return null;
        return (
          <li key={i} className={styles.word}>
            <div className={styles.wordHead}>
              <span lang="el" className={styles.wordGreek}>
                {word(w.greek.replace(/…$/, ''), w.russian)}
              </span>
              <SpeakButton text={w.greek.replace(/…$/, '')} />
              <span className={styles.wordRu}>{w.russian}</span>
            </div>
            {w.forms && (
              <dl className={styles.forms}>
                {[0, 3, 1, 4, 2, 5].map((k) => (
                  <div key={k}>
                    <dt>{PERSONS[k]}</dt>
                    <dd lang="el">{w.forms![k]}</dd>
                  </div>
                ))}
              </dl>
            )}
            {item.example && (
              <div className={styles.example}>
                <span lang="el">{word(item.example.greek, item.example.russian)}</span>
                <SpeakButton text={item.example.greek} />
                <span className={styles.exampleRu}>{item.example.russian}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
