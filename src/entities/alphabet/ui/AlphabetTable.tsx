import type { ReactNode } from 'react';
import type { Letter } from '../model/types';
import styles from './Alphabet.module.css';

interface Props {
  letters: Letter[];
  /** Слот для кнопки озвучки названия буквы (из features). */
  renderSpeak?: (greek: string) => ReactNode;
}

/** Весь алфавит одной таблицей: буква, звук, название — компактно, чтобы охватить взглядом. Подробно — LetterGrid. */
export function AlphabetTable({ letters, renderSpeak }: Props) {
  return (
    <ol className={styles.table}>
      {letters.map((l) => (
        <li key={l.upper} className={styles.cell}>
          <span className={styles.cellGlyph} lang="el">
            {l.upper}
            {l.lower}
          </span>
          <span className={styles.cellSound}>[{l.sound}]</span>
          <span className={styles.cellName}>
            <span lang="el">{l.name}</span>
            {renderSpeak?.(l.speakAs ?? l.name)}
          </span>
        </li>
      ))}
    </ol>
  );
}
