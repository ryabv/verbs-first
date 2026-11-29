import { useEffect, useMemo, useRef, useState } from 'react';
import type { QuizItem } from '@/entities/alphabet';
import { SpeakButton } from '@/features/pronounce';
import { speak, useSpeechPending } from '@/shared/lib/speech';
import { useStepNav, type InnerNav } from '@/shared/lib/step-nav';
import { SpeakerIcon } from '@/shared/ui/icon';
import { Button } from '@/shared/ui/button';
import { ProgressBar } from '@/shared/ui/progress-bar';
import styles from './ChoiceQuiz.module.css';

const OPTIONS = 4;
const RETRY_GAP = 3;

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function optionsFor(item: QuizItem, all: readonly QuizItem[]): string[] {
  const pool = item.distractors ?? shuffle(all.map((i) => i.answer));
  const wrong = [...new Set(pool)].filter((a) => a !== item.answer).slice(0, OPTIONS - 1);
  return shuffle([item.answer, ...wrong]);
}

interface Props {
  items: readonly QuizItem[];
  /** Подпись к вопросу: «Какой звук?», «Как читается?». */
  question: string;
  /** Все вопросы решены (для прогресса раздела). */
  onComplete?: () => void;
  /** «Услышь и выбери»: вопрос звучит (prompt не показываем до ответа), варианты — по-гречески. */
  listen?: boolean;
  /**
   * Озвучка вопроса — сразу, а не после ответа: там, где звук не подсказывает ответ (уроки-сценки). Если в озвучке
   * звучит сам ответ (пропуск в фразе), кнопка всё равно появится только после ответа. Курс чтения — без этого: там звук
   * и есть ответ («как читается», «какой звук»).
   */
  speakBefore?: boolean;
}

/** Показанный вопрос: какой и что выбрано (null — ещё без ответа или пропущен). */
interface Shown {
  item: number;
  picked: string | null;
  options: string[];
}

/** Начало круга: вопросы вперемешку (все или только `only` — повтор ошибок), первый — на экране. */
function start(items: readonly QuizItem[], only?: readonly number[]) {
  const queue = shuffle(only ?? items.map((_, i) => i));
  const log: Shown[] = queue[0] === undefined ? [] : [{ item: queue[0], picked: null, options: optionsFor(items[queue[0]]!, items) }];
  /** missed — вопросы, где была хоть одна ошибка (для «Повторить ошибки»). */
  return { queue, log, cursor: 0, mistakes: 0, solved: 0, total: queue.length, missed: [] as number[] };
}

/**
 * Тренажёр с вариантами: каждый вопрос до верного ответа, ошибка возвращается через пару вопросов. Внутри шага курса
 * «Назад» / «Дальше» страницы листают вопросы (`useStepNav`): назад — к прошлому вопросу с его ответом; «Дальше»
 * неактивна, пока вопрос без ответа.
 */
