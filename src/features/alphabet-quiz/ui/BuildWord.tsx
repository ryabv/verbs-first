import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReadingExample } from '@/entities/alphabet';
import { speak, useSpeechPending } from '@/shared/lib/speech';
import { useStepNav, type InnerNav } from '@/shared/lib/step-nav';
import { Button } from '@/shared/ui/button';
import { SpeakerIcon } from '@/shared/ui/icon';
import { ProgressBar } from '@/shared/ui/progress-bar';
import styles from './Reading.module.css';

/** После скольких неудачных попыток показать слово. */
const HINT_AFTER = 2;

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

interface Props {
  words: readonly ReadingExample[];
  /** Лишние буквы-ловушки: добавляются к буквам слова. */
  extra: string;
  onComplete?: () => void;
}

/** Круг: order — слова (все или только с ошибкой), index — место в нём, missed — слова с неудачной попыткой. */
function fresh(order: readonly number[]) {
  return { order, index: 0, solved: new Set<number>(), mistakes: 0, missed: [] as number[] };
}

/**
 * «Собери слово»: слово звучит и написано русскими буквами — собрать его из плиток. Внутри шага курса «Назад» / «Дальше»
 * страницы листают слова (`useStepNav`): назад — к прошлому слову (собранное остаётся собранным); «Дальше» неактивна,
 * пока слово не собрано.
 */
