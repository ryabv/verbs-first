import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { SpeakButton } from '@/features/pronounce';
import { speak } from '@/shared/lib/speech';
import { Medallion } from '@/shared/ui/ornament';
import { OLYMPUS, SETTLEMENTS } from '../lib/cyprus';
import type { IslandScene } from '../lib/island-scene';
import styles from './IslandMap.module.css';
import type { PlaceState } from './StoryMap';

/** Место на карте: буква медальона, подпись и точка карты. */
export interface MapPlace {
  id: number;
  mark: string;
  name: string;
  x: number;
  y: number;
}

interface Props {
  places: readonly MapPlace[];
  /** Надпись над названием места (что там): «Сказка». */
  kicker: (p: MapPlace) => string;
  stateOf: (id: number) => PlaceState;
  /** Место, чья карточка открыта; нет — ничего не выделено. */
  selected: number | undefined;
  /** С какого места начать обзор. */
  start: number;
  onSelect: (id: number) => void;
  /** Заголовок страницы — картуш поверх карты, слева сверху. */
  intro: ReactNode;
  /** Карточка поверх карты (слева снизу; на телефоне — снизу во всю ширину); пусто — видна только карта. */
  panel: ReactNode;
  /** Что показать, если WebGL недоступен. */
  fallback: ReactNode;
}

/** Медальоны мест ближе этого (пиксели экрана) раздвигаются: иначе соседние места слипаются. */
const MIN_GAP = 64;

type Screen = { x: number; y: number; visible: boolean };

/** Поставить метку в точку экрана. */
function place(el: HTMLElement, q: Screen) {
  el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
  el.style.visibility = q.visible ? 'visible' : 'hidden';
}

/** Раздвинуть близкие точки экрана: несколько проходов попарного отталкивания. */
function spread(points: Screen[]) {
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i]!;
        const b = points[j]!;
        if (!a.visible || !b.visible) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= MIN_GAP) continue;
        // Совпали — разводим по горизонтали.
        if (d < 0.01) [dx, dy] = [1, 0];
        const push = (MIN_GAP - d) / 2 / (d || 1);
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}
/** Что подписано на карте: города (над церковью) и Олимп (над котом). */
interface MapLabel {
  name: string;
  greek: string;
  x: number;
  y: number;
  note?: string;
}
const LABELS: readonly MapLabel[] = [...SETTLEMENTS, OLYMPUS];

/** Подпись под точкой экрана (церковь, кот на Олимпе) — только над самой картой, не над медальонами и котами. */
function labelUnder(host: HTMLElement | null, scene: IslandScene | undefined, e: { target: EventTarget | null; clientX: number; clientY: number }) {
  if (!host || !scene || !(e.target instanceof HTMLCanvasElement)) return undefined;
  const r = host.getBoundingClientRect();
  const hit = scene.labelAt(e.clientX - r.left, e.clientY - r.top);
  const found = hit && LABELS.find((t) => t.name === hit.name);
  return found && { place: found, z: hit.z };
}

/**
 * Карта острова на весь экран под шапкой — фон страницы: 3D-рельеф (three.js, отдельный чанк), карту можно тащить
 * и приближать. Места глав — HTML-медальоны поверх холста: их положение пересчитывается
 * после каждого кадра, без перерисовки React.
 */
