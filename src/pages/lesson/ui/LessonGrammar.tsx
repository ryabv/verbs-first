import { Link } from 'react-router';
import type { Course } from '@/entities/lesson';
import { routes } from '@/shared/config/routes';
import styles from './Lessons.module.css';

/** Что урок проходит из грамматики: темы чипами; если в справочнике есть правило — тема ведёт на него. */
export function LessonGrammar({ grammar }: { grammar: Course['grammar'] }) {
  if (!grammar?.length) return null;
  return (
    <span className={styles.grammar}>
      <span className={styles.grammarLabel}>Грамматика</span>
      <span className={styles.grammarList}>
        {grammar.map((g) => {
          if (!g.rule) return <span key={g.title} className={styles.grammarItem}>{g.title}</span>;
          const [topic, rule] = g.rule.split('#');
          return (
            <Link key={g.title} to={routes.grammar(topic, rule)} className={`${styles.grammarItem} ${styles.grammarLink}`} title="Открыть в справочнике">
              {g.title}
            </Link>
          );
        })}
      </span>
    </span>
  );
}
