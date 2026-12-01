import type { Meta, StoryObj } from '@storybook/react-vite';
import { StoryPage } from './StoryPage';
import { TalePage } from './TalePage';

const read = (...ids: number[]) => ids.map((n) => ({ id: `tale:${n}`, completed: ['read'] }));

/** «Сказки»: карта Кипра со сказками (/island) и страница сказки (/tale/:id). */
const meta = {
  title: 'Экраны/Сказки',
  component: StoryPage,
  parameters: { layout: 'fullscreen', shell: 'app', route: { path: '/island', url: '/island' } },
} satisfies Meta<typeof StoryPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Карта: Story = { name: 'Карта: ничего не прочитано' };
export const КартаПрочитано: Story = { name: 'Карта: прочитаны 1 и 2', parameters: { db: { lesson_progress: read(1, 2) } } };
export const Сказка: Story = {
  name: 'Сказка: Дигенис',
  render: () => <TalePage />,
  parameters: { route: { path: '/tale/:taleId', url: '/tale/2' } },
};
export const СказкаПрочитана: Story = {
  name: 'Сказка прочитана',
  render: () => <TalePage />,
  parameters: { route: { path: '/tale/:taleId', url: '/tale/3' }, db: { lesson_progress: read(3) } },
};
