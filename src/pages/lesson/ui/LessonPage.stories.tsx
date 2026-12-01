import type { Meta, StoryObj } from '@storybook/react-vite';
import { SCENE_LESSONS } from '@/entities/lesson';
import { LessonPage } from './LessonPage';

const lesson = SCENE_LESSONS[0]!;
const at = (url: string, path = '/lesson/:lessonId') => ({ route: { path, url } });
const step = (kind: string) => at(`/lesson/1/${lesson.steps.findIndex((s) => s.kind === kind) + 1}`, '/lesson/:lessonId/:step');
const done = (n: number) => ({ lesson_progress: [{ id: 'scene:1', completed: lesson.steps.slice(0, n).map((s) => s.id) }] });

/** Урок-сценка (docs/product/lessons.md): оглавление и шаги пяти этапов. */
const meta = {
  title: 'Экраны/Урок-сценка',
  component: LessonPage,
  parameters: { layout: 'fullscreen', shell: 'app', ...at('/lesson/1') },
} satisfies Meta<typeof LessonPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Оглавление: Story = { name: 'Оглавление: начало' };
export const ОглавлениеВПроцессе: Story = { name: 'Оглавление: пройдено 5 шагов', parameters: { db: done(5) } };
export const ОглавлениеПройдено: Story = { name: 'Оглавление: всё пройдено', parameters: { db: done(lesson.steps.length) } };
export const Слова: Story = { name: 'Шаг: слова', parameters: step('vocab') };
export const Правило: Story = { name: 'Шаг: правило', parameters: step('story') };
export const Задание: Story = { name: 'Шаг: задание с выбором', parameters: step('choice') };
export const Плитки: Story = { name: 'Шаг: соберите фразу', parameters: step('tiles') };
export const Сценка: Story = { name: 'Шаг: сценка', parameters: step('text') };
export const Своё: Story = { name: 'Шаг: расскажите о себе', parameters: step('composition') };
