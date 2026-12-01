import type { SVGProps } from 'react';
import styles from './icons.module.css';

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };

/** Линейные иконки в цвет текста (currentColor), размер по умолчанию — 1em. */
function Svg({ size = '1em', children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Динамик. pending — звук ещё грузится: вместо волн крутится дуга. */
export function SpeakerIcon({ pending = false, ...props }: IconProps & { pending?: boolean }) {
  return (
    <Svg {...props}>
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      {pending ? (
        <path className={styles.spin} d="M17.5 7.5a4.5 4.5 0 1 1-3.9 2.3" />
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      )}
    </Svg>
  );
}

export function SpeakerOffIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      <path d="m16 9 5 6" />
      <path d="m21 9-5 6" />
    </Svg>
  );
}

/** Карточки: две карточки со сдвигом, на передней — α. */
export function CardsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="6" width="10" height="13" rx="1.8" />
      <path d="M13 8.5h6a1.8 1.8 0 0 1 1.8 1.8v8.9A1.8 1.8 0 0 1 19 21h-7.2A1.8 1.8 0 0 1 10 19.2V19" />
      <path d="M10.2 10.3c-.3 2.2-.6 3.9 0 4.1M10 12c-.4-1.3-1-1.8-1.9-1.8-1.2 0-1.8 1-1.8 2.1 0 1.1.7 2.1 1.6 2.1 1 0 1.6-1.1 2-2.3" />
    </Svg>
  );
}

/** Свиток — раздел «Сказки» (легенды и мифы Кипра). */
export function ScrollIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M18 17V5.5A2.5 2.5 0 0 0 15.5 3H5.5A2.5 2.5 0 0 0 3 5.5V7h4" />
      <path d="M5.5 3A2.5 2.5 0 0 1 8 5.5V18.5A2.5 2.5 0 0 0 10.5 21h8a2.5 2.5 0 0 0 2.5-2.5V17H10.5v1.5A2.5 2.5 0 0 1 8 21" />
      <path d="M11 8h4M11 11.5h4" />
    </Svg>
  );
}

/** Листок календаря — раздел «Ежедневные». */
export function CalendarIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="5.5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      <path d="M8 14h2M14 14h2M8 17h2" />
    </Svg>
  );
}

/** Кубок месяца ежедневных: контур — ещё не получен, `filled` — получен. */
export function CupIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props}>
      <path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0V4z" fill={filled ? 'currentColor' : 'none'} fillOpacity={0.85} />
      <path d="M7.5 6H5a2.5 2.5 0 0 0 2.6 3.4M16.5 6H19a2.5 2.5 0 0 1-2.6 3.4" />
      <path d="M12 13.5V17M8.5 20h7M10 17h4l.6 3H9.4z" />
    </Svg>
  );
}

/** Раскрытая книга — раздел «Тексты». */
export function BookIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 6.5C10.3 5.2 7.8 4.6 3 4.8v13.4c4.8-.2 7.3.4 9 1.8 1.7-1.4 4.2-2 9-1.8V4.8c-4.8-.2-7.3.4-9 1.7z" />
      <path d="M12 6.5V20" />
      <path d="M6 8.5c1.5 0 2.7.2 3.6.6M6 11.5c1.5 0 2.7.2 3.6.6M14.4 9.1c.9-.4 2.1-.6 3.6-.6M14.4 12.1c.9-.4 2.1-.6 3.6-.6" />
    </Svg>
  );
}

/** Перевод: иероглиф и буква «A» — привычный знак переводчика. */
export function TranslateIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m5 8 6 6" />
      <path d="m4 14 6-6 2-3" />
      <path d="M2 5h12" />
      <path d="M7 2h1" />
      <path d="m22 22-5-10-5 10" />
      <path d="M14 18h6" />
    </Svg>
  );
}

/** Воспроизвести. */
export function PlayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
    </Svg>
  );
}

/** Пауза. */
export function PauseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 5v14M16 5v14" strokeWidth={3} />
    </Svg>
  );
}

/** Остановить: квадрат. */
export function StopIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />
    </Svg>
  );
}

/** Карандаш — исправить, переименовать. */
export function PencilIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </Svg>
  );
}

/** Колонна с ионической капителью — раздел «Справочник» (правила, на которых всё держится). */
export function ColumnIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 5.5h16" />
      <path d="M6.5 5.5a2 2 0 1 0 2 2M17.5 5.5a2 2 0 1 1-2 2" />
      <path d="M8.5 8.5v10M12 8.5v10M15.5 8.5v10" />
      <path d="M6 18.5h12M5 21h14" />
    </Svg>
  );
}

/** Профиль ученика: голова и плечи. */
export function ProfileIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </Svg>
  );
}

/** Главная: дом. */
export function HomeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9v10.5h12V9" />
      <path d="M10 19.5v-5h4v5" />
    </Svg>
  );
}

/** Учёба: открытая книга со стопкой. */
export function StudyIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 7c-1.8-1.4-4.4-2-8-1.8v12.6c3.6-.2 6.2.4 8 1.8 1.8-1.4 4.4-2 8-1.8V5.2C16.4 5 13.8 5.6 12 7z" />
      <path d="M12 7v12.6" />
    </Svg>
  );
}
