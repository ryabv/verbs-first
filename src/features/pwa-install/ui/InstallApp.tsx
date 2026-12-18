import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { promptInstall, useInstallState } from '../model/install';
import styles from './InstallApp.module.css';

const ICON = `${process.env.BASE_URL}icons/icon-192.png`;

/**
 * «Установить приложение» — карточкой, как «Коллекция» в профиле: значок приложения, заголовок, круглая кнопка.
 * Только во вкладке браузера: уже открыли как приложение или браузер не умеет — блока нет.
 * Chrome / Edge / Android — системное окно установки; iPhone и Safari на Mac — короткая инструкция под карточкой.
 */
export function InstallApp() {
  const state = useInstallState();
  const sheet = useRef<HTMLDialogElement>(null);
  if (state === 'none') return null;

  if (state === 'installed') {
    return (
      <div className={`${styles.card} ${styles.done}`}>
        <img className={styles.icon} src={ICON} alt="" width="56" height="56" />
        <span className={styles.text}>
          <span className={styles.title}>Приложение установлено</span>
          <span className={styles.lead}>Значок Verbs First — на главном экране или среди программ.</span>
        </span>
      </div>
    );
  }

  const manual = state !== 'prompt';
  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={styles.card}
        aria-label="Установить приложение"
        aria-haspopup={manual ? 'dialog' : undefined}
        onClick={() => (manual ? sheet.current?.showModal() : void promptInstall())}
      >
        <img className={styles.icon} src={ICON} alt="" width="56" height="56" />
        <span className={styles.text}>
          <span className={styles.title}>Установить приложение</span>
          <span className={styles.lead}>Открывается одним нажатием и работает без интернета.</span>
        </span>
        <span className={styles.go} aria-hidden="true">
          <span className={styles.disc}>
            <DownloadIcon />
          </span>
          <span className={styles.goLabel}>установить</span>
        </span>
      </button>
      {manual && <HowTo ref={sheet} mac={state === 'mac-safari'} />}
    </div>
  );
}

interface HowToProps {
  ref: RefObject<HTMLDialogElement | null>;
  mac: boolean;
}

/**
 * Как установить вручную — шторка снизу (на телефоне) или окно по центру (на компьютере): поверх страницы и нижнего
 * меню, с затемнением — не заметить нельзя. Закрыть — «Понятно», ✕, нажатие на фон или Esc.
 */
function HowTo({ ref, mac }: HowToProps) {
  const close = () => ref.current?.close();
  // Нажатие на затемнение (на сам dialog, а не на его содержимое) — закрыть; с клавиатуры — Esc, он у dialog встроен.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => e.target === el && el.close();
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [ref]);
  const steps: { icon: ReactNode; text: ReactNode }[] = mac
    ? [
        { icon: <MenuIcon />, text: <>В строке меню Safari откройте <b>«Файл»</b>.</> },
        { icon: <DockIcon />, text: <>Выберите <b>«Добавить в Dock»</b>.</> },
        { icon: <CheckIcon />, text: <>Нажмите <b>«Добавить»</b> — значок появится в Dock.</> },
      ]
    : [
        { icon: <ShareIcon />, text: <>Нажмите <b>«Поделиться»</b> в Safari. Не видно — сначала <b>«•••»</b>.</> },
        { icon: <AddIcon />, text: <>Выберите <b>«На экран „Домой“»</b>.</> },
        { icon: <CheckIcon />, text: <>Нажмите <b>«Добавить»</b> — значок появится на экране.</> },
      ];
  return (
    // Нажатие на затемнение (сам dialog, а не его содержимое) — закрыть.
    <dialog ref={ref} className={styles.sheet} aria-labelledby="install-howto">
      <div className={styles.sheetBody}>
        <span className={styles.grip} aria-hidden="true" />
        <button type="button" className={styles.close} onClick={close} aria-label="Закрыть">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <img className={styles.sheetIcon} src={ICON} alt="" width="64" height="64" />
        <h2 id="install-howto" className={styles.sheetTitle}>
          {mac ? 'Как установить на Mac' : 'Как установить на iPhone'}
        </h2>
        <ol className={styles.steps}>
          {steps.map((s, i) => (
            <li key={i} className={styles.step}>
              <span className={styles.num}>{i + 1}</span>
              <span className={styles.stepText}>{s.text}</span>
              <span className={styles.stepIcon} aria-hidden="true">
                {s.icon}
              </span>
            </li>
          ))}
        </ol>
        <button type="button" className={styles.ok} onClick={close}>
          Понятно
        </button>
      </div>
    </dialog>
  );
}

const svg = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
/** Стрелка вниз в поддон — «скачать». */
const DownloadIcon = () => svg(<><path d="M12 4v11M7 10.5 12 15.5l5-5" /><path d="M5 20h14" /></>);
/** «Поделиться» iOS: квадрат со стрелкой вверх. */
const ShareIcon = () => svg(<><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5" /><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" /></>);
/** «На экран „Домой“»: квадрат с плюсом. */
const AddIcon = () => svg(<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></>);
const CheckIcon = () => svg(<path d="M5 12.5 10 17.5 19 7" />);
/** Строка меню. */
const MenuIcon = () => svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /></>);
/** Dock: полка со значками. */
const DockIcon = () => svg(<><rect x="3" y="14" width="18" height="6" rx="2" /><rect x="6" y="9" width="4" height="4" rx="1" /><rect x="14" y="9" width="4" height="4" rx="1" /></>);
