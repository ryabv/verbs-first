import { Link } from 'react-router';
import { READING_COURSE } from '@/entities/alphabet';
import { PLANNED_LESSONS, SCENE_LESSONS, type Course } from '@/entities/lesson';
import { getVerb } from '@/entities/verb';
import { alphabetPart, currentLesson, lessonState, startWithAlphabet } from '@/features/lesson-progress';
import { routes } from '@/shared/config/routes';
import { buttonClassName } from '@/shared/ui/button';
import { Arrow, Check } from '@/shared/ui/ornament';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { LessonGrammar } from './LessonGrammar';
import styles from './Lessons.module.css';

/** Глаголы и выражения урока — из первого шага «Слова» (глагол — словарной формой). */
function lessonVerbs(lesson: Course): string[] {
  const first = lesson.steps.find((s) => s.kind === 'vocab');
  if (first?.kind !== 'vocab') return [];
  return first.items.flatMap((i) => (i.kind === 'verb' ? (getVerb(i.verbId)?.lemma ?? []) : i.kind === 'phrase' ? i.greek.replace(/[….;!]+$/, '') : []));
}

/**
 * Оглавление уроков (docs/product/lessons.md): алфавит, уроки-сценки по порядку с прогрессом, дальше — что будет.
 * Замков нет: любой урок открывается.
 */
export function LessonsPage() {
  // «Вы здесь» — там же, куда зовёт Главная: новичку — алфавит, дальше — первый непройденный урок.
  const alphabetFirst = startWithAlphabet();
  const now = currentLesson();
  const alphabetTotal = READING_COURSE.steps.length;
  const alphabetDone = Math.round(alphabetPart() * alphabetTotal);
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Уроки</h1>
        <p className={styles.lead}>
          Каждый урок — сценка из жизни на Кипре. Сначала глаголы и слова, потом тренировка, потом сама сценка — и в конце
          рассказ о себе.
        </p>
      </header>

      <ol className={styles.list}>
        <li className={`${styles.item} ${alphabetFirst ? styles.here : ''}`}>
          <div className={styles.card}>
            <span className={styles.num}>0</span>
            <span className={styles.body}>
              <span className={styles.kicker}>
                Начало · если ещё не читаете
                {alphabetFirst && <span className={styles.hereBadge}>Вы здесь</span>}
              </span>
              <Link to={routes.alphabet()} className={styles.name}>
                Греческий алфавит
              </Link>
              <span className={styles.summary}>Буквы, сочетания букв и ударение — чтобы читать уроки самому и понимать, как звучит слово.</span>
              <Progress done={alphabetDone} total={alphabetTotal} />
              <span className={styles.actions}>
                <Link to={routes.alphabet()} className={buttonClassName(alphabetFirst ? 'primary' : 'secondary')}>
                  {alphabetDone === alphabetTotal ? 'Повторить' : alphabetDone > 0 ? 'Продолжить' : 'Учить алфавит'} <Arrow />
                </Link>
              </span>
            </span>
          </div>
        </li>

        {SCENE_LESSONS.map((lesson, i) => {
          const st = lessonState(i + 1)!;
          const finished = st.done === st.total;
          const here = !alphabetFirst && st.n === now.n && !finished;
          return (
            <li key={lesson.id} className={`${styles.item} ${here ? styles.here : ''}`}>
              <div className={styles.card}>
                <span className={styles.num}>{st.n}</span>
                <span className={styles.body}>
                  <span className={styles.kicker}>
                    Урок {st.n}
                    {here && <span className={styles.hereBadge}>Вы здесь</span>}
                  </span>
                  <Link to={routes.lesson(st.n)} className={styles.name}>
                    {lesson.title}
                  </Link>
                  <span className={styles.summary}>{lesson.summary}</span>
                  <span className={styles.grammar}>
                    <span className={styles.grammarLabel}>Глаголы</span>
                    <span className={styles.verbs} lang="el">
                      {lessonVerbs(lesson).map((v) => (
                        <span key={v} className={styles.verb}>
                          {v}
                        </span>
                      ))}
                    </span>
                  </span>
                  <LessonGrammar grammar={lesson.grammar} />
                  <Progress done={st.done} total={st.total} />
                  <span className={styles.actions}>
                    <Link to={routes.lessonStep(st.n, st.nextStep)} className={buttonClassName(here ? 'primary' : 'secondary')}>
                      {finished ? 'Пройти ещё раз' : st.done > 0 ? 'Продолжить' : 'Начать'} <Arrow />
                    </Link>
                    <Link to={routes.lesson(st.n)} className={styles.toc}>
                      Все шаги
                    </Link>
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {PLANNED_LESSONS.length > 0 && (
        <>
          <h2 className={styles.soonTitle}>Скоро</h2>
          <ol className={styles.soon} start={SCENE_LESSONS.length + 1}>
            {PLANNED_LESSONS.map((p, i) => (
              <li key={p.title}>
                <span className={styles.soonNum}>{SCENE_LESSONS.length + i + 1}</span>
                <span>
                  <span className={styles.soonName}>{p.title}</span>
                  <span className={styles.soonTopic}>{p.topic}</span>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <span className={styles.progress}>
      <ProgressBar value={done / total} />
      <span>{done === total ? <>пройден <Check /></> : `${done} из ${total}`}</span>
    </span>
  );
}