export function BuildWord({ words, extra, onComplete }: Props) {
  const [round, setRound] = useState(0);
  const [st, setSt] = useState(() => fresh(words.map((_, i) => i)));
  const { order, index, solved, mistakes, missed } = st;

  const restart = (only?: readonly number[]) => {
    setSt(fresh(only ?? words.map((_, i) => i)));
    setRound((r) => r + 1);
  };
  const onSolved = () => {
    const next = new Set(solved).add(index);
    setSt({ ...st, solved: next });
    if (next.size === order.length) onComplete?.();
    nav?.focusNext();
  };
  const onMistake = () =>
    setSt((s) => {
      const w = s.order[s.index]!;
      return { ...s, mistakes: s.mistakes + 1, missed: s.missed.includes(w) ? s.missed : [...s.missed, w] };
    });

  const stepNav = useMemo((): InnerNav | null => {
    const back = index > 0 ? () => setSt({ ...st, index: index - 1 }) : undefined;
    if (index >= order.length) return { back };
    return { back, next: () => setSt({ ...st, index: index + 1 }), nextDisabled: !solved.has(index) };
  }, [st, index, solved, order.length]);
  const nav = useStepNav(stepNav);

  const at = order[index];
  const word = at === undefined ? undefined : words[at];
  return (
    <div className={styles.build}>
      <div className={styles.progress}>
        <ProgressBar value={solved.size / order.length} />
        <span>
          {solved.size} / {order.length}
        </span>
      </div>
      {word ? (
        <Puzzle
          key={`${round}-${index}`}
          word={word}
          extra={extra}
          done={solved.has(index)}
          onSolved={onSolved}
          onMistake={onMistake}
          onNext={nav ? undefined : stepNav?.next}
        />
      ) : (
        <div className={styles.card}>
          <div className={styles.finish}>
            Все слова собраны!{' '}
            {mistakes === 0 ? 'Без единой ошибки.' : `Неудачных попыток: ${mistakes}.`}
          </div>
          <div className={styles.again}>
            {missed.length > 0 && (
              <Button variant="secondary" onClick={() => restart(missed)}>
                Повторить ошибки: {missed.length}
              </Button>
            )}
            <Button variant="secondary" onClick={() => restart()}>
              {missed.length > 0 ? 'Всё заново' : 'Ещё раз'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

interface PuzzleProps {
  word: ReadingExample;
  extra: string;
  /** Слово уже собрано (вернулись к нему кнопкой «Назад»). */
  done: boolean;
  onSolved: () => void;
  onMistake: () => void;
  /** Своя кнопка «Дальше» — когда упражнение не внутри шага с общей навигацией. */
  onNext?: () => void;
}

/** Индексы плиток, из которых складывается слово по порядку. */
function solution(tiles: readonly string[], target: readonly string[]): number[] {
  const used = new Set<number>();
  return target.map((ch) => {
    const i = tiles.findIndex((t, k) => t === ch && !used.has(k));
    used.add(i);
    return i;
  });
}

function Puzzle({ word, extra, done, onSolved, onMistake, onNext }: PuzzleProps) {
  const pending = useSpeechPending(word.greek);
  const target = [...word.greek.normalize('NFC')];
  // Буквы слова (повторы — сколько в слове) и лишние, которых в слове нет: двух одинаковых лишних плиток не бывает.
  const [tiles] = useState(() => shuffle([...target, ...new Set([...extra.normalize('NFC')].filter((c) => !target.includes(c)))]));
  /** Индексы плиток в порядке выбора. */
  const [picked, setPicked] = useState<number[]>(() => (done ? solution(tiles, target) : []));
  const [fails, setFails] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);

  const answer = picked.map((i) => tiles[i]).join('');
  const full = picked.length === target.length;
  const solved = full && answer === target.join('');
  const wrong = full && !solved;

  useEffect(() => {
    if (!done) void speak(word.greek);
  }, [word.greek, done]);
  useEffect(() => {
    if (solved) nextRef.current?.focus();
  }, [solved]);

  const take = (i: number) => {
    if (full) return;
    const next = [...picked, i];
    setPicked(next);
    if (next.length < target.length) return;
    // Слово собрано: верно — слушаем ещё раз, нет — считаем попытку.
    if (next.map((k) => tiles[k]).join('') === target.join('')) {
      void speak(word.greek);
      onSolved();
    } else {
      setFails((f) => f + 1);
      onMistake();
    }
  };
  const giveBack = (pos: number) => !solved && setPicked((p) => p.filter((_, k) => k !== pos));

  return (
    <div className={styles.card}>
      <div className={styles.task}>
        <button type="button" className={styles.listen} onClick={() => void speak(word.greek)} aria-label="Послушать ещё раз" aria-busy={pending}>
          <SpeakerIcon pending={pending} />
        </button>
        <div>
          <div className={styles.taskReading}>[{word.reading}]</div>
          <div className={styles.taskRussian}>{word.russian}</div>
        </div>
      </div>

      <div
        className={[styles.answer, solved && styles.answerOk, wrong && styles.answerBad].filter(Boolean).join(' ')}
        lang="el"
        aria-live="polite"
      >
        {target.map((_, pos) => {
          const tile = picked[pos];
          return tile === undefined ? (
            <span key={pos} className={styles.slot} />
          ) : (
            <button key={pos} type="button" className={styles.slotFilled} onClick={() => giveBack(pos)} disabled={solved}>
              {tiles[tile]}
            </button>
          );
        })}
      </div>

      <div className={styles.tiles} lang="el">
        {tiles.map((t, i) => (
          <button
            key={i}
            type="button"
            className={styles.tile}
            disabled={picked.includes(i) || full}
            onClick={() => take(i)}
          >
            {t}
          </button>
        ))}
      </div>

      {wrong && (
        <div className={`${styles.result} ${styles.resultBad}`}>
          <strong>Не совсем.</strong>{' '}
          {fails >= HINT_AFTER ? (
            <>
              Правильно: <span lang="el">{word.greek}</span>
            </>
          ) : (
            'Нажмите на неверную букву, чтобы вернуть её, или начните заново.'
          )}
          <div>
            <Button variant="secondary" className={styles.next} onClick={() => setPicked([])}>
              Заново
            </Button>
          </div>
        </div>
      )}
      {solved && (
        <>
          <div className={`${styles.result} ${styles.resultOk}`}>
            <strong>Верно!</strong> <span lang="el">{word.greek}</span> — {word.russian}
          </div>
          {onNext && (
            <Button ref={nextRef} className={styles.next} onClick={onNext}>
              Дальше
            </Button>
          )}
        </>
      )}
    </div>
  );
}
