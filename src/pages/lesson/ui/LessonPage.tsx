import { Fragment, useCallback, useEffect, useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { addCards, ensureDeck, type DeckRef } from '@/entities/card';
import { PhraseList, SCENE_LESSONS, type Course, type LessonStep } from '@/entities/lesson';
import { getVerbs } from '@/entities/verb';
import { ChoiceQuiz, PhraseTiles, TextReader } from '@/features/alphabet-quiz';
import { wordIn } from '@/features/card-add';
import { CompositionEditor } from '@/features/composition-check';
import { progressKey, useLessonProgress } from '@/features/lesson-progress';
import { SpeakButton } from '@/features/pronounce';
import { routes } from '@/shared/config/routes';
import { useFocusMode } from '@/shared/lib/focus-mode';
import { StepNavContext, useStepNavHost } from '@/shared/lib/step-nav';
import { Breadcrumbs } from '@/shared/ui/breadcrumbs';
import { Button, buttonClassName } from '@/shared/ui/button';
import { Callout } from '@/shared/ui/callout';
import { Arrow, Check } from '@/shared/ui/ornament';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { LessonGrammar } from './LessonGrammar';
import { vocabWord, VocabList } from './VocabList';
import styles from './Lesson.module.css';

/** Засчитываются по выполнении; остальные шаги — когда открыты. */
const GOAL_KINDS: ReadonlySet<LessonStep['kind']> = new Set(['choice', 'tiles']);

const deckOf = (n: number, lesson: Course): DeckRef => ({ id: lesson.id, title: `Урок ${n}. ${lesson.title}` });
const speak = (text: string) => <SpeakButton text={text} />;
/** Глаголы урока: из шагов «Слова». */
const verbIdsOf = (lesson: Course) =>
  lesson.steps.flatMap((s) => (s.kind === 'vocab' ? s.items.flatMap((i) => (i.kind === 'verb' ? [i.verbId] : [])) : []));

function kindTag(step: LessonStep): string {
  switch (step.kind) {
    case 'vocab':
      return 'слова';
    case 'story':
      return 'правило';
    case 'choice':
      return step.listen ? 'на слух' : 'практика';
    case 'tiles':
      return 'собрать фразу';
    case 'text':
      return 'сценка';
    case 'composition':
      return 'своё';
    default:
      return 'шаг';
  }
}

/** /urok/:n — оглавление урока-сценки; /urok/:n/:step — шаг (номер с 1). */
export function LessonPage() {
  const { lessonId, step } = useParams();
  const n = Number(lessonId);
  const lesson = SCENE_LESSONS[n - 1];
  if (!lesson) return <Navigate to={routes.home()} replace />;
  if (step === undefined) return <Overview n={n} lesson={lesson} />;
  const index = Number(step) - 1;
  const s = lesson.steps[index];
  return s ? <Step key={s.id} n={n} lesson={lesson} index={index} /> : <Navigate to={routes.lesson(n)} replace />;
}

function useProgress(n: number, lesson: Course) {
  return useLessonProgress(
    progressKey.scene(n),
    useMemo(() => lesson.steps.map((s) => s.id), [lesson]),
  );
}

function Overview({ n, lesson }: { n: number; lesson: Course }) {
  const { isDone } = useProgress(n, lesson);
  const total = lesson.steps.length;
  const doneCount = lesson.steps.filter((s) => isDone(s.id)).length;
  const firstUndone = lesson.steps.findIndex((s) => !isDone(s.id));

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <Breadcrumbs items={[{ label: 'Главная', to: routes.home() }, { label: `Урок ${n}` }]} />
        <p className={styles.kicker}>Урок {n}</p>
        <h1 className={styles.title}>{lesson.title}</h1>
        <p className={styles.lead}>{lesson.summary}</p>
        <p className={styles.grammarRow}>
          <LessonGrammar grammar={lesson.grammar} />
        </p>
        <div className={styles.progress}>
          <ProgressBar value={doneCount / total} />
          <span>
            Пройдено: {doneCount}/{total}
          </span>
        </div>
        {firstUndone === -1 && (
          <p className={styles.finished}>
            Урок пройден <Check />
          </p>
        )}
        <div className={styles.actions}>
          <Link to={routes.lessonStep(n, firstUndone === -1 ? 1 : firstUndone + 1)} className={buttonClassName('primary')}>
            {firstUndone === -1 ? 'Пройти ещё раз' : doneCount > 0 ? 'Продолжить' : 'Начать'} <Arrow />
          </Link>
        </div>
      </header>

      <ol className={styles.steps}>
        {lesson.steps.map((s, i) => {
          const stage = s.stage && lesson.steps.findIndex((x) => x.stage === s.stage) === i ? lesson.stages[s.stage - 1] : undefined;
          const current = i === firstUndone;
          return (
            <Fragment key={s.id}>
              {stage && (
                <li className={styles.stageRow} aria-hidden="true">
                  {stage.title}
                </li>
              )}
              <li className={current ? styles.stepHere : undefined} aria-current={current ? 'step' : undefined}>
                <Link to={routes.lessonStep(n, i + 1)} className={styles.stepLink}>
                  <span className={styles.stepNum}>{i + 1}</span>
                  <span className={styles.stepName}>
                    {s.title}
                    {current && <span className={styles.here}>Вы здесь</span>}
                  </span>
                  <span className={styles.stepKind}>{kindTag(s)}</span>
                  {isDone(s.id) && <Check className={styles.stepDone} />}
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </div>
  );
}

function Step({ n, lesson, index }: { n: number; lesson: Course; index: number }) {
  const step = lesson.steps[index]!;
  const total = lesson.steps.length;
  const navigate = useNavigate();
  const { markDone } = useProgress(n, lesson);
  const deck = useMemo(() => deckOf(n, lesson), [n, lesson]);
  // Стабильная ссылка: упражнения держат её в зависимостях своей навигации.
  const onGoal = useCallback(() => markDone(step.id), [markDone, step.id]);
  useFocusMode();

  useEffect(() => {
    if (!GOAL_KINDS.has(step.kind)) markDone(step.id);
    // Слова урока — в карточки, как только их показали.
    if (step.kind === 'vocab') {
      ensureDeck(deck);
      addCards(deck.id, step.items.flatMap((item) => vocabWord(item) ?? []).map((w) => ({ greek: w.greek.replace(/…$/, ''), russian: w.russian })));
    }
  }, [step, markDone, deck]);

  const stage = step.stage ? lesson.stages[step.stage - 1]?.title : undefined;
  const last = index + 1 >= total;
  const goNext = () => {
    // replace: шаги урока — одна запись истории, «назад» ведёт туда, откуда пришли.
    navigate(last ? routes.lesson(n) : routes.lessonStep(n, index + 2), { replace: true });
    window.scrollTo({ top: 0 });
  };
  const goBack = () => navigate(index > 0 ? routes.lessonStep(n, index) : routes.lesson(n), { replace: index > 0 });
  const { inner, host, nextRef } = useStepNavHost();

  return (
    <StepNavContext.Provider value={host}>
      <div className={styles.stepPage}>
        <header className={styles.stepHead}>
          <Breadcrumbs items={[{ label: `Урок ${n}`, to: routes.lesson(n) }, { label: step.title }]} />
          <p className={styles.kicker}>
            Шаг {index + 1} из {total}
            {stage && ` · ${stage}`}
          </p>
          <h1 className={styles.stepTitle}>{step.title}</h1>
        </header>

        {step.intro && <Callout>{step.intro}</Callout>}
        <div className={styles.body}>
          <StepBody step={step} deck={deck} verbIds={verbIdsOf(lesson)} draftKey={`${lesson.id}:${step.id}`} onGoal={onGoal} />
        </div>

        <nav className={styles.stepNav}>
          <button type="button" className={styles.prevButton} onClick={inner?.back ?? goBack}>
            <Arrow direction="left" /> {inner?.back || index > 0 ? 'Назад' : 'К уроку'}
          </button>
          <Button ref={nextRef} onClick={inner?.next ?? goNext} disabled={inner?.nextDisabled}>
            {!inner?.next && last ? 'Конец урока' : 'Дальше'} <Arrow />
          </Button>
        </nav>
      </div>
    </StepNavContext.Provider>
  );
}

interface BodyProps {
  step: LessonStep;
  deck: DeckRef;
  /** Глаголы урока — для проверки сочинения. */
  verbIds: readonly string[];
  draftKey: string;
  onGoal: () => void;
}

function StepBody({ step, deck, verbIds, draftKey, onGoal }: BodyProps) {
  const word = wordIn(deck);
  switch (step.kind) {
    case 'vocab':
      return <VocabList items={step.items} deck={deck} endings={step.endings} endingsNote={step.endingsNote} />;
    case 'story':
      return (
        <>
          {step.paragraphs.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
          {step.examples && <PhraseList phrases={step.examples} renderAction={speak} renderGreek={word} />}
        </>
      );
    case 'choice':
      return <ChoiceQuiz items={step.items} question={step.question} listen={step.listen} speakBefore onComplete={onGoal} />;
    case 'tiles':
      return <PhraseTiles items={step.items} onComplete={onGoal} />;
    case 'text':
      return <TextReader sentences={step.sentences} look={step.look} renderWord={word} />;
    case 'composition':
      return (
        <CompositionEditor
          draftKey={draftKey}
          task={step.composition.task}
          sample={step.composition.sample}
          checklist={step.composition.checklist}
          verbs={getVerbs([...verbIds])}
          renderGreek={word}
        />
      );
    default:
      return null;
  }
}
