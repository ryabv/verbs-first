import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { TALES, type Tale } from '@/entities/tale';
import { progressKey, readProgress } from '@/features/lesson-progress';
import { routes } from '@/shared/config/routes';
import { buttonClassName } from '@/shared/ui/button';
import { Arrow, Check, Meander } from '@/shared/ui/ornament';
import { geo } from '../lib/cyprus';
import { IslandMap, type MapPlace } from './IslandMap';
import { StoryMap, type PlaceState } from './StoryMap';
import styles from './Story.module.css';

/** Места сказок на карте: координаты — из долготы и широты места. */
const PLACES: readonly MapPlace[] = TALES.map((t) => {
  const [x, y] = geo(t.place.lon, t.place.lat);
  return { id: t.id, mark: t.mark, name: t.place.name, x, y };
});
const kicker = () => 'Сказка';

/** Сказка прочитана (дочитана до конца). */
export const taleRead = (id: number) => readProgress(progressKey.tale(id)).completed.includes('read');

/**
 * /island — «Сказки» (docs/product/lessons.md): карта Кипра, точка — легенда или миф этого места для чтения.
 * Без заданий и замков: любая сказка открыта.
 */
export function StoryPage() {
  const [read] = useState(() => new Set(TALES.filter((t) => taleRead(t.id)).map((t) => t.id)));
  const stateOf = (id: number): PlaceState => (read.has(id) ? 'done' : 'open');
  const first = TALES.find((t) => !read.has(t.id)) ?? TALES[0]!;
  const [selected, setSelected] = useState<number>();
  // Картуш с описанием: на широком экране развёрнут; на телефоне — развёрнут при первом входе,
  // а после первого сворачивания — табличка «Сказки ▾».
  const [introOpen, setIntroOpen] = useState(() => wide() || !introSeen());
  const collapseIntro = () => {
    setIntroOpen(false);
    rememberIntroSeen();
  };
  const tale = TALES.find((t) => t.id === selected);

  useEffect(() => {
    if (selected === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(undefined);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const select = (id: number) => {
    setSelected(id);
    // На телефоне описание сворачивается, чтобы карточке и месту хватило экрана.
    if (!wide()) collapseIntro();
  };

  const intro = introOpen ? (
    <header className={styles.cartouche}>
      <button type="button" className={styles.collapse} onClick={collapseIntro} aria-expanded="true" aria-label="Свернуть описание">
        <Chevron up />
      </button>
      <Meander className={styles.cartoucheMeander} />
      <h1 className={styles.cartoucheTitle}>Сказки</h1>
      <p className={styles.cartoucheLead}>
        Легенды и мифы Кипра — чтобы просто почитать. Каждая точка на карте — сказка этого места: фразы с озвучкой и
        переводом, любое слово открывается по нажатию. Заданий нет. Прочитано: {read.size} из {TALES.length}.
      </p>
      <Meander className={styles.cartoucheMeander} />
    </header>
  ) : (
    // Свёрнутый картуш — табличка «Сказки ▾»: карта и карточка видны целиком.
    <header className={styles.cartoucheMini}>
      <h1 className={styles.miniTitle}>
        <button type="button" onClick={() => setIntroOpen(true)} aria-expanded="false" title="Показать описание">
          Сказки <Chevron />
        </button>
      </h1>
    </header>
  );

  return (
    <IslandMap
      places={PLACES}
      kicker={kicker}
      stateOf={stateOf}
      selected={selected}
      start={first.id}
      onSelect={select}
      intro={intro}
      panel={
        tale && (
          <section className={`${styles.placeCard} ${styles.onMap}`} aria-live="polite">
            <button type="button" className={styles.close} onClick={() => setSelected(undefined)} aria-label="Закрыть">
              {/* Крестик рисуем линиями: у знака «×» в шрифте свои отступы, и он сидит не по центру. */}
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <TaleCard tale={tale} read={read.has(tale.id)} />
          </section>
        )
      }
      fallback={
        <div className={styles.mapPage}>
          <div className={styles.flatIntro}>{intro}</div>
          <StoryMap places={PLACES} kicker={kicker} stateOf={stateOf} selected={selected ?? first.id} onSelect={setSelected} />
          <section className={styles.placeCard} aria-live="polite">
            <TaleCard tale={tale ?? first} read={read.has((tale ?? first).id)} />
          </section>
        </div>
      }
    />
  );
}

/** Карточка места: что за сказка и вход в неё. */
function TaleCard({ tale, read }: { tale: Tale; read: boolean }) {
  return (
    <div className={styles.cardBody}>
      <span className={styles.kicker}>
        {tale.place.name}
        {read && (
          <span className={styles.finished}>
            {' '}
            · прочитана <Check />
          </span>
        )}
      </span>
      <Link to={routes.tale(tale.id)} className={styles.cardTitle} lang="el">
        {tale.title}
      </Link>
      <span className={styles.subtitle}>{tale.titleRu}</span>
      <p className={styles.tileIntro}>{tale.teaser}</p>
      <div className={styles.cardActions}>
        <Link to={routes.tale(tale.id)} className={buttonClassName(read ? 'secondary' : 'primary')}>
          {read ? 'Прочитать ещё раз' : 'Читать'} <Arrow />
        </Link>
      </div>
    </div>
  );
}

const INTRO_KEY = 'verbs-first:story-intro-seen';
/** Описание уже видели и свернули. Хранилище бывает недоступно (приватный режим) — тогда как в первый раз. */
function introSeen() {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}
function rememberIntroSeen() {
  try {
    localStorage.setItem(INTRO_KEY, '1');
  } catch {
    // Не запомнили — в следующий раз описание просто снова будет развёрнуто.
  }
}

/** Широкий экран: место хватает и описанию, и карточке сбоку от карты. */
function wide() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 761px)').matches;
}

function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path d={up ? 'M2 8l4-4 4 4' : 'M2 4l4 4 4-4'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
