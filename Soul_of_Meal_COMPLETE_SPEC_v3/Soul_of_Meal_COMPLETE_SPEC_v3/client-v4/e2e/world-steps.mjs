import { expect } from '@playwright/test';

export async function leaveOpening(page) {
  await page.getByRole('button', { name: 'Bỏ qua mở đầu', exact: true }).click();
}

export async function arrive(page, landmark) {
  await expect(page.locator('#world-go')).toBeEnabled();
  await page.getByRole('button', { name: 'Bản đồ', exact: true }).click();
  await page.locator('#world-spots').getByRole('button', { name: landmark, exact: true }).click();
  const button = page.locator('#world-interact');
  await expect(button).toContainText(landmark, { timeout: 7_000 });
  await expect(button).toBeEnabled();
  return button;
}

export async function interact(page, landmark) {
  await (await arrive(page, landmark)).click();
}

export async function returnToTown(page) {
  const world = page.locator('#world-title');
  await expect(world).toBeVisible();
  if (await world.textContent() !== 'Làng Khởi Vị') {
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Về Làng Khởi Vị', exact: true }).click();
  }
}

export async function visitHall(page, counter) {
  await interact(page, 'Hội quán');
  await interact(page, counter);
}

export async function openTraining(page, activity) {
  await returnToTown(page);
  await interact(page, 'Võ đường');
  await page.getByRole('dialog', { name: 'Võ đường' }).getByRole('button', { name: activity, exact: true }).click();
}

export async function openGarden(page) {
  await returnToTown(page);
  await interact(page, 'Tiệm nguyên liệu');
  await interact(page, 'Vườn làng');
}
