import type { VocabItem } from '@/entities/lesson';
import { getVerb } from '@/entities/verb';
import { wordIn } from '@/features/card-add';
import { SpeakButton } from '@/features/pronounce';
import type { DeckRef } from '@/entities/card';
import styles from './Lesson.module.css';

const PERSONS = ['я', 'ты', 'он, она', 'мы', 'вы', 'они'];

/** Основа — общее начало всех форм (μέν-ω, μέν-εις…); остальное — окончание. */
function stemLength(forms: readonly string[]): number {
  let n = 0;
  while (forms.every((f) => f[n] !== undefined && f[n] === forms[0]![n])) n++;
  return n;
}

/** Глагол словарной формой: формы настоящего — из словаря глаголов (у είστε — без варианта через «/»). */
export function vocabWord(item: VocabItem): { greek: string; russian: string; forms?: readonly string[] } | undefined {
  if (item.kind !== 'verb') return { greek: item.greek, russian: item.russian };
  const verb = getVerb(item.verbId);
  return verb && { greek: verb.lemma, russian: verb.translation, forms: verb.greek.present.map((f) => f.split('/')[0]!) };
}

/** Новые глаголы и слова урока: слово, перевод, озвучка; у глагола — шесть форм настоящего, каждая со своей озвучкой; пример. */
interface Props {
  items: readonly VocabItem[];
  deck: DeckRef;
  endings?: readonly { ending: string; who: string }[];
  endingsNote?: string;
}

export function VocabList({ items, deck, endings, endingsNote }: Props) {
  const word = wordIn(deck);
  return (
    <>
      {endings && (
        <section className={styles.endings} aria-label="Окончания">
          <h2 className={styles.endingsTitle}>Окончание — кто делает</h2>
          <dl className={styles.endingsList}>
            {endings.map((e) => (
              <div key={e.ending}>
                <dt lang="el">
                  <span className={styles.ending}>-{e.ending}</span>
                </dt>
                <dd>{e.who}</dd>
              </div>
            ))}
          </dl>
          {endingsNote && <p className={styles.endingsNote}>{endingsNote}</p>}
        </section>
      )}
      <ul className={styles.vocab}>
      {items.map((item, i) => {
        const w = vocabWord(item);
        if (!w) return null;
        const special = item.kind === 'verb' ? item.special : undefined;
        const stem = w.forms && !special ? stemLength(w.forms) : 0;
        return (
          <li key={i} className={styles.word}>
            <div className={styles.wordHead}>
              <span lang="el" className={styles.wordGreek}>
                {word(w.greek.replace(/…$/, ''), w.russian)}
              </span>
              <SpeakButton text={w.greek.replace(/…$/, '')} />
              <span className={styles.wordRu}>{w.russian}</span>
              {special && <span className={styles.special}>особый</span>}
            </div>
            {w.forms && (
              <dl className={w.forms.some((f) => f.length > 10) ? `${styles.forms} ${styles.long}` : styles.forms}>
                {[0, 1, 2, 3, 4, 5].map((k) => (
                  <div key={k}>
                    <dt>{PERSONS[k]}</dt>
                    <dd lang="el">
                      <span>
                        {stem > 0 ? (
                          <>
                            {w.forms![k]!.slice(0, stem)}
                            <span className={styles.ending}>{w.forms![k]!.slice(stem)}</span>
                          </>
                        ) : (
                          w.forms![k]
                        )}
                      </span>{' '}
                      <SpeakButton text={w.forms![k]!} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {special && <p className={styles.specialNote}>{special}</p>}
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
    </>
  );
}
