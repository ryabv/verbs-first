import { useEffect, useMemo, useRef, useState } from 'react';
import type { TileItem } from '@/entities/lesson';
import { SpeakButton } from '@/features/pronounce';
import { speak } from '@/shared/lib/speech';
import { useStepNav, type InnerNav } from '@/shared/lib/step-nav';
import { Button } from '@/shared/ui/button';
import { ProgressBar } from '@/shared/ui/progress-bar';
import styles from './Reading.module.css';

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Слова фразы без знаков препинания: их собирают из плиток, знаки ставятся сами. */
const wordsOf = (greek: string) => greek.replace(/[.,;!?·]/g, '').split(/\s+/).filter(Boolean);

/** Круг: order — фразы (все или только с ошибкой), index — место в нём, missed — фразы с неудачной попыткой. */
function fresh(order: readonly number[]) {
  return { order, index: 0, solved: new Set<number>(), mistakes: 0, missed: [] as number[] };
}

interface Props {
  items: readonly TileItem[];
  onComplete?: () => void;
}

/**
 * «Соберите фразу»: русская фраза — собрать греческую из плиток-слов (есть лишние). Как «Собери слово»: внутри шага
 * «Назад» / «Дальше» листают фразы, «Дальше» неактивна, пока фраза не собрана; в конце — «Повторить ошибки».
 */
export function PhraseTiles({ items, onComplete }: Props) {
  const [round, setRound] = useState(0);
  const [st, setSt] = useState(() => fresh(items.map((_, i) => i)));
  const { order, index, solved, mistakes, missed } = st;

  const restart = (only?: readonly number[]) => {
    setSt(fresh(only ?? items.map((_, i) => i)));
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
      const i = s.order[s.index]!;
      return { ...s, mistakes: s.mistakes + 1, missed: s.missed.includes(i) ? s.missed : [...s.missed, i] };
    });

  const stepNav = useMemo((): InnerNav | null => {
    const back = index > 0 ? () => setSt({ ...st, index: index - 1 }) : undefined;
    if (index >= order.length) return { back };
    return { back, next: () => setSt({ ...st, index: index + 1 }), nextDisabled: !solved.has(index) };
  }, [st, index, solved, order.length]);
  const nav = useStepNav(stepNav);

  const at = order[index];
  const item = at === undefined ? undefined : items[at];
  return (
    <div className={styles.build}>
      <div className={styles.progress}>
        <ProgressBar value={solved.size / order.length} />
        <span>
          {solved.size} / {order.length}
        </span>
      </div>
      {item ? (
        <Phrase
          key={`${round}-${index}`}
          item={item}
          done={solved.has(index)}
          onSolved={onSolved}
          onMistake={onMistake}
          onNext={nav ? undefined : stepNav?.next}
        />
      ) : (
        <div className={styles.card}>
          <div className={styles.finish}>
            Все фразы собраны! {mistakes === 0 ? 'Без единой ошибки.' : `Неудачных попыток: ${mistakes}.`}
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

interface PhraseProps {
  item: TileItem;
  /** Фраза уже собрана (вернулись к ней кнопкой «Назад»). */
  done: boolean;
  onSolved: () => void;
  onMistake: () => void;
  onNext?: () => void;
}

function Phrase({ item, done, onSolved, onMistake, onNext }: PhraseProps) {
  const target = wordsOf(item.greek);
  // Лишние слова, которых во фразе нет: одинаковых плиток не бывает.
  const [tiles] = useState(() => shuffle([...target, ...new Set(item.decoys.filter((d) => !target.includes(d)))]));
  const [picked, setPicked] = useState<number[]>(() => {
    if (!done) return [];
    const used = new Set<number>();
    return target.map((w) => {
      const i = tiles.findIndex((t, k) => t === w && !used.has(k));
      used.add(i);
      return i;
    });
  });
  const [fails, setFails] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const full = picked.length === target.length;
  const solved = full && picked.map((i) => tiles[i]).join(' ') === target.join(' ');
  const wrong = full && !solved;

  useEffect(() => {
    if (solved) nextRef.current?.focus();
  }, [solved]);

  const take = (i: number) => {
    if (full) return;
    const next = [...picked, i];
    setPicked(next);
    if (next.length < target.length) return;
    if (next.map((k) => tiles[k]).join(' ') === target.join(' ')) {
      void speak(item.greek);
      onSolved();
    }
    else {
      setFails((f) => f + 1);
      onMistake();
    }
  };
  const giveBack = (pos: number) => !solved && setPicked((p) => p.filter((_, k) => k !== pos));

  return (
    <div className={styles.card}>
      <div className={styles.task}>
        <div className={styles.taskReading}>{item.russian}</div>
      </div>

      <div className={[styles.answer, solved && styles.answerOk, wrong && styles.answerBad].filter(Boolean).join(' ')} lang="el" aria-live="polite">
        {picked.map((tile, pos) => (
          <button key={pos} type="button" className={`${styles.slotFilled} ${styles.wordTile}`} onClick={() => giveBack(pos)} disabled={solved}>
            {tiles[tile]}
          </button>
        ))}
      </div>

      <div className={styles.tiles} lang="el">
        {tiles.map((t, i) => (
          <button key={i} type="button" className={`${styles.tile} ${styles.wordTile}`} disabled={picked.includes(i) || full} onClick={() => take(i)}>
            {t}
          </button>
        ))}
      </div>

      {wrong && (
        <div className={`${styles.result} ${styles.resultBad}`}>
          <strong>Не совсем.</strong>{' '}
          {fails >= 2 ? (
            <>
              Правильно: <span lang="el">{item.greek}</span>
            </>
          ) : (
            'Нажмите на неверное слово, чтобы вернуть его, или начните заново.'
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
            <strong>Верно!</strong> <span lang="el">{item.greek}</span> <SpeakButton text={item.greek} />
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
