import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import type { DeckRef } from '@/entities/card';
import { getTale, TALES } from '@/entities/tale';
import { Phrase, Word } from '@/features/card-add';
import { progressKey, writeProgress } from '@/features/lesson-progress';
import { SpeakButton } from '@/features/pronounce';
import { routes } from '@/shared/config/routes';
import { Breadcrumbs } from '@/shared/ui/breadcrumbs';
import { buttonClassName } from '@/shared/ui/button';
import { Arrow, Check, Meander } from '@/shared/ui/ornament';
import { taleRead } from './StoryPage';
import styles from './Tale.module.css';

/** Слова сказок — в свой набор карточек. */
const TALES_DECK: DeckRef = { id: 'tales', title: 'Из сказок' };
const talesDeck = () => TALES_DECK;

/**
 * /tale/:id — сказка: сначала слова сказки, потом текст по фразам — озвучка, слово по нажатию, перевод по кнопке.
 * Дочитали до конца — сказка прочитана (точка на карте с галочкой).
 */
export function TalePage() {
  const { taleId } = useParams();
  const tale = getTale(Number(taleId));
  const [read, setRead] = useState(() => (tale ? taleRead(tale.id) : false));
  const [shown, setShown] = useState<ReadonlySet<number>>(() => new Set());
  const [allShown, setAllShown] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Конец текста на экране — сказка прочитана.
  useEffect(() => {
    const el = endRef.current;
    if (!tale || read || !el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      writeProgress(progressKey.tale(tale.id), { completed: ['read'] });
      setRead(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [tale, read]);

  if (!tale) return <Navigate to={routes.story()} replace />;
  const next = TALES.find((t) => t.id === tale.id + 1);
  const toggle = (i: number) =>
    setShown((prev) => {
      const s = new Set(prev);
      if (s.has(i)) s.delete(i);
      else s.add(i);
      return s;
    });

  return (
    <article className={styles.page}>
      <header className={styles.head}>
        <Breadcrumbs items={[{ label: 'Сказки', to: routes.story() }, { label: tale.titleRu }]} />
        <p className={styles.kicker}>Сказка · {tale.place.name}</p>
        <h1 className={styles.title} lang="el">
          {tale.title}
        </h1>
        <p className={styles.subtitle}>{tale.titleRu}</p>
        <p className={styles.lead}>{tale.teaser}</p>
      </header>

      <section className={styles.words} aria-labelledby="tale-words">
        <h2 id="tale-words" className={styles.sectionTitle}>
          Слова сказки
        </h2>
        <p className={styles.note}>Новые слова — до текста. Нажмите на слово — перевод и «в карточки».</p>
        <ul className={styles.wordList}>
          {tale.words.map((w) => (
            <li key={w.greek}>
              <span lang="el">
                <Word greek={w.greek} russian={w.russian} deck={TALES_DECK} />
              </span>
              <SpeakButton text={w.greek} />
              <span className={styles.wordRu}>{w.russian}</span>
            </li>
          ))}
        </ul>
      </section>

      <Meander className={styles.meander} />

      <section aria-label="Текст сказки">
        <div className={styles.textHead}>
          <SpeakButton text={tale.sentences.map((s) => s.greek).join(' ')} label="Слушать всё" />
          <button type="button" className={styles.toggleAll} aria-pressed={allShown} onClick={() => setAllShown((v) => !v)}>
            {allShown ? 'Скрыть перевод' : 'Показать перевод'}
          </button>
        </div>
        <ol className={styles.text}>
          {tale.sentences.map((s, i) => {
            const open = allShown || shown.has(i);
            return (
              <li key={s.greek} className={styles.sentence}>
                <span className={styles.greek}>
                  <Phrase greek={s.greek} russian={s.russian} deck={TALES_DECK} wordDeck={talesDeck} after={<SpeakButton text={s.greek} />} />
                </span>
                {!allShown && (
                  <button type="button" className={styles.translate} aria-expanded={open} onClick={() => toggle(i)}>
                    перевод
                  </button>
                )}
                {open && <span className={styles.russian}>{s.russian}</span>}
              </li>
            );
          })}
        </ol>
      </section>

      <div ref={endRef} className={styles.end}>
        {read && (
          <p className={styles.done}>
            Сказка прочитана <Check />
          </p>
        )}
        <div className={styles.actions}>
          {next ? (
            <Link to={routes.tale(next.id)} className={buttonClassName('primary')}>
              Следующая: {next.titleRu} <Arrow />
            </Link>
          ) : null}
          <Link to={routes.story()} className={buttonClassName(next ? 'secondary' : 'primary')}>
            К карте сказок
          </Link>
        </div>
        <p className={styles.sources}>
          Откуда сюжет:{' '}
          {tale.sources.map((src, i) => (
            <span key={src.url}>
              {i > 0 && ' · '}
              <a href={src.url} target="_blank" rel="noreferrer">
                {src.title}
              </a>
            </span>
          ))}
          . Текст — пересказ для учебного чтения.
        </p>
      </div>
    </article>
  );
}
