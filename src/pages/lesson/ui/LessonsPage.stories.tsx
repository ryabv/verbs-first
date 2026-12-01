import type { Meta, StoryObj } from '@storybook/react-vite';
import { SCENE_LESSONS } from '@/entities/lesson';
import { LessonsPage } from './LessonsPage';

const done = (n: number, steps: number) => ({ id: `scene:${n}`, completed: SCENE_LESSONS[n - 1]!.steps.slice(0, steps).map((s) => s.id) });

/** Оглавление уроков (/lessons): алфавит, уроки-сценки с прогрессом, «Скоро». */
const meta = {
  title: 'Экраны/Уроки: оглавление',
  component: LessonsPage,
  parameters: { layout: 'fullscreen', shell: 'app', route: { path: '/lessons', url: '/lessons' } },
} satisfies Meta<typeof LessonsPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Начало: Story = { name: 'Ничего не пройдено' };
export const Середина: Story = {
  name: 'Урок 1 пройден, урок 2 начат',
  parameters: { db: { lesson_progress: [done(1, SCENE_LESSONS[0]!.steps.length), done(2, 4)] } },
};
