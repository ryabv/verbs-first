import { createContext, useContext, useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Навигация шага: у страницы шага одна пара «Назад» / «Дальше». Упражнение из нескольких вопросов перехватывает её,
 * пока идёт: «Дальше» — следующий вопрос, «Назад» — предыдущий. Нет перехвата (первый вопрос, упражнение закончено) —
 * кнопки ведут к соседним шагам.
 */
export interface InnerNav {
  /** Следующий вопрос; нет — «Дальше» ведёт к следующему шагу. */
  next?: () => void;
  /** «Дальше» неактивна: вопрос ещё без ответа. */
  nextDisabled?: boolean;
  /** Предыдущий вопрос; нет — «Назад» ведёт к предыдущему шагу. */
  back?: () => void;
}

export interface StepNavHost {
  set: (nav: InnerNav | null) => void;
  /** Поставить фокус на «Дальше» (ответ дан — Enter ведёт дальше). */
  focusNext: () => void;
}

export const StepNavContext = createContext<StepNavHost | null>(null);

/**
 * Страница шага: перехват упражнения и ref кнопки «Дальше». Хост кладут в `StepNavContext.Provider`. Фокус — после
 * отрисовки: кнопка только что стала активной.
 */
export function useStepNavHost() {
  const [inner, setInner] = useState<InnerNav | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [host] = useState<StepNavHost>(() => ({ set: setInner, focusNext: () => requestAnimationFrame(() => nextRef.current?.focus()) }));
  return { inner, host, nextRef: nextRef as RefObject<HTMLButtonElement> };
}

/**
 * Упражнение внутри шага: отдаёт странице свои «Назад» / «Дальше». Возвращает хост — или null, если общей навигации
 * нет (упражнение само по себе): тогда оно рисует свою кнопку «Дальше».
 */
export function useStepNav(nav: InnerNav | null): StepNavHost | null {
  const host = useContext(StepNavContext);
  useEffect(() => {
    host?.set(nav);
  }, [host, nav]);
  useEffect(() => () => host?.set(null), [host]);
  return host;
}
