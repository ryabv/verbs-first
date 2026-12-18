import type { Meta, StoryObj } from '@storybook/react-vite';
import { InstallApp } from './InstallApp';

/**
 * «Установить приложение» в профиле: по браузеру — системное окно или инструкция; в приложении блока нет.
 * Состояние — `parameters.install`. Весь профиль на iPhone — «Экраны/Профиль».
 */
const meta = {
  title: 'Фичи/Установить приложение',
  component: InstallApp,
} satisfies Meta<typeof InstallApp>;
export default meta;
type Story = StoryObj<typeof meta>;

const open = async ({ canvas, userEvent }: Parameters<NonNullable<Story['play']>>[0]) => {
  await userEvent.click(await canvas.findByRole('button', { name: /Установить приложение/ }));
};

export const Chrome: Story = { name: 'Chrome, Android: системное окно', parameters: { install: 'prompt' } };
export const IPhone: Story = { name: 'iPhone: инструкция', parameters: { install: 'ios' }, play: open };
export const MacSafari: Story = { name: 'Safari на Mac: инструкция', parameters: { install: 'mac-safari' }, play: open };
export const Установлено: Story = { name: 'Только что установили', parameters: { install: 'installed' } };
