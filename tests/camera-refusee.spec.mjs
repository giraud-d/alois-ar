// Caméra refusée ou indisponible : un écran explique quoi faire, et
// « Réessayer » recharge la page. getUserMedia est remplacé par un rejet.
import { test, expect } from '@playwright/test';
import { espionner, relayerConsole } from './camera.mjs';

async function refuserCamera(page, nom) {
  await page.addInitScript((nom) => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refus simulé', nom));
  }, nom);
}

test('caméra refusée : explique comment l\'autoriser dans Chrome', async ({ page }) => {
  relayerConsole(page);
  await espionner(page);
  await refuserCamera(page, 'NotAllowedError');
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();

  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-state', 'camera-refusee');
  await expect(page.getByRole('heading', { name: 'La caméra est bloquée' })).toBeVisible();
  await expect(page.getByText('active « Caméra »')).toBeVisible();
  await expect(page.locator('#guidage')).toBeHidden();
  expect(await page.evaluate(() => window.__test.etats)).toEqual(['accueil', 'demarrage', 'camera-refusee']);

  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(body).toHaveAttribute('data-state', 'accueil');
  await expect(page.getByRole('button', { name: 'Commencer' })).toBeVisible();
});

test('caméra occupée : message dédié, pas l\'écran d\'autorisation', async ({ page }) => {
  relayerConsole(page);
  await refuserCamera(page, 'NotReadableError');
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();

  await expect(page.locator('body')).toHaveAttribute('data-state', 'erreur');
  await expect(page.getByText('utilisée par une autre application')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'La caméra est bloquée' })).toBeHidden();
});
