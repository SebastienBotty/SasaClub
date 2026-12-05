import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { dayKey } from "../../lib/scoring.mjs";

async function signup(page, name, suffix) {
  await page.getByLabel("Prénom ou pseudo").fill(name);
  await page.getByLabel("Adresse e-mail").fill(`${name.toLowerCase()}-${suffix}@example.test`);
  await page.getByLabel("Mot de passe").fill("Mot de passe pour les tests 123");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
}

test("declarations, invitations and standings update across accounts", async ({ browser, page }, testInfo) => {
  const suffix = randomUUID();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Qui est la plus grosse Sasa ?" })).toBeVisible();
  await testInfo.attach("accueil bureau", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  await signup(page, "Camille", suffix);
  await expect(page.getByRole("heading", { name: "Mes groupes" })).toBeVisible();
  await page.getByLabel("Nom du groupe").fill("Club du jeudi");
  await page.getByRole("button", { name: "Créer le groupe" }).click();
  await expect(page.getByRole("heading", { name: "Club du jeudi" })).toBeVisible();
  const clubUrl = page.url();

  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByRole("checkbox", { name: "Dos", exact: true }).check();
  await page.getByRole("checkbox", { name: "Biceps", exact: true }).check();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Journée enregistrée.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Camille" }).getByText("+1 pt")).toBeVisible();
  const done = page.getByRole("button", { name: /Camille.*Séance faite.*Dos, Biceps/ });
  await done.hover();
  await expect(page.locator(".calendar-detail")).toContainText("Dos, Biceps");

  await page.locator("summary").filter({ hasText: "Inviter" }).click();
  await page.getByRole("button", { name: "Générer un lien" }).click();
  await expect(page.getByLabel("Lien d’invitation")).toHaveValue(/\/invitation\//);
  const inviteUrl = await page.getByLabel("Lien d’invitation").inputValue();

  const guest = await browser.newPage();
  await guest.goto(inviteUrl);
  await signup(guest, "Rayan", suffix);
  await guest.getByRole("button", { name: "Rejoindre le groupe" }).click();
  await expect(guest.getByRole("heading", { name: "Club du jeudi" })).toBeVisible();
  await expect(guest.getByText("2 membres")).toBeVisible();
  await expect(guest.getByText("Inviter", { exact: false })).toHaveCount(0);
  await guest.getByRole("radio", { name: "Non", exact: true }).check();
  await guest.getByRole("radio", { name: "Non, séance manquée" }).check();
  await guest.getByRole("combobox", { name: "Pourquoi la séance a-t-elle été manquée ?" }).selectOption("autre");
  await guest.getByLabel("Précision (facultative)").fill("Déplacement");
  await guest.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(guest.getByRole("button", { name: /Rayan.*Séance manquée.*Déplacement/ })).toHaveCount(1);
  await expect(guest.locator(".sasa")).toContainText("Rayan");
  await expect(guest.locator(".sasa")).toContainText("-1 pt");
  await guest.getByRole("button", { name: "Mois", exact: true }).click();
  await expect(guest.locator(".sasa")).toContainText("-1 pt");

  await guest.getByRole("radio", { name: "Oui, repos" }).check();
  await guest.getByRole("button", { name: "Mettre à jour" }).click();
  await expect(guest.getByRole("button", { name: /Rayan.*Jour de repos/ })).toHaveCount(1);
  await expect(guest.getByRole("button", { name: /Rayan.*Séance manquée/ })).toHaveCount(0);
  await expect(guest.getByRole("listitem").filter({ hasText: "Rayan" }).getByText("0 pt")).toBeVisible();

  const outsider = await browser.newPage();
  await outsider.goto(inviteUrl);
  await signup(outsider, "Morgan", suffix);
  await outsider.getByRole("button", { name: "Rejoindre le groupe" }).click();
  await expect(outsider.getByRole("alert").filter({ hasText: "déjà été utilisée" })).toBeVisible();
  await outsider.goto(clubUrl);
  await expect(outsider.getByRole("heading", { name: "Page introuvable" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /Rayan.*Jour de repos/ })).toHaveCount(1);
  await expect(page.getByLabel("Année de l’activité")).toHaveValue(dayKey().slice(0, 4));
  await testInfo.attach("groupe bureau", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  await guest.getByRole("button", { name: "Déconnexion" }).click();
  await expect(guest.getByRole("button", { name: "Se connecter", exact: true })).toBeVisible();
  await guest.getByRole("button", { name: "Se connecter", exact: true }).click();
  await guest.getByLabel("Adresse e-mail").fill(`rayan-${suffix}@example.test`);
  await guest.getByLabel("Mot de passe").fill("Mot de passe pour les tests 123");
  await guest.getByRole("button", { name: "Me connecter" }).click();
  await expect(guest.getByRole("link", { name: "Club du jeudi" })).toBeVisible();
  await guest.close();
  await outsider.close();
});

test("the public page previews check-in questions and activity on mobile", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Qui est la plus grosse Sasa ?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("link", { name: "Essayer la déclaration" }).click();
  await expect(page).toHaveURL(/#declaration$/);
  await expect(page.getByRole("group", { name: "Séance faite aujourd’hui ?" })).toBeVisible();
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByRole("checkbox", { name: "Dos", exact: true }).check();
  await page.getByRole("button", { name: "Voir le résultat" }).click();
  await expect(page.locator("#declaration").getByRole("status")).toContainText("+1 pt");

  await page.getByRole("radio", { name: "Non", exact: true }).check();
  await page.getByRole("radio", { name: "Oui, repos" }).check();
  await page.getByRole("button", { name: "Voir le résultat" }).click();
  await expect(page.locator("#declaration").getByRole("status")).toContainText("0 pt");

  await page.getByRole("radio", { name: "Non, séance manquée" }).check();
  await page.getByRole("combobox", { name: "Pourquoi la séance a-t-elle été manquée ?" }).selectOption("fatigue");
  await page.getByRole("button", { name: "Voir le résultat" }).click();
  await expect(page.locator("#declaration").getByRole("status")).toContainText("-1 pt");
  await expect(page.getByRole("radio", { name: "Non, séance manquée" })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Pourquoi la séance a-t-elle été manquée ?" })).toHaveValue("fatigue");
  await page.getByRole("button", { name: /Camille.*Séance faite/ }).last().click();
  await expect(page.locator(".calendar-detail")).toContainText("Dos, Biceps");
  await testInfo.attach("mobile", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
});