export function IslandMap({ places, kicker, stateOf, selected, start, onSelect, intro, panel, fallback }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<IslandScene | undefined>(undefined);
  const markers = useRef(new Map<number, HTMLLIElement>());
  /** Название города над церковью: под курсором или закреплённое кликом (тапом). */
  const townRef = useRef<HTMLDivElement>(null);
  const [town, setTown] = useState<{ place: MapLabel; z: number; pinned: boolean }>();
  const townAt = useRef<{ x: number; y: number; z: number } | undefined>(undefined);
  const townHide = useRef(0);
  const projectRef = useRef<((x: number, y: number, z?: number) => Screen) | undefined>(undefined);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  // Старт — приближенно у выбранного места (чуть севернее: впереди видно остров).
  const startRef = useRef(start);
  // Места не меняются за жизнь карты: цикл кадра берёт их из ref, сцена не пересоздаётся.
  const placesRef = useRef(places);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    void import('../lib/island-scene')
      .then(async ({ createIslandScene, loadHeightmap }) => {
        await loadHeightmap();
        if (cancelled) return;
        const here = placesRef.current.find((q) => q.id === startRef.current) ?? placesRef.current[0]!;
        const scene = createIslandScene(host, { x: here.x - 30, y: here.y - 45 });
        sceneRef.current = scene;
        scene.onFrame((project) => {
          projectRef.current = project;
          const townEl = townRef.current;
          if (townEl && townAt.current) place(townEl, project(townAt.current.x, townAt.current.y, townAt.current.z));
          const at = placesRef.current.map((p) => project(p.x, p.y));
          spread(at);
          placesRef.current.forEach((p, i) => {
            const el = markers.current.get(p.id);
            if (el) place(el, at[i]!);
          });
        });
        setStatus('ready');
      })
      .catch((error: unknown) => {
        // Нет WebGL или сцена не собралась — показываем плоскую карту, причину — в консоль.
        console.error('Карта острова: 3D-сцена не запустилась', error);
        if (!cancelled) setStatus('failed');
      });
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
    };
  }, []);

  const states = places.map((p) => stateOf(p.id));

  /** Точка — в свободной от карточки части экрана. */
  const focus = (x: number, y: number, z?: number, el?: HTMLElement) => {
    const host = hostRef.current;
    if (!host) return;
    const w = host.clientWidth;
    if (w > 760) {
      // Широкий экран: карточка слева — место посередине справа от неё.
      sceneRef.current?.focus(x, y, { x: 432 + (w - 432) / 2, y: host.clientHeight / 2 }, z);
      return;
    }
    // Телефон: табличка сверху, карточка снизу — место посередине между ними. Карточка появляется
    // после выбора, поэтому меряем на следующем кадре (её высота у глав разная).
    requestAnimationFrame(() => {
      const box = host.getBoundingClientRect();
      const top = introRef.current?.getBoundingClientRect().bottom ?? box.top;
      const bottom = panelRef.current?.getBoundingClientRect().top ?? box.bottom;
      // Соседние метки раздвинуты (spread) — метка стоит не ровно в своей точке. Сдвиг в пикселях
      // при том же приближении не меняется: ставим в центр саму метку, а не точку под ней.
      const raw = projectRef.current?.(x, y, z);
      const shown = el?.getBoundingClientRect();
      const dx = raw && shown ? shown.left - box.left - raw.x : 0;
      const dy = raw && shown ? shown.top - box.top - raw.y : 0;
      sceneRef.current?.focus(x, y, { x: w / 2 - dx, y: (top + bottom) / 2 - box.top - dy }, z);
    });
  };
  const select = (p: MapPlace) => {
    onSelect(p.id);
    focus(p.x, p.y, undefined, markers.current.get(p.id));
  };

  // Подпись — над куполом; дальше её двигает onFrame вместе с картой.
  useLayoutEffect(() => {
    townAt.current = town && { x: town.place.x, y: town.place.y, z: town.z };
    const el = townRef.current;
    if (!el) return;
    if (town && projectRef.current) place(el, projectRef.current(town.place.x, town.place.y, town.z));
    else el.style.visibility = 'hidden';
  }, [town]);
  useEffect(() => () => clearTimeout(townHide.current), []);
  // Клик (тап) по церкви — подпись остаётся и название звучит; клик мимо — подпись убирается.
  // Клик после перетаскивания карту не трогает: его гасит сцена.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const onClick = (e: globalThis.MouseEvent) => {
      if (townRef.current?.contains(e.target as Node)) return;
      const hit = labelUnder(host, sceneRef.current, e);
      setTown(hit && { ...hit, pinned: true });
      if (hit) void speak(hit.place.greek);
    };
    host.addEventListener('click', onClick);
    return () => host.removeEventListener('click', onClick);
  }, []);

  /** Навели мышью на церковь — над куполом название города. Ушли — гаснет не сразу: можно дотянуться до 🔊. */
  const hoverTown = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.buttons) return;
    if (townRef.current?.contains(e.target as Node)) return clearTimeout(townHide.current);
    const hit = labelUnder(hostRef.current, sceneRef.current, e);
    if (hit) {
      clearTimeout(townHide.current);
      if (hit.place !== town?.place) setTown({ ...hit, pinned: false });
    } else if (town && !town.pinned) {
      clearTimeout(townHide.current);
      townHide.current = window.setTimeout(() => setTown((t) => (t?.pinned ? t : undefined)), 350);
    }
  };
  const leaveTown = () => setTown((t) => (t?.pinned ? t : undefined));

  if (status === 'failed') return <>{fallback}</>;

  return (
    <div className={styles.band}>
      <div
        ref={hostRef}
        className={styles.host}
        data-status={status}
        onPointerMove={hoverTown}
        onPointerLeave={leaveTown}
      >
        {status === 'loading' && <p className={styles.loading}>Рисуем остров…</p>}
        <div ref={townRef} className={`${styles.marker} ${styles.townAnchor} light-palette`}>
          {town && (
            <div className={styles.town}>
              <span className={styles.townGreek} lang="el">
                {town.place.greek}
              </span>
              <SpeakButton text={town.place.greek} />
              <span className={styles.townName}>{town.place.name}</span>
              {town.place.note && <span className={styles.townNote}>{town.place.note}</span>}
            </div>
          )}
        </div>
        {/* Метки — всегда светлые (light-palette): на вечерней карте тёмные монеты терялись. */}
        <ul className={`${styles.markers} light-palette`} aria-label="Места на карте">
          {places.map((p, i) => {
            const state = states[i]!;
            const open = state !== 'fog';
            const isSelected = selected === p.id;
            return (
              <li
                key={p.id}
                ref={(el) => {
                  if (el) markers.current.set(p.id, el);
                  else markers.current.delete(p.id);
                }}
                className={styles.marker}
                data-state={state}
                data-selected={isSelected || undefined}
              >
                <button
                  type="button"
                  className={styles.markerBtn}
                  aria-pressed={isSelected}
                  aria-label={open ? `${kicker(p)}: ${p.name}` : `${kicker(p)}: место ещё скрыто`}
                  onClick={() => select(p)}
                >
                  <span className={styles.ring}>
                    {open ? (
                      <Medallion n={p.id} letter={p.mark} earned={state === 'done'} size="2.7rem" />
                    ) : (
                      <span className={styles.fogMark} aria-hidden="true">
                        ?
                      </span>
                    )}
                  </span>
                  {open && (
                    <span className={styles.plate}>
                      <span className={styles.plateKicker}>
                        {kicker(p)}
                      </span>
                      <span className={styles.plateTitle}>{p.name}</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <p className={styles.hint}>Тащите карту, колесо или щипок — масштаб</p>
      </div>
      <div className={styles.side}>
        <div ref={introRef} className={styles.intro}>
          {intro}
        </div>
        {panel && (
          <div ref={panelRef} className={styles.panel}>
            {panel}
          </div>
        )}
      </div>
    </div>
  );
}
