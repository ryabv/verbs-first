import { useSyncExternalStore } from 'react';

/** Событие Chrome / Edge / Android «сайт можно установить» (в типах DOM его нет). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Как установить приложение здесь:
 * - `prompt` — браузер дал системное окно установки (Chrome, Edge, Android);
 * - `ios` — iPhone / iPad: только вручную, «Поделиться → На экран „Домой“»;
 * - `mac-safari` — Safari на Mac: «Файл → Добавить в Dock»;
 * - `installed` — только что установили;
 * - `none` — уже открыто как приложение или браузер установку не умеет: кнопки нет.
 */
export type InstallState = 'prompt' | 'ios' | 'mac-safari' | 'installed' | 'none';

let deferred: InstallPromptEvent | null = null;
/** Состояние, заданное историей Storybook (`parameters.install`); в приложении — null. */
let forced: InstallState | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Открыто как установленное приложение (в манифесте display — fullscreen), а не во вкладке браузера. */
const mode = (m: string) => window.matchMedia(`(display-mode: ${m})`).matches;

function isStandalone(): boolean {
  return mode('standalone') || mode('fullscreen') || mode('minimal-ui') || (navigator as { standalone?: boolean }).standalone === true;
}

const ua = () => navigator.userAgent;
const isIos = () => /iphone|ipad|ipod/i.test(ua()) || (/Macintosh/.test(ua()) && navigator.maxTouchPoints > 1);
const isMacSafari = () => /Macintosh/.test(ua()) && /Version\/\d+.*Safari/.test(ua()) && !/Chrome|Chromium|Edg|Firefox/.test(ua());

/**
 * Слушать «можно установить» с самого старта: браузер присылает событие один раз, часто до открытия профиля.
 * Вызывается в app до первого кадра.
 */
export function listenInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // своё окно браузера не показываем — установка по кнопке в профиле
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

/** Для историй Storybook: показать блок так, как его видят на iPhone, в Chrome… (null — как в браузере). */
export function forceInstallState(state: InstallState | null): void {
  forced = state;
  notify();
}

function snapshot(): InstallState {
  if (forced) return forced;
  if (installed) return 'installed';
  if (isStandalone()) return 'none';
  if (deferred) return 'prompt';
  if (isIos()) return 'ios';
  if (isMacSafari()) return 'mac-safari';
  return 'none';
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Состояние установки (реактивно). */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, snapshot, () => 'none');
}

/** Открыть системное окно установки (только в состоянии `prompt`). */
export async function promptInstall(): Promise<void> {
  const e = deferred;
  if (!e) return;
  try {
    await e.prompt();
  } catch {
    return; // окно установки браузер не открыл (нужно нажатие пользователя) — кнопка остаётся
  }
  const { outcome } = await e.userChoice;
  // Событие одноразовое: отказались — браузер пришлёт новое позже.
  deferred = null;
  if (outcome === 'accepted') installed = true;
  notify();
}
