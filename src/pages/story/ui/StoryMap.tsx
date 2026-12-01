import { useEffect, useRef } from 'react';
import { MAP_H as H, MAP_W as W } from '../lib/island';
import { IslandArt } from './IslandArt';
import type { MapPlace } from './IslandMap';
import styles from './StoryMap.module.css';

export type PlaceState = 'done' | 'current' | 'open' | 'fog';

interface Props {
  places: readonly MapPlace[];
  kicker: (p: MapPlace) => string;
  stateOf: (id: number) => PlaceState;
  selected: number;
  onSelect: (id: number) => void;
}

/**
 * Плоская карта Кипра — запасная, когда нет WebGL для 3D-карты (IslandMap).
 * Рисунок — в SVG; места — кнопки поверх (в процентах от размера карты).
 */
export function StoryMap({ places, kicker, stateOf, selected, onSelect }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  // На телефоне карта шире экрана и листается вбок — открываем на выбранном месте.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const current = scroller?.querySelector<HTMLElement>('[data-selected]');
    if (!scroller || !current || scroller.scrollWidth <= scroller.clientWidth) return;
    const r = current.getBoundingClientRect();
    const box = scroller.getBoundingClientRect();
    scroller.scrollLeft += r.left - box.left - box.width / 2;
  }, []);

  return (
    <div className={styles.scroller} ref={scrollerRef}>
      <div className={styles.wrap}>
        <svg className={styles.map} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <IslandArt />
        </svg>

        <ul className={styles.places} aria-label="Места на карте">
          {places.map((p) => {
            const state = stateOf(p.id);
            return (
              <li
                key={p.id}
                className={styles.placeItem}
                style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
                data-selected={selected === p.id || undefined}
              >
                <button
                  type="button"
                  className={[styles.place, styles[state], selected === p.id && styles.selected].filter(Boolean).join(' ')}
                  aria-pressed={selected === p.id}
                  aria-label={`${kicker(p)}: ${p.name}`}
                  title={`${kicker(p)}: ${p.name}`}
                  onClick={() => onSelect(p.id)}
                >
                  <span className={styles.dot} aria-hidden="true">
                    {p.mark}
                  </span>
                </button>
                <span className={styles.label}>{p.name}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