export function ChoiceQuiz({ items, question, onComplete, listen = false, speakBefore = false }: Props) {
  const [round, setRound] = useState(0);
  const [st, setSt] = useState(() => start(items));
  const { log, cursor, mistakes, solved, total, missed } = st;
  const shown = log[cursor];
  const last = cursor === log.length - 1;
  const restart = (only?: readonly number[]) => {
    setSt(start(items, only));
    setRound((r) => r + 1);
  };

  const pick = (option: string) => {
    if (!shown || shown.picked !== null || !last) return;
    const right = option === items[shown.item]!.answer;
    // queue[0] — текущий вопрос; ошибка — он вернётся через пару вопросов.
    const rest = st.queue.slice(1);
    const at = Math.min(RETRY_GAP - 1, rest.length);
    setSt({
      ...st,
      log: log.with(cursor, { ...shown, picked: option }),
      queue: right ? st.queue : [shown.item, ...rest.slice(0, at), shown.item, ...rest.slice(at)],
      solved: solved + (right ? 1 : 0),
      mistakes: mistakes + (right ? 0 : 1),
      missed: right || missed.includes(shown.item) ? missed : [...missed, shown.item],
    });
    nav?.focusNext();
  };

  const stepNav = useMemo((): InnerNav | null => {
    if (!shown) return log.length > 0 ? { back: () => setSt({ ...st, cursor: log.length - 1 }) } : null;
    const back = cursor > 0 ? () => setSt({ ...st, cursor: cursor - 1 }) : undefined;
    if (cursor < log.length - 1) return { back, next: () => setSt({ ...st, cursor: cursor + 1 }) };
    const next = () => {
      const after = st.queue.slice(1);
      const head = after[0];
      if (head === undefined) onComplete?.();
      setSt({
        ...st,
        queue: after,
        log: head === undefined ? log : [...log, { item: head, picked: null, options: optionsFor(items[head]!, items) }],
        cursor: cursor + 1,
      });
    };
    return { back, next, nextDisabled: shown.picked === null };
  }, [st, log, cursor, shown, items, onComplete]);
  const nav = useStepNav(stepNav);

  return (
    <div className={styles.quiz}>
      <div className={styles.progress}>
        <ProgressBar value={solved / total} />
        <span>
          {solved} / {total}
        </span>
      </div>

      {!shown ? (
        <div className={styles.card}>
          <div className={styles.finish}>
            Готово! {mistakes === 0 ? 'Без единой ошибки.' : `Ошибок по ходу: ${mistakes}.`}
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
      ) : (
        <Question
          key={`${round}-${cursor}`}
          item={items[shown.item]!}
          options={shown.options}
          picked={shown.picked}
          question={question}
          listen={listen}
          speakBefore={speakBefore}
          onPick={pick}
          onNext={nav ? undefined : stepNav?.next}
        />
      )}
    </div>
  );
}

interface QuestionProps {
  item: QuizItem;
  options: readonly string[];
  picked: string | null;
  question: string;
  listen: boolean;
  speakBefore: boolean;
  onPick: (option: string) => void;
  /** Своя кнопка «Дальше» — когда упражнение не внутри шага с общей навигацией. */
  onNext?: () => void;
}

function Question({ item, options, picked, question, listen, speakBefore, onPick, onNext }: QuestionProps) {
  const nextRef = useRef<HTMLButtonElement>(null);
  const correct = picked === item.answer;
  // Вернулись к отвеченному вопросу — не озвучиваем заново сами.
  const [answeredBefore] = useState(picked !== null);

  useEffect(() => {
    if (picked) nextRef.current?.focus();
  }, [picked]);

  const speakText = item.speak ?? item.prompt;
  const pending = useSpeechPending(listen ? speakText : undefined);
  // На слух: слово звучит сразу при появлении вопроса.
  useEffect(() => {
    if (listen && !answeredBefore) void speak(speakText);
  }, [listen, speakText, answeredBefore]);

  return (
    <div className={styles.card}>
      <div className={styles.meta}>{question}</div>
      {listen ? (
        <div className={styles.prompt}>
          <button type="button" className={styles.listen} onClick={() => void speak(speakText)} aria-label="Послушать ещё раз" aria-busy={pending}>
            <SpeakerIcon pending={pending} />
          </button>
          {picked && <span lang="el">{item.prompt}</span>}
        </div>
      ) : (
        <div className={styles.prompt} lang={/[α-ωά-ώ]/i.test(item.prompt) ? "el" : undefined}>
          {item.prompt}
          {/* Озвучка — после ответа (иначе она подсказывает), а где не подсказывает — сразу. */}
          {(picked || (speakBefore && !speakText.includes(item.answer))) && speakText && <SpeakButton text={speakText} />}
        </div>
      )}

      <div className={styles.options}>
        {options.map((option) => {
          const state = !picked
            ? ''
            : option === item.answer
              ? styles.right
              : option === picked
                ? styles.wrong
                : '';
          return (
            <button
              key={option}
              type="button"
              className={`${styles.option} ${state}`}
              lang={listen ? 'el' : undefined}
              disabled={picked !== null}
              onClick={() => onPick(option)}
            >
              {option}
            </button>
          );
        })}
      </div>

      {picked && (
        <>
          <div className={`${styles.result} ${correct ? styles.resultOk : styles.resultBad}`}>
            <strong>{correct ? 'Верно!' : `Правильно: ${item.answer}`}</strong>
            {item.note && <div className={styles.note}>{item.note}</div>}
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
