import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import pg from "pg";
import { dayKey, offsetDay } from "../../lib/activity.ts";

const password = "Sasa1234";
const editAnnouncementKey = "sasaoupa:checkin-edit-announcement";

async function skipEditAnnouncement(page: Page) {
  await page.addInitScript((key) => localStorage.setItem(key, "seen"), editAnnouncementKey);
}

async function signup(page: Page, name: string, suffix: string) {
  await page.getByRole("complementary", { name: "Cookies" }).getByRole("button", { name: "Compris" }).click();
  await page.getByLabel("Prénom ou pseudo").fill(name);
  await page.getByLabel("Adresse e-mail").fill(`${name.toLowerCase()}-${suffix}@example.test`);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByLabel("Confirmer le mot de passe").fill(password);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
}

async function trackCheckinAudio(page: Page) {
  await page.addInitScript(() => {
    const durations: number[] = [];
    Reflect.set(window, "checkinAudioDurations", durations);
    const originalStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      durations.push(args[2] ?? this.buffer?.duration ?? 0);
      return originalStart.apply(this, args);
    };
  });
}

test("declarations, invitations and standings update across accounts", async ({
  browser,
  page,
}, testInfo) => {
  const suffix = randomUUID();
  await skipEditAnnouncement(page);
  await trackCheckinAudio(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Qui est la plus grosse Sasa ?" })).toBeVisible();
  await testInfo.attach("accueil bureau", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await signup(page, "Camille", suffix);
  await expect(page.getByRole("heading", { name: "Mes groupes" })).toBeVisible();
  await page.getByRole("link", { name: "Mon profil" }).click();
  await expect(page.getByRole("heading", { name: "Mon profil", exact: true })).toBeVisible();
  await expect(page.getByText("Depuis l’inscription")).toBeVisible();
  await expect(page.getByRole("img", { name: "Aperçu de la photo de profil" })).toHaveText("C");
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mes groupes" })).toBeVisible();
  await page.getByLabel("Nom du groupe").fill("Club du jeudi");
  await page.getByRole("button", { name: "Créer le groupe" }).click();
  await expect(page.getByRole("heading", { name: "Club du jeudi" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Agrandir le calendrier" })).toHaveCount(0);
  const clubUrl = page.url();
  const directProfile = await page.context().newPage();
  await directProfile.goto(new URL("/profil", clubUrl).href);
  await directProfile.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(directProfile).toHaveURL(clubUrl);
  await directProfile.close();
  const ownerArt = page.locator(".hero-art");
  await expect(ownerArt).toHaveCSS("background-image", /arcade-press\.png/);

  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByRole("checkbox", { name: "Dos", exact: true }).check();
  await page.getByRole("checkbox", { name: "Biceps", exact: true }).check();
  await page.locator("#declaration").screenshot({ path: testInfo.outputPath("declaration-faite-bureau.png") });
  const [successAudio] = await Promise.all([
    page.waitForResponse((response) =>
      response.url().endsWith("/audios/updatepelgo-success-221935.mp3"),
    ),
    page.getByRole("button", { name: "Enregistrer", exact: true }).click(),
  ]);
  expect(successAudio.ok()).toBe(true);
  const workoutDialog = page.getByRole("dialog", { name: "Séance terminée !" });
  await expect(workoutDialog).toContainText("Bien joué, ta séance est enregistrée.");
  await expect(workoutDialog.getByRole("img", { name: /Tié le boss/ })).toHaveJSProperty(
    "naturalWidth",
    640,
  );
  await expect(workoutDialog.locator(".checkin-confetti")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "checkinAudioDurations")))
    .toHaveLength(1);
  expect(await page.evaluate(() => Reflect.get(window, "checkinAudioDurations")[0])).toBeCloseTo(
    2.1,
    1,
  );
  await testInfo.attach("séance terminée", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await workoutDialog.getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByText("Journée enregistrée.")).toBeVisible();
  const chadList = page.getByRole("list", { name: "Classement mensuel" });
  const rankings = page.getByRole("region", { name: "Classement mensuel" });
  const sasa = page.getByRole("region", { name: "Plus grosse Sasa" });
  const streaks = page.getByRole("list", { name: "Séances consécutives" });
  await expect(
    chadList.getByRole("listitem").filter({ hasText: "Camille" }).locator(".ranking-counts"),
  ).toHaveText("0 dodge - 1 séance");
  await expect(rankings).not.toContainText(/\b(?:points?|pts?)\b/i);
  await expect(rankings.getByRole("button", { name: /Semaine|Mois/ })).toHaveCount(0);
  const done = page.getByRole("button", { name: /Camille.*Séance faite.*Dos, Biceps/ });
  await expect(done.locator("svg")).toHaveCount(0);
  await done.hover();
  await expect(page.locator(".calendar-detail")).toContainText("Dos, Biceps");
  await page.getByText("Filtrer par muscle", { exact: true }).click();
  const bicepsFilter = page
    .getByRole("group", { name: "Muscles à mettre en évidence" })
    .getByRole("checkbox", { name: "Biceps", exact: true });
  await bicepsFilter.check();
  await expect(done).toHaveAccessibleName(/Correspond au filtre/);
  await expect(done).toHaveCSS("border-image-source", /rgb\(232, 133, 255\)/);
  await testInfo.attach("filtre par muscle bureau", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await bicepsFilter.uncheck();
  await page.getByText("Filtrer par muscle", { exact: true }).click();

  await page.setViewportSize({ width: 320, height: 720 });
  const inviteToggle = page.locator(".invite > summary");
  const inviteMenu = page.locator(".invite-popover");
  await inviteToggle.click();
  await expect(inviteMenu).toBeInViewport({ ratio: 1 });
  const groupToolbarBounds = (await page.locator(".group-toolbar").boundingBox())!;
  expect((await inviteMenu.boundingBox())!.y).toBeGreaterThan(groupToolbarBounds.y + groupToolbarBounds.height);
  await page.getByRole("button", { name: "Générer un lien" }).click();
  await expect(page.getByLabel("Lien d’invitation")).toHaveValue(/\/invitation\//);
  await expect(inviteMenu).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("invitation-groupe-mobile.png") });
  const inviteUrl = await page.getByLabel("Lien d’invitation").inputValue();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(inviteMenu).toBeInViewport({ ratio: 1 });
  await inviteToggle.click();
  await page.setViewportSize({ width: 1280, height: 720 });

  const guest = await browser.newPage();
  await skipEditAnnouncement(guest);
  await trackCheckinAudio(guest);
  await guest.goto(inviteUrl);
  await signup(guest, "Rayan", suffix);
  await guest.getByRole("button", { name: "Rejoindre le groupe" }).click();
  await expect(guest.getByRole("heading", { name: "Club du jeudi" })).toBeVisible();
  await expect(guest.getByText("2 membres")).toBeVisible();
  await expect(guest.locator("summary").filter({ hasText: "Inviter" })).toBeVisible();
  await expect(guest.getByText("Gérer le groupe", { exact: true })).toHaveCount(0);
  await guest.setViewportSize({ width: 320, height: 720 });
  const accountMenu = guest.getByRole("button", { name: "Menu du compte" });
  const mobileHeader = guest.getByRole("navigation", { name: "Navigation principale" });
  await expect(mobileHeader.getByRole("combobox", { name: "Changer de groupe" })).toBeVisible();
  await expect(mobileHeader.getByRole("link", { name: "Mon profil" })).toHaveCount(0);
  expect((await mobileHeader.boundingBox())!.height).toBeLessThan(72);
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await accountMenu.click();
  await expect(mobileHeader.getByRole("link", { name: "Mon profil" })).toBeVisible();
  await expect(mobileHeader.getByRole("button", { name: "Déconnexion" })).toBeVisible();
  await testInfo.attach("menu mobile 320 px", {
    body: await guest.screenshot(),
    contentType: "image/png",
  });
  await guest.keyboard.press("Escape");
  await expect(accountMenu).toHaveAttribute("aria-expanded", "false");
  await guest.setViewportSize({ width: 390, height: 844 });
  const guestArt = guest.locator(".hero-art");
  await expect(guestArt).toBeVisible();
  await expect(guestArt).toHaveCSS("background-image", /arcade-press\.png/);
  await guest.getByRole("link", { name: "Déclarer ma journée" }).click();
  await expect(guest).toHaveURL(/#declaration$/);
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await guest.getByRole("radio", { name: "Non", exact: true }).check();
  await guest.getByRole("radio", { name: "Non, séance manquée" }).check();
  const reasonSelect = guest.getByRole("combobox", {
    name: "Pourquoi la séance a-t-elle été manquée ?",
  });
  await expect(reasonSelect.getByRole("option")).toHaveText([
    "Choisir une raison",
    "Manque de temps",
    "Fatigue",
    "Imprévu",
    "Lendemain de soirée",
    "Déplacement",
    "Blessure/douleur",
    "Aucune des raisons citées",
  ]);
  await reasonSelect.selectOption("autre");
  await guest.getByLabel("Précision (facultative)").fill("Déplacement");
  await guest.setViewportSize({ width: 320, height: 720 });
  const checkin = guest.locator("#declaration");
  const answers = await checkin.getByRole("group", { name: "Séance faite aujourd’hui ?" }).locator("label").all();
  const [yesBounds, noBounds] = await Promise.all(answers.map((answer) => answer.boundingBox()));
  expect(yesBounds?.y).toBe(noBounds?.y);
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await checkin.screenshot({ path: testInfo.outputPath("declaration-manquee-mobile.png") });
  await guest.setViewportSize({ width: 390, height: 844 });
  await guest.getByRole("button", { name: "Enregistrer", exact: true }).click();
  const alert = guest.getByRole("alertdialog", { name: "TU ES UNE SASA" });
  await expect(alert).toBeVisible();
  const alertArt = alert.getByRole("img", { name: "Le personnage SASA pointe du doigt vers toi." });
  await expect(alertArt).toBeVisible();
  await expect(alertArt).toHaveJSProperty("naturalWidth", 640);
  await expect(alert).toContainText("Not my business, t'es une sasa");
  await expect
    .poll(() => guest.evaluate(() => Reflect.get(window, "checkinAudioDurations")))
    .toEqual([10]);
  await testInfo.attach("alerte SASA mobile", {
    body: await guest.screenshot(),
    contentType: "image/png",
  });
  await alert.getByRole("button", { name: "Fermer" }).click();
  await expect(alert).toHaveCount(0);
  await expect(
    guest.getByRole("button", { name: /Rayan.*Séance manquée.*Déplacement/ }),
  ).toHaveCount(1);
  await guest.reload();
  await expect(guest.getByRole("radio", { name: "Non, séance manquée" })).toBeChecked();
  await expect(reasonSelect).toHaveValue("autre");
  await expect(guest.getByLabel("Précision (facultative)")).toHaveValue("Déplacement");
  await guest.getByRole("button", { name: /Rayan.*Séance manquée.*Déplacement/ }).click();
  await expect(guest.locator(".calendar-detail")).toContainText("Déplacement");
  await testInfo.attach("groupe mobile", {
    body: await guest.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await guest.getByText("Filtrer par muscle", { exact: true }).click();
  const muscleFilter = guest.getByRole("group", { name: "Muscles à mettre en évidence" });
  const guestDone = guest.getByRole("button", { name: /Camille.*Séance faite.*Dos, Biceps/ });
  const guestMissed = guest.getByRole("button", { name: /Rayan.*Séance manquée.*Déplacement/ });
  const pectorauxFilter = muscleFilter.getByRole("checkbox", { name: "Pectoraux" });
  const dosFilter = muscleFilter.getByRole("checkbox", { name: "Dos", exact: true });
  await pectorauxFilter.check();
  await expect(guestDone).toHaveCSS("opacity", "0.35");
  await dosFilter.check();
  await expect(guestDone).toHaveAccessibleName(/Correspond au filtre/);
  const mobileBicepsFilter = muscleFilter.getByRole("checkbox", { name: "Biceps", exact: true });
  await mobileBicepsFilter.check();
  await expect(guestDone).toHaveCSS(
    "border-image-source",
    /rgb\(87, 199, 255\).*rgb\(232, 133, 255\)/,
  );
  await expect(guestMissed).toHaveCSS("opacity", "0.35");
  await expect(guestMissed).toHaveCSS("border-image-source", "none");
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await testInfo.attach("filtre par muscle mobile", {
    body: await guest.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  const expandCalendar = guest.getByRole("button", { name: "Agrandir le calendrier" });
  const fullscreenCalendar = guest.getByRole("dialog", { name: "Activité du groupe" });
  const calendarScroll = guest.getByLabel("Calendrier annuel défilant");
  const scrollPosition = await calendarScroll.evaluate((element) => {
    // Keep the tested offset within reach after the viewport widens in landscape.
    element.scrollLeft = Math.min(element.scrollLeft + 31, element.scrollWidth - element.clientWidth - 650);
    return element.scrollLeft;
  });
  await expandCalendar.click();
  await expect(fullscreenCalendar).toBeVisible();
  const fullscreenGrid = fullscreenCalendar.locator(".calendar");
  const fullscreenLegend = fullscreenCalendar.getByRole("list", { name: "Légende" });
  const closeFullscreen = fullscreenCalendar.getByRole("button", { name: "Fermer" });
  expect(await fullscreenCalendar.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await expect(fullscreenGrid).toHaveJSProperty("clientWidth", 844);
  await expect(fullscreenCalendar.getByRole("combobox")).toHaveCount(0);
  await expect(fullscreenCalendar.getByText("Filtrer par muscle")).toHaveCount(0);
  await expect(fullscreenLegend).toBeInViewport({ ratio: 1 });
  await expect(calendarScroll).toHaveJSProperty("scrollLeft", scrollPosition);
  await expect(guestDone).toHaveAccessibleName(/Correspond au filtre/);
  const fullscreenScreenshot = testInfo.outputPath("calendrier-plein-ecran.png");
  await guest.screenshot({ path: fullscreenScreenshot });
  await testInfo.attach("calendrier plein écran", { path: fullscreenScreenshot, contentType: "image/png" });
  await guest.setViewportSize({ width: 844, height: 390 });
  expect(await fullscreenCalendar.boundingBox()).toEqual({ x: 0, y: 0, width: 844, height: 390 });
  expect(await closeFullscreen.boundingBox()).toEqual({ x: 792, y: 8, width: 44, height: 44 });
  const landscapeGrid = (await fullscreenGrid.boundingBox())!;
  expect((await fullscreenLegend.boundingBox())!.y).toBeGreaterThan(landscapeGrid.y + landscapeGrid.height);
  await expect(fullscreenCalendar).toHaveCSS("transform", "none");
  await testInfo.attach("calendrier plein écran paysage", {
    body: await guest.screenshot(),
    contentType: "image/png",
  });
  await guest.setViewportSize({ width: 390, height: 844 });
  await closeFullscreen.click();
  await expect(fullscreenCalendar).toHaveCount(0);
  await expect(expandCalendar).toBeFocused();
  await expect(calendarScroll).toHaveJSProperty("scrollLeft", scrollPosition);
  await expect(dosFilter).toBeChecked();
  await expandCalendar.click();
  await expect(fullscreenCalendar).toBeVisible();
  await guestMissed.click();
  await expect(fullscreenCalendar.getByRole("status")).toContainText("Déplacement");
  await guest.keyboard.press("Escape");
  await expect(fullscreenCalendar).toHaveCount(0);
  await dosFilter.uncheck();
  await mobileBicepsFilter.uncheck();
  await pectorauxFilter.uncheck();
  await expect(guestDone).toHaveCSS("opacity", "1");
  await expect(guestDone).not.toHaveAccessibleName(/Correspond au filtre/);
  const guestSasa = guest.getByRole("region", { name: "Plus grosse Sasa" });
  await expect(guestSasa.getByRole("link", { name: "Rayan" })).toBeVisible();
  await expect(guestSasa.locator(".ranking-counts")).toHaveText("1 dodge - 0 séance");

  await guest.emulateMedia({ reducedMotion: "reduce" });
  for (const [reason, message] of [
    ["temps", "On a toujours le temps. Excuse bidon"],
    ["imprevu", "Bah trouve un autre moment pour le faire?"],
  ]) {
    await reasonSelect.selectOption(reason);
    await guest.getByRole("button", { name: "Mettre à jour" }).click();
    await expect(alert).toContainText(message);
    expect(
      await alert.evaluate((element) => getComputedStyle(element, "::backdrop").animationName),
    ).toBe("none");
    await guest.keyboard.press("Escape");
    await expect(alert).toHaveCount(0);
  }
  await guest.emulateMedia({ reducedMotion: "no-preference" });
  const excusedDialog = guest.getByRole("dialog", { name: "Séance manquée excusée" });
  let excusedSirenRequests = 0;
  guest.on("request", (request) => {
    if (request.url().endsWith("/audios/sasa-alert.wav")) excusedSirenRequests += 1;
  });
  for (const [reason, message] of [
    ["lendemain_soiree", "Les lendemains c'est compliqué tqt on t'en veut pas"],
    ["deplacement", "On peut pas t'en vouloir si t'es pas chez toi"],
  ]) {
    await reasonSelect.selectOption(reason);
    await guest.getByRole("button", { name: "Mettre à jour" }).click();
    await expect(excusedDialog).toContainText(message);
    await expect(excusedDialog.getByRole("img")).toHaveCount(0);
    await expect(alert).toHaveCount(0);
    expect(
      await excusedDialog.evaluate(
        (element) => getComputedStyle(element, "::backdrop").animationName,
      ),
    ).toBe("none");
    await testInfo.attach(`modale excusée ${reason}`, {
      body: await guest.screenshot(),
      contentType: "image/png",
    });
    await excusedDialog.getByRole("button", { name: "Fermer" }).click();
    await expect(excusedDialog).toHaveCount(0);
  }
  expect(excusedSirenRequests).toBe(0);
  const excusedDay = guest.getByRole("button", {
    name: /Rayan.*Séance manquée excusée.*Déplacement/,
  });
  await expect(excusedDay).toHaveClass(/\bexcused\b/);
  await expect(guestSasa).toContainText("Aucun dodge ce mois-ci.");
  await excusedDay.click();
  await expect(guest.locator(".calendar-detail")).toContainText("Déplacement");
  await testInfo.attach("séance manquée excusée", {
    body: await guest.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  const restAudioRequests: string[] = [];
  guest.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/audios/"))
      restAudioRequests.push(request.url());
  });
  await guest.getByRole("radio", { name: "Oui, repos" }).check();
  await guest.getByRole("button", { name: "Mettre à jour" }).click();
  const restDialog = guest.getByRole("dialog", { name: "Repos bien mérité !" });
  await expect(restDialog).toContainText("Bien joué, le repos fait partie de l’entraînement.");
  await expect(restDialog.getByRole("img", { name: /Tié le boss/ })).toHaveJSProperty(
    "naturalWidth",
    640,
  );
  expect(restAudioRequests).toEqual([]);
  await testInfo.attach("repos bien mérité", {
    body: await guest.screenshot(),
    contentType: "image/png",
  });
  await guest.keyboard.press("Escape");
  await expect(restDialog).toHaveCount(0);
  await expect(guest.getByRole("button", { name: /Rayan.*Jour de repos/ })).toHaveCount(1);
  await expect(alert).toHaveCount(0);
  await expect(guest.getByRole("button", { name: /Rayan.*Séance manquée/ })).toHaveCount(0);
  await expect(
    guest
      .getByRole("list", { name: "Classement mensuel" })
      .getByRole("listitem")
      .filter({ hasText: "Rayan" })
      .locator(".ranking-counts"),
  ).toHaveText("0 dodge - 0 séance");

  await guest
    .locator(".calendar-members")
    .getByRole("link", { name: "Camille", exact: true })
    .click();
  await expect(guest.getByRole("heading", { name: "Camille" })).toBeVisible();
  const memberProfileUrl = guest.url();
  await expect(guest.getByRole("heading", { name: "Calendrier des séances" })).toBeVisible();
  await expect(
    guest.locator(".profile-totals > div").filter({ hasText: "Séances effectuées" }).locator("dd"),
  ).toHaveText("1");
  await expect(
    guest
      .locator(".profile-totals > div")
      .filter({ hasText: "Séances consécutives" })
      .locator("dd"),
  ).toContainText("1");
  await expect(
    guest.locator(".profile-totals > div").filter({ hasText: "Séances manquées" }).locator("dd"),
  ).toContainText("0 dodge");
  const muscleStats = guest.getByRole("list", { name: "Séances par muscle" });
  await expect(
    muscleStats
      .getByRole("listitem")
      .filter({ has: guest.getByText("Dos", { exact: true }) })
      .locator("strong"),
  ).toHaveText("1");
  await expect(
    muscleStats
      .getByRole("listitem")
      .filter({ has: guest.getByText("Pectoraux", { exact: true }) })
      .locator("strong"),
  ).toHaveText("0");
  await guest.getByRole("button", { name: /Camille.*Séance faite.*Dos, Biceps/ }).click();
  await expect(guest.locator(".calendar-detail")).toContainText("Dos, Biceps");
  await expect(guest.getByRole("button", { name: /Rayan.*Jour de repos/ })).toHaveCount(0);
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await testInfo.attach("profil mobile", {
    body: await guest.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await guest.getByRole("link", { name: "Retour au groupe" }).click();
  await expect(guest.getByRole("heading", { name: "Club du jeudi" })).toBeVisible();

  const outsider = await browser.newPage();
  await skipEditAnnouncement(outsider);
  await outsider.goto(inviteUrl);
  await signup(outsider, "Morgan", suffix);
  await expect(outsider.getByRole("button", { name: "Rejoindre le groupe" })).toBeVisible();
  await outsider.goto(clubUrl);
  await expect(outsider.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  await outsider.goto(memberProfileUrl);
  await expect(outsider.getByRole("heading", { name: "Page introuvable" })).toBeVisible();

  await guest.locator("summary").filter({ hasText: "Inviter" }).click();
  await guest.getByRole("button", { name: "Générer un lien" }).click();
  await expect(guest.getByLabel("Lien d’invitation")).toHaveValue(/\/invitation\//);
  await outsider.goto(inviteUrl);
  await outsider.getByRole("button", { name: "Rejoindre le groupe" }).click();
  await expect(outsider.getByText("3 membres")).toBeVisible();
  await expect(outsider.locator(".hero-art")).toHaveCSS("background-image", /arcade-press\.png/);

  await page.reload();
  await expect(page.getByRole("button", { name: /Rayan.*Jour de repos/ })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Rayan.*Jour de repos.*Arrivée dans le groupe/ })).toHaveCSS("outline-color", "rgb(255, 255, 255)");
  const places = chadList.getByRole("listitem");
  await expect(places).toContainText(["Camille", "Morgan", "Rayan"]);
  expect(await chadList.evaluate((list) => list.scrollHeight === list.clientHeight)).toBe(true);
  const streakPlaces = streaks.getByRole("listitem");
  await expect(streakPlaces).toContainText(["Camille", "Morgan", "Rayan"]);
  await expect(streakPlaces.first().locator(".ranking-counts")).toHaveText("1 séance");
  const [checkinBounds, rankingBounds, sasaBounds, streakBounds] = await Promise.all([
    page.locator("#declaration").boundingBox(),
    rankings.boundingBox(),
    sasa.boundingBox(),
    page.getByRole("region", { name: "Séances consécutives" }).boundingBox(),
  ]);
  expect(rankingBounds?.y).toBe(checkinBounds?.y);
  expect(rankingBounds!.x).toBeGreaterThan(checkinBounds!.x);
  expect(sasaBounds!.y).toBeGreaterThan(rankingBounds!.y);
  expect(streakBounds?.y).toBe(sasaBounds?.y);
  expect(streakBounds!.x).toBeGreaterThan(sasaBounds!.x);
  await expect(page.getByLabel("Année de l’activité")).toHaveValue(dayKey().slice(0, 4));
  await testInfo.attach("groupe bureau", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await places.getByRole("link", { name: "Camille", exact: true }).click();
  await expect(page).toHaveURL(memberProfileUrl);
  await expect(page.getByRole("heading", { name: "Statistiques" })).toBeVisible();
  await testInfo.attach("profil bureau", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  await accountMenu.click();
  await guest.getByRole("button", { name: "Déconnexion" }).click();
  await expect(guest.getByRole("button", { name: "Se connecter", exact: true })).toBeVisible();
  await guest.getByRole("button", { name: "Se connecter", exact: true }).click();
  await guest.getByLabel("Adresse e-mail").fill(`rayan-${suffix}@example.test`);
  await guest.getByLabel("Mot de passe").fill(password);
  await guest.getByRole("button", { name: "Me connecter" }).click();
  await expect(guest.getByRole("link", { name: "Club du jeudi" })).toBeVisible();
  await accountMenu.click();
  await guest.getByRole("link", { name: "Mon profil" }).click();
  await expect(guest.getByRole("heading", { name: "Mon profil", exact: true })).toBeVisible();
  const restDays = guest
    .locator(".profile-totals > div")
    .filter({ hasText: "Jours de repos" })
    .locator("dd");
  await expect(restDays).toHaveText("1");
  const externalPhoto = await guest.request.post(
    new URL("/api/auth/update-user", guest.url()).href,
    {
      headers: { origin: new URL(guest.url()).origin },
      data: { image: "https://example.test/portrait.jpg" },
    },
  );
  expect(externalPhoto.status()).toBe(400);

  await guest.getByLabel("Pseudo", { exact: true }).fill("Rayan XL");
  await guest
    .getByLabel("Photo de profil", { exact: true })
    .setInputFiles("public/arcade-press.png");
  const profilePortrait = guest.getByRole("img", { name: "Aperçu de la photo de profil" });
  const photo = profilePortrait.locator("img");
  await expect(photo).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  const memberPhoto = await photo.getAttribute("src");
  await guest.getByRole("button", { name: "Enregistrer le profil" }).click();
  await expect(guest.getByRole("status").filter({ hasText: "Profil mis à jour" })).toBeVisible();
  await guest.reload();
  await expect(guest.getByLabel("Pseudo", { exact: true })).toHaveValue("Rayan XL");
  await expect(photo).toHaveJSProperty("naturalWidth", 160);
  const profileCard = guest.getByRole("region", { name: "Mon profil", exact: true });
  await expect(profileCard.locator(".avatar")).toHaveCount(1);
  await guest.setViewportSize({ width: 320, height: 720 });
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const mobilePortrait = (await profilePortrait.boundingBox())!;
  const photoPicker = (await profileCard.getByText("Choisir une photo", { exact: true }).boundingBox())!;
  expect(mobilePortrait.x).toBeGreaterThan(photoPicker.x + photoPicker.width);
  await profileCard.screenshot({ path: testInfo.outputPath("mon-profil-mobile.png") });
  await guest.setViewportSize({ width: 1280, height: 720 });
  const desktopPortrait = (await profilePortrait.boundingBox())!;
  const nameInput = (await profileCard.getByLabel("Pseudo", { exact: true }).boundingBox())!;
  expect(desktopPortrait.x).toBeGreaterThan(nameInput.x + nameInput.width);
  await profileCard.screenshot({ path: testInfo.outputPath("mon-profil-bureau.png") });
  await guest.setViewportSize({ width: 390, height: 844 });

  await page.goto(clubUrl);
  const renamedMember = page
    .locator(".calendar-members")
    .getByRole("link", { name: "Rayan XL", exact: true });
  await expect(renamedMember.locator("img")).toHaveJSProperty("naturalWidth", 160);
  await page.getByRole("radio", { name: "Non", exact: true }).check();
  await page.getByRole("radio", { name: "Non, séance manquée" }).check();
  await page.getByLabel("Pourquoi la séance a-t-elle été manquée ?").selectOption("fatigue");
  await page.getByRole("button", { name: "Mettre à jour" }).click();
  const rankAlert = page.getByRole("alertdialog", { name: "TU ES UNE SASA" });
  await expect(rankAlert).toContainText("Ouin ouin petite sasa excuse bidon");
  await expect(rankAlert).toContainText(
    "Tu passes de la 1ʳᵉ à la 3ᵉ place du mois, derrière Rayan XL.",
  );
  await testInfo.attach("alerte de classement", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await rankAlert.getByRole("button", { name: "Fermer" }).click();
  await expect(ownerArt).toHaveCSS("background-image", /arcade-press\.png/);
  await expect(sasa.getByRole("link", { name: "Camille" })).toBeVisible();
  await expect(streakPlaces.filter({ hasText: "Camille" }).locator(".ranking-counts")).toHaveText(
    "0 séance",
  );
  await testInfo.attach("plus grosse Sasa", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  await guest.getByRole("button", { name: "Retirer la photo" }).click();
  await guest.getByRole("button", { name: "Enregistrer le profil" }).click();
  await expect(guest.getByRole("status").filter({ hasText: "Profil mis à jour" })).toBeVisible();
  await guest.reload();
  await expect(photo).toHaveCount(0);
  await expect(profilePortrait).toHaveText("RX");

  await guest.goto(new URL("/", guest.url()).href);
  await guest.getByLabel("Nom du groupe").fill("Autre groupe");
  await guest.getByRole("button", { name: "Créer le groupe" }).click();
  await expect(guest.getByRole("heading", { name: "Autre groupe", exact: true })).toBeVisible();
  const otherClubUrl = guest.url();
  await accountMenu.click();
  await guest.getByRole("link", { name: "Mon profil" }).click();
  await expect(restDays).toHaveText("1");
  await guest.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(guest.getByRole("heading", { name: "Autre groupe", exact: true })).toBeVisible();
  await accountMenu.click();
  await guest.getByRole("link", { name: "Mon profil" }).click();
  await expect(guest.getByRole("navigation", { name: "Groupe des statistiques" })).toHaveCount(0);
  await expect(restDays).toHaveText("1");
  await guest.getByRole("link", { name: "Ma séance du jour" }).click();
  await expect(guest.getByRole("heading", { name: "Ma séance" })).toBeVisible();
  await guest.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(guest).toHaveURL(/\/profil$/);
  await guest.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(guest.getByRole("heading", { name: "Autre groupe", exact: true })).toBeVisible();
  await guest.goto(clubUrl + "/gestion");
  await expect(guest.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  await page.getByRole("link", { name: "Gérer le groupe" }).click();
  await expect(page.getByRole("heading", { name: "Gérer le groupe" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("gestion-bureau.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: testInfo.outputPath("gestion-mobile.png"), fullPage: true });
  await inviteToggle.click();
  await expect(inviteMenu).toBeInViewport({ ratio: 1 });
  const toolbarBounds = (await page.locator(".group-toolbar").boundingBox())!;
  const menuBounds = (await inviteMenu.boundingBox())!;
  expect(menuBounds.y).toBeGreaterThan(toolbarBounds.y + toolbarBounds.height);
  expect(menuBounds.x + menuBounds.width).toBeCloseTo(toolbarBounds.x + toolbarBounds.width);
  await inviteToggle.click();
  await page.setViewportSize({ width: 1280, height: 720 });
  if (process.env.VAPID_PUBLIC_KEY) {
    await page.getByLabel("Message", { exact: true }).fill("Point sur le groupe");
    await page.getByRole("button", { name: "Envoyer au groupe" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Aucun appareil joignable" })).toBeVisible();
  }
  await page.getByLabel("Nouveau nom du groupe").fill("Club renommé");
  await page.getByRole("button", { name: "Renommer le groupe" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Groupe renommé." })).toBeVisible();
  await page.getByLabel("Membre à exclure").selectOption({ label: "Morgan" });
  await page.getByRole("button", { name: "Exclure du groupe" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Membre exclu." })).toBeVisible();
  await page.getByRole("link", { name: "Retour au groupe" }).click();
  await expect(page.getByText("2 membres")).toBeVisible();
  await outsider.goto(clubUrl);
  await expect(outsider.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  await outsider.goto(memberProfileUrl);
  await expect(outsider.getByRole("heading", { name: "Page introuvable" })).toBeVisible();

  const today = dayKey();
  await outsider.goto(inviteUrl);
  await outsider.getByRole("button", { name: "Rejoindre le groupe" }).click();
  await expect(outsider.getByRole("alert").filter({ hasText: "Cette invitation a expiré ou est invalide." })).toBeVisible();
  const database = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const preJoinDodge = offsetDay(today, -2);
  const preSignupWorkout = offsetDay(today, -9);
  try {
    const changed = await database.query('UPDATE "user" SET "createdAt" = $1::date WHERE email = $2',
      [offsetDay(today, -8), `rayan-${suffix}@example.test`]);
    expect(changed.rowCount).toBe(1);
    await database.query(
      `INSERT INTO user_checkins (user_id, day, status, muscles, reason, points)
       SELECT id, day, status, muscles, reason, points FROM "user"
       CROSS JOIN (VALUES ($1::date, 'missed', ARRAY[]::text[], 'Fatigue', -1),
                          ($2::date, 'done', ARRAY['pectoraux'], NULL, 0)) AS seed(day, status, muscles, reason, points)
       WHERE email = $3`, [preJoinDodge, preSignupWorkout, `rayan-${suffix}@example.test`],
    );
  } finally {
    await database.end();
  }
  await guest.goto("/profil");
  const profileCalendar = guest.locator(".activity");
  const missed = guest.locator(".profile-totals > div").filter({ hasText: "Séances manquées" }).locator("dd");
  await expect(missed).toContainText("8 dodges");
  await expect(profileCalendar.getByRole("button", { name: /Modifier la journée/ })).toHaveCount(7);
  await profileCalendar.getByRole("button", { name: /Journée non déclarée.*Modifier la journée/ }).first().click();
  const editor = guest.getByRole("dialog", { name: /Modifier le/ });
  await editor.getByRole("radio", { name: "Oui", exact: true }).check();
  await editor.getByRole("checkbox", { name: "Dos", exact: true }).check();
  await editor.getByLabel("Commentaire (facultatif)").fill("Séance ajoutée après coup");
  await testInfo.attach("correction rétroactive mobile", { body: await guest.screenshot(), contentType: "image/png" });
  await editor.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await guest.getByRole("dialog", { name: "Séance terminée !" }).getByRole("button", { name: "Fermer" }).click();
  await expect(editor).toHaveCount(0);
  await expect(missed).toContainText("7 dodges");
  const rankingCounts = guest.getByRole("list", { name: "Classement mensuel" }).getByRole("listitem")
    .filter({ hasText: "Rayan XL" }).locator(".ranking-counts");
  await guest.goto(clubUrl);
  const monthlyCounts = await rankingCounts.innerText();
  for (const groupUrl of [clubUrl, otherClubUrl]) {
    await guest.goto(groupUrl);
    await expect(rankingCounts).toHaveText(monthlyCounts, { useInnerText: true });
    await expect(guest.getByRole("button", { name: /Rayan XL.*Séance faite.*Dos.*Séance ajoutée après coup/ })).toHaveCount(1);
    await expect(guest.getByRole("button", { name: /Rayan XL.*Séance manquée.*Fatigue/ })).toHaveCount(1);
    await expect(guest.getByRole("button", { name: /Rayan XL.*Journée non déclarée/ })).toHaveCount(6);
    await expect(guest.getByRole("button", { name: /Rayan XL.*Séance faite.*Pectoraux/ })).toHaveCount(0);
    await guest.locator(".calendar-members").getByRole("link", { name: "Rayan XL", exact: true }).click();
    await expect(missed).toContainText("7 dodges");
    await expect(guest.getByRole("navigation", { name: "Groupe des statistiques" })).toHaveCount(0);
    await expect(guest.locator(".profile-totals > div").filter({ hasText: "Séances effectuées" }).locator("dd")).toHaveText("1");
  }

  const layoutDatabase = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await layoutDatabase.query(
      `WITH members AS (
        INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
        SELECT $1 || n, 'Membre ' || n, $1 || n || '@example.test', false, now(), now()
        FROM generate_series(1, 10) AS n RETURNING id
      )
      INSERT INTO club_members (club_id, user_id) SELECT $2, id FROM members`,
      [suffix, new URL(clubUrl).pathname.split("/").at(-1)],
    );
    await layoutDatabase.query('UPDATE "user" SET image = $1 WHERE email IN ($2, $3)',
      [memberPhoto, `camille-${suffix}@example.test`, `rayan-${suffix}@example.test`]);
  } finally {
    await layoutDatabase.end();
  }
  await page.goto(clubUrl);
  const sasaPhoto = sasa.locator(".avatar img");
  await expect(sasaPhoto).toHaveJSProperty("naturalWidth", 160);
  const desktopPhoto = await sasaPhoto.boundingBox();
  for (const list of [chadList, streaks]) {
    await expect(list.getByRole("listitem")).toHaveCount(12);
    expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await list.press("End");
    await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  }
  await page.screenshot({ path: testInfo.outputPath("classements-bureau.png"), fullPage: true });
  await page.setViewportSize({ width: 320, height: 720 });
  const mobilePhoto = await sasaPhoto.boundingBox();
  expect(mobilePhoto!.width).toBeLessThan(desktopPhoto!.width);
  await page.screenshot({ path: testInfo.outputPath("classements-mobile.png"), fullPage: true });

  await page.getByRole("button", { name: "Agrandir le calendrier" }).click();
  const crowdedCalendar = page.getByRole("dialog", { name: "Activité du groupe" });
  const crowdedGrid = crowdedCalendar.locator(".calendar");
  const crowdedLegend = crowdedCalendar.getByRole("list", { name: "Légende" });
  const legendPosition = await crowdedLegend.boundingBox();
  const rows = crowdedGrid.locator(".member-row");
  await expect(rows).toHaveCount(12);
  await rows.last().scrollIntoViewIfNeeded();
  await expect.poll(() => crowdedGrid.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(rows.last()).toBeInViewport({ ratio: 0.9 });
  await expect(crowdedLegend).toBeInViewport({ ratio: 1 });
  expect(await crowdedLegend.boundingBox()).toEqual(legendPosition);
  await page.screenshot({ path: testInfo.outputPath("calendrier-plein-ecran-defile.png") });
  await crowdedCalendar.getByRole("button", { name: "Fermer" }).click();

  const previousDay = offsetDay(today, -1);
  await guest.goto(`/seance?jour=${previousDay}`);
  const catalog = guest.locator(".workout-catalog");
  await expect(guest.getByRole("status").filter({ hasText: "713 exercices" })).toBeVisible();
  await expect(catalog.getByRole("article")).toHaveCount(24);
  const singleDrawing = catalog.locator("article:has(.workout-drawings img:only-child)").first();
  const twoDrawings = catalog.locator("article:has(.workout-drawings img:nth-child(2))").first();
  for (const selector of ["", ".workout-drawings"]) {
    const single = await (selector ? singleDrawing.locator(selector) : singleDrawing).boundingBox();
    const double = await (selector ? twoDrawings.locator(selector) : twoDrawings).boundingBox();
    expect(single?.width).toBe(double?.width);
    expect(single?.height).toBe(double?.height);
  }
  await guest.getByRole("button", { name: "Afficher plus d’exercices" }).click();
  await expect(catalog.getByRole("article")).toHaveCount(48);
  await guest.getByRole("combobox", { name: "Matériel", exact: true }).selectOption("bench");
  await guest.getByLabel("Rechercher un exercice").fill("developpe couche");
  const bench = catalog.getByRole("article").filter({ has: guest.getByRole("button", { name: "Ajouter Développé couché", exact: true }) });
  const drawing = bench.getByRole("img", { name: "Position de départ" });
  await expect(drawing).toHaveAttribute("src", "/dessins-repdb/bench-press-start.webp");
  await bench.scrollIntoViewIfNeeded();
  await expect(drawing).toHaveJSProperty("naturalWidth", 512);
  await guest.screenshot({ path: testInfo.outputPath("catalogue-exercices-mobile.png"), fullPage: true });
  const benchFavorite = bench.getByRole("button", { name: "Développé couché dans les favoris", exact: true });
  await benchFavorite.click();
  await expect(benchFavorite).toHaveAttribute("aria-pressed", "true");
  await guest.reload();
  const favoritesFilter = guest.getByRole("button", { name: "Favoris uniquement" });
  await favoritesFilter.click();
  await expect(catalog.getByRole("article")).toHaveCount(1);
  await expect(benchFavorite).toHaveAttribute("aria-pressed", "true");
  await benchFavorite.click();
  await expect(guest.getByText("Aucun favori à afficher.")).toBeVisible();
  await favoritesFilter.click();
  await guest.getByRole("checkbox", { name: "Cardio", exact: true }).check();
  await guest.getByRole("button", { name: "Ajouter Course sur tapis" }).click();
  const treadmill = guest.locator("#exercise-Running_Treadmill");
  await expect(treadmill.getByRole("img", { name: "Position", exact: true }))
    .toHaveJSProperty("naturalWidth", 512);
  await guest.getByRole("button", { name: "Lancer le chrono" }).click();
  await guest.getByLabel("Repos par défaut (s)").fill("45");
  const treadmillToggle = treadmill.locator("summary");
  const treadmillContent = treadmill.locator(".disclosure-content");
  for (const open of [false, true]) {
    const animating = await treadmillToggle.evaluate((summary: HTMLElement) => {
      summary.click();
      return summary.parentElement!.querySelector(".disclosure-content")!.getAnimations().length;
    });
    expect(animating).toBe(1);
    await expect.poll(() => treadmillContent.evaluate((content) => content.getAnimations().length)).toBe(0);
    await expect(treadmill).toHaveJSProperty("open", open);
  }
  await treadmillToggle.evaluate((summary: HTMLElement) => {
    summary.click();
    summary.click();
  });
  await expect.poll(() => treadmillContent.evaluate((content) => content.getAnimations().length)).toBe(0);
  await expect(treadmill).toHaveJSProperty("open", true);
  await expect(treadmill.getByLabel("Repos par défaut (s)")).toHaveValue("45");
  await guest.getByLabel("Durée (min)").fill("7.5");
  await guest.getByLabel("Distance (km)").fill("1.1");
  await guest.getByRole("button", { name: "Ajouter un intervalle" }).click();
  const editSet = guest.getByRole("button", { name: "Modifier la série 1" });
  await expect(editSet).toHaveText("");
  await expect(editSet.locator("svg")).toBeVisible();
  await editSet.click();
  await expect(guest.getByLabel("Durée (min)")).toHaveValue("7.5");
  await expect(guest.getByLabel("Distance (km)")).toHaveValue("1.1");
  await expect(guest.getByLabel("Repos de cette série (s)")).toHaveValue("45");
  await guest.getByLabel("Durée (min)").fill("8");
  await guest.getByLabel("Distance (km)").fill("1.2");
  await guest.getByLabel("Repos de cette série (s)").fill("30");
  await guest.screenshot({ path: testInfo.outputPath("modifier-serie-mobile.png"), fullPage: true });
  await guest.getByRole("button", { name: "Enregistrer la modification" }).click();
  await guest.getByRole("button", { name: "Modifier la série 1" }).click();
  await guest.getByLabel("Distance (km)").fill("9");
  await guest.getByRole("button", { name: "Annuler", exact: true }).click();
  await guest.reload();
  await expect(guest.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await expect(guest.getByText("8:00 · 1,2 km - 30s", { exact: true })).toBeVisible();
  const startRest = guest.getByRole("button", { name: "Lancer le repos" });
  await expect(startRest).toHaveText("");
  await expect(startRest.locator("svg")).toBeVisible();
  const setRow = guest.locator(".workout-set-row");
  const setActions = setRow.locator(".workout-set-actions");
  const actionButtons = setActions.getByRole("button");
  await expect(actionButtons).toHaveCount(3);
  for (const button of await actionButtons.all()) await expect(button).toHaveCSS("border-width", "0px");
  const rowBounds = (await setRow.boundingBox())!;
  const actionBounds = (await setActions.boundingBox())!;
  expect(actionBounds.x + actionBounds.width).toBeCloseTo(rowBounds.x + rowBounds.width);
  await setRow.screenshot({ path: testInfo.outputPath("actions-serie-mobile.png") });
  await startRest.click();
  await guest.getByRole("button", { name: "Arrêter", exact: true }).click();
  await guest.getByRole("button", { name: "Valider la séance" }).click();
  await guest.getByRole("dialog", { name: "Séance terminée !" }).getByRole("button", { name: "Fermer" }).click();
  await expect(guest.getByRole("heading", { name: "Séance de Rayan XL" })).toBeVisible();
  const publishedTreadmill = guest.locator("details").filter({ has: guest.locator("summary").getByText("Course sur tapis", { exact: true }) });
  await publishedTreadmill.locator("summary").press("Enter");
  await expect(publishedTreadmill).toHaveJSProperty("open", false);
  await publishedTreadmill.locator("summary").press("Enter");
  await expect(publishedTreadmill.getByText("8:00 · 1,2 km - 30s", { exact: true })).toBeVisible();
  const previousWorkout = guest.url();

  const directWorkout = await browser.newPage({ storageState: await guest.context().storageState() });
  await directWorkout.goto(previousWorkout);
  const editWorkout = directWorkout.getByRole("link", { name: "Modifier le détail" });
  await editWorkout.click();
  await directWorkout.getByRole("link", { name: "Retour à la séance" }).click();
  await expect(directWorkout).toHaveURL(previousWorkout);
  await editWorkout.click();
  await directWorkout.getByRole("button", { name: "Valider la séance" }).click();
  await directWorkout.getByRole("dialog", { name: "Séance terminée !" }).getByRole("button", { name: "Fermer" }).click();
  await expect(directWorkout).toHaveURL(previousWorkout);
  const directBack = directWorkout.getByRole("button", { name: "Retour", exact: true });
  await directBack.click();
  await expect(directWorkout).toHaveURL(/\/profil$/);
  await directBack.click();
  await expect(directWorkout).toHaveURL(/\/g\/[a-f0-9-]+$/);
  await directWorkout.close();

  await guest.goto(`/seance?jour=${today}`);
  await guest.getByRole("checkbox", { name: "Cardio", exact: true }).check();
  await guest.getByRole("checkbox", { name: "Abdos", exact: true }).check();
  await expect(guest.getByRole("button", { name: "Reprendre une séance similaire" })).toHaveCount(0);
  await guest.getByRole("checkbox", { name: "Abdos", exact: true }).uncheck();
  await guest.getByRole("button", { name: "Reprendre une séance similaire" }).click();
  await expect(guest.getByLabel("Repos par défaut (s)")).toHaveValue("45");
  await expect(guest.getByLabel("Durée (min)")).toHaveValue("");
  await expect(guest.getByText(/Dernière fois.*8:00/)).toBeVisible();
  await guest.getByLabel("Durée (min)").fill("8");
  await guest.getByLabel("Distance (km)").fill("1.5");
  await guest.getByRole("button", { name: "Ajouter un intervalle" }).click();
  const personalName = "Vélo privé de Rayan";
  await guest.getByText("Choisir les exercices", { exact: true }).click();
  await guest.getByLabel("Rechercher un exercice").fill(personalName);
  await guest.getByRole("button", { name: "Créer mon exercice" }).click();
  await guest.getByRole("combobox", { name: "Matériel de ton exercice" }).selectOption("machine");
  await guest.getByRole("button", { name: "Enregistrer dans mon catalogue" }).click();
  const addPersonal = guest.getByRole("button", { name: `Ajouter ${personalName}`, exact: true });
  await expect(addPersonal).toBeVisible();
  await guest.reload();
  await guest.getByText("Choisir les exercices", { exact: true }).click();
  await guest.getByLabel("Rechercher un exercice").fill(personalName);
  await addPersonal.click();
  await expect(guest.getByRole("heading", { name: personalName })).toBeVisible();
  const workoutList = guest.locator(".workout-exercise-list");
  const firstGrip = workoutList.getByRole("button", { name: "Déplacer Course sur tapis" });
  const secondGrip = workoutList.getByRole("button", { name: `Déplacer ${personalName}` });
  const firstTitle = (await workoutList.locator("summary").first().boundingBox())!;
  expect(firstTitle.x + firstTitle.width).toBeLessThan((await firstGrip.boundingBox())!.x);
  for (const summary of await workoutList.locator("summary").all()) await summary.press("Enter");
  await expect(workoutList.locator("details[open]")).toHaveCount(0);
  await workoutList.scrollIntoViewIfNeeded();
  const first = (await firstGrip.boundingBox())!;
  const second = (await secondGrip.boundingBox())!;
  await guest.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await guest.mouse.down();
  await guest.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 12 });
  await expect(workoutList.locator("[data-dragging=false]")).not.toHaveCSS("transform", "none");
  await guest.mouse.up();
  await expect(workoutList.getByRole("heading")).toHaveText([personalName, "Course sur tapis"]);
  await guest.reload();
  await expect(workoutList.getByRole("heading")).toHaveText([personalName, "Course sur tapis"]);
  await firstGrip.press("ArrowUp");
  await expect(workoutList.getByRole("heading")).toHaveText(["Course sur tapis", personalName]);
  await expect(guest.getByRole("button", { name: "Créer mon exercice" })).toHaveCount(0);
  await expect.poll(() => catalog.evaluate((element) => element.closest(".disclosure-content")!.getAnimations().length)).toBe(0);
  await guest.screenshot({ path: testInfo.outputPath("seance-detaillee-mobile.png"), fullPage: true });
  await guest.getByRole("button", { name: "Valider la séance" }).click();
  await guest.getByRole("dialog", { name: "Séance terminée !" }).getByRole("button", { name: "Fermer" }).click();
  await expect(guest.getByText(/Écart.*\+0,3 km/)).toBeVisible();
  await expect(guest.getByRole("heading", { name: personalName })).toBeVisible();
  const currentWorkout = guest.url();
  const chestDay = offsetDay(today, -30);

  const comparisonDatabase = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const updated = await comparisonDatabase.query(
      `UPDATE user_checkins SET workout = jsonb_set(workout, '{exercises}',
        jsonb_build_array($1::jsonb) || (workout->'exercises') || jsonb_build_array($2::jsonb))
       WHERE user_id = (SELECT id FROM "user" WHERE email = $3) AND day = $4`,
      [
        JSON.stringify({ id: "Rowing_Stationary", rest: 0, sets: [{ seconds: 300, km: 0.4 }] }),
        JSON.stringify({ id: "Bicycling_Stationary", rest: 0, sets: [{ seconds: 600, km: 2 }] }),
        `rayan-${suffix}@example.test`, previousDay,
      ],
    );
    expect(updated.rowCount).toBe(1);
    const chestWorkout = await comparisonDatabase.query(
      `INSERT INTO user_checkins (user_id, day, status, muscles, points, workout)
       SELECT id, $3::date, 'done', ARRAY['pectoraux'], 0, $1::jsonb FROM "user" WHERE email = $2`,
      [JSON.stringify({
        muscles: ["pectoraux"],
        exercises: [{ id: "Barbell_Bench_Press_-_Medium_Grip", rest: 90, sets: [{ reps: 8, kg: 40 }] }],
      }), `camille-${suffix}@example.test`, chestDay],
    );
    expect(chestWorkout.rowCount).toBe(1);
  } finally {
    await comparisonDatabase.end();
  }

  await guest.getByRole("link", { name: "Comparer la séance" }).click();
  const prior = new URL(previousWorkout).pathname.split("/").slice(-2).join("/");
  await guest.getByLabel("Comparer avec").selectOption(prior);
  await guest.getByRole("button", { name: "Comparer", exact: true }).click();
  const comparisons = guest.locator("details").filter({ has: guest.getByRole("heading", { name: /^Exercice \d+$/ }) });
  await expect(comparisons.getByRole("heading", { level: 2 })).toHaveText(["Exercice 1", "Exercice 2", "Exercice 3"]);
  const firstPair = comparisons.nth(0);
  const secondPair = comparisons.nth(1);
  await expect(firstPair.getByRole("heading", { level: 3 })).toHaveText(["Course sur tapis", "Rameur"]);
  await expect(secondPair.getByRole("heading", { level: 3 })).toHaveText([personalName, "Course sur tapis"]);
  await expect(firstPair.getByRole("article").nth(0)).toContainText("8:00 · 1,5 km - 45s");
  await expect(secondPair.getByRole("article").nth(1)).toContainText("8:00 · 1,2 km - 30s");
  await expect(comparisons.nth(2).getByRole("article").nth(0)).toContainText("Exercice absent");
  await expect(comparisons.nth(2).getByRole("heading", { name: "Vélo d’intérieur" })).toBeVisible();
  await guest.setViewportSize({ width: 320, height: 720 });
  await firstPair.scrollIntoViewIfNeeded();
  const [leftCard, rightCard] = await firstPair.getByRole("article").all();
  await expect(leftCard.getByRole("img").first()).toHaveJSProperty("naturalWidth", 512);
  await expect.poll(() => rightCard.getByRole("img").first().evaluate((picture: HTMLImageElement) => picture.naturalWidth)).toBeGreaterThan(0);
  const leftBounds = (await leftCard.boundingBox())!;
  const rightBounds = (await rightCard.boundingBox())!;
  expect(leftBounds.y).toBe(rightBounds.y);
  expect(leftBounds.x + leftBounds.width).toBeLessThan(rightBounds.x);
  const leftPicture = (await leftCard.locator(".workout-drawings").boundingBox())!;
  const rightPicture = (await rightCard.locator(".workout-drawings").boundingBox())!;
  expect(leftPicture.y).toBe(rightPicture.y);
  for (const card of [leftCard, rightCard]) {
    await expect(card).toHaveCSS("border-width", "0px");
    await expect(card.locator(".workout-sets")).toHaveCSS("list-style-type", "none");
  }
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await guest.screenshot({ path: testInfo.outputPath("comparaison-seances-mobile.png"), fullPage: true });

  const comparisonDate = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });
  await guest.getByLabel("Comparer avec").selectOption({ label: `Camille · ${comparisonDate.format(new Date(chestDay))} · Pectoraux` }, { timeout: 5000 });
  await guest.getByRole("button", { name: "Comparer", exact: true }).click();
  await expect(firstPair.getByRole("heading", { level: 3 })).toHaveText(["Course sur tapis", "Développé couché"]);
  await expect(firstPair.getByRole("article").nth(1)).toContainText("8x40 kg - 1min30s");

  await page.goto(clubUrl);
  const workoutDayLabel = comparisonDate.format(new Date(today));
  const detailedDay = page.getByRole("button", { name: `Rayan XL · ${workoutDayLabel} · Séance faite · Cardio · Séance détaillée` });
  await expect(detailedDay.locator("svg")).toBeVisible();
  await detailedDay.scrollIntoViewIfNeeded();
  await detailedDay.screenshot({ path: testInfo.outputPath("case-seance-detaillee.png") });
  await detailedDay.click();
  await page.getByRole("link", { name: "Voir la séance détaillée" }).click();
  await expect(page).toHaveURL(currentWorkout);
  await expect(page.getByRole("heading", { name: "Séance de Rayan XL" })).toBeVisible();
  await expect(page.getByText(personalName)).toHaveCount(0);
  await page.getByRole("link", { name: "Comparer la séance" }).click();
  await page.getByLabel("Comparer avec").selectOption(prior);
  await page.getByRole("button", { name: "Comparer", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Exercice 3" })).toBeVisible();
  await expect(page.getByText(personalName)).toHaveCount(0);
  await page.getByRole("link", { name: "Retour à la séance" }).click();
  await expect(page).toHaveURL(currentWorkout);
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(page).toHaveURL(clubUrl);
  await page.goto("/seance");
  await page.getByLabel("Rechercher un exercice").fill(personalName);
  await expect(page.getByText("Aucun exercice correspondant.")).toBeVisible();
  await outsider.goto(currentWorkout);
  await expect(outsider.getByRole("heading", { name: "Page introuvable" })).toBeVisible();

  await test.step("editing muscles in the daily form preserves compatible workout details", async () => {
    await verifyWorkoutEdit(guest, clubUrl, today, `rayan-${suffix}@example.test`);
  });
  await guest.close();
  await outsider.close();
});

async function verifyWorkoutEdit(page: Page, clubUrl: string, day: string, email: string) {
  const strength = { id: "Barbell_Bench_Press_-_Medium_Grip", rest: 90, sets: [{ reps: 8, kg: 40 }] };
  const database = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const updated = await database.query<{ user_id: string }>(
      `UPDATE user_checkins SET muscles = ARRAY['cardio', 'pectoraux'],
         workout = workout || jsonb_build_object('muscles', ARRAY['cardio', 'pectoraux'], 'duration', 1800,
           'exercises', (workout->'exercises') || jsonb_build_array($1::jsonb))
       WHERE user_id = (SELECT id FROM "user" WHERE email = $2) AND day = $3
       RETURNING user_id`,
      [strength, email, day],
    );
    expect(updated.rowCount).toBe(1);

    await page.goto(clubUrl);
    await expect(page.getByRole("link", { name: "Modifier ma séance détaillée" })).toBeVisible();
    await page.getByRole("checkbox", { name: "Cardio", exact: true }).uncheck();
    await page.getByRole("button", { name: "Mettre à jour", exact: true }).click();
    await page.getByRole("dialog", { name: "Séance terminée !" }).getByRole("button", { name: "Fermer" }).click();

    const { rows } = await database.query(
      "SELECT workout FROM user_checkins WHERE user_id = $1 AND day = $2", [updated.rows[0].user_id, day],
    );
    expect(rows[0].workout).toEqual({ muscles: ["pectoraux"], duration: 1800, exercises: [strength] });
    await page.getByRole("button", { name: /Rayan XL.*Pectoraux.*Séance détaillée/ }).click();
    await page.getByRole("link", { name: "Voir la séance détaillée" }).click();
    await expect(page.getByRole("heading", { name: "Développé couché", exact: true })).toBeVisible();
    await expect(page.getByText("8x40 kg - 1min30s")).toBeVisible();
  } finally {
    await database.end();
  }
}

test("the public signup form confirms and reveals passwords on mobile", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("complementary", { name: "Cookies" }).getByRole("button", { name: "Compris" }).click();
  await expect(page).toHaveTitle("Sasaoupa");
  await expect(page.getByRole("link", { name: "Sasaoupa", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Qui est la plus grosse Sasa ?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole("heading", { name: "Classement" })).toHaveCount(0);
  await page.getByRole("link", { name: "Rejoindre le club" }).click();
  await expect(page).toHaveURL(/#compte$/);
  const passwordInput = page.getByLabel("Mot de passe", { exact: true });
  await passwordInput.pressSequentially("1234567");
  expect(await passwordInput.evaluate((input: HTMLInputElement) => input.validity.tooShort)).toBe(
    true,
  );
  await expect(page.getByRole("button", { name: "Créer mon compte" })).toBeVisible();
  const confirmation = page.getByLabel("Confirmer le mot de passe");
  await expect(passwordInput).toHaveAttribute("type", "password");
  await expect(confirmation).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Afficher le mot de passe", exact: true }).click();
  await expect(passwordInput).toHaveAttribute("type", "text");
  await expect(confirmation).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Masquer le mot de passe", exact: true }).click();
  await expect(passwordInput).toHaveAttribute("type", "password");
  await page.getByLabel("Prénom ou pseudo").fill("Lou");
  await page.getByLabel("Adresse e-mail").fill(`lou-${randomUUID()}@example.test`);
  await passwordInput.fill(password);
  await confirmation.fill("AutreMdp123");
  await page.getByRole("button", { name: "Afficher la confirmation du mot de passe" }).click();
  await expect(confirmation).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Masquer la confirmation du mot de passe" }).click();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Les mots de passe ne correspondent pas." }),
  ).toBeVisible();
  await expect(confirmation).toHaveAttribute("type", "password");
  const origin = new URL(page.url()).origin;
  for (const passwordConfirmation of [undefined, "AutreMdp123"]) {
    const response = await page.request.post("/api/auth/sign-up/email", {
      headers: { origin },
      data: { email: `direct-${randomUUID()}@example.test`, name: "Lou", password, passwordConfirmation },
    });
    expect(response.status()).toBe(400);
    expect(await response.json()).toMatchObject({ message: "Les mots de passe ne correspondent pas." });
  }
  await testInfo.attach("accueil mobile", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
});

test("Google starts an OAuth flow from invitations and existing profiles", async ({ page }) => {
  test.skip(!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET, "Google OAuth credentials are not configured.");
  await skipEditAnnouncement(page);
  const invitation = `/invitation/${randomUUID().replaceAll("-", "")}`;
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ body: "Google OAuth" }));
  await page.goto(invitation);
  await page.getByRole("complementary", { name: "Cookies" }).getByRole("button", { name: "Compris" }).click();
  await page.getByRole("button", { name: "Continuer avec Google" }).click();
  await page.waitForURL("https://accounts.google.com/**");
  const authorize = new URL(page.url());
  expect(authorize.searchParams.get("redirect_uri")).toBe(`${process.env.BETTER_AUTH_URL}/api/auth/callback/google`);
  expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");
  const callback = new URL(authorize.searchParams.get("redirect_uri")!);
  callback.searchParams.set("state", authorize.searchParams.get("state")!);
  callback.searchParams.set("error", "access_denied");
  await page.goto(callback.href);
  expect(new URL(page.url()).pathname).toBe(invitation);
  await expect(page.getByRole("alert").filter({ hasText: "Connexion Google interrompue." })).toBeVisible();

  await page.goto("/");
  await page.getByLabel("Prénom ou pseudo").fill("Lou");
  await page.getByLabel("Adresse e-mail").fill(`lou-${randomUUID()}@example.test`);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByLabel("Confirmer le mot de passe").fill(password);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("heading", { name: "Mes groupes" })).toBeVisible();
  await page.goto("/profil");
  const linkRequest = page.waitForResponse((response) => response.url().endsWith("/api/auth/link-social"));
  await page.getByRole("button", { name: "Associer mon compte Google" }).click();
  expect((await linkRequest).ok()).toBe(true);
  await page.waitForURL("https://accounts.google.com/**");
});

test("the cookie banner fits on mobile and remembers dismissal", async ({ page }, testInfo) => {
  await page.goto("/");
  const banner = page.getByRole("complementary", { name: "Cookies" });
  await expect(banner).toContainText("Sasaoupa utilise des cookies pour te garder connecté.");
  await expect(banner.locator("img")).toHaveJSProperty("naturalWidth", 192);
  await page.screenshot({ path: testInfo.outputPath("cookies-desktop.png") });

  await page.setViewportSize({ width: 320, height: 720 });
  await expect(banner).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("cookies-mobile.png") });
  await banner.getByRole("button", { name: "Compris" }).click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("sasaoupa:cookie-notice"))).toBe("seen");
  await page.reload();
  await expect(banner).toBeHidden();
});

test("the app exposes its PWA manifest and starts a service worker", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("link[rel=manifest]")).toHaveAttribute("href", "/manifest.webmanifest");
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  await expect.poll(() => page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistration())?.active?.scriptURL,
  )).toMatch(/\/sw\.js$/);
  expect((await page.request.post("/api/cron/reminders")).status()).toBe(401);
});

test("the edit announcement only opens for signed-in users during the 48-hour window", async ({ page }, testInfo) => {
  const suffix = randomUUID();
  await page.setExtraHTTPHeaders({ "X-Forwarded-For": "192.0.2.10" });
  const announcement = page.getByRole("dialog", { name: "Modifie tes entrées" });
  const cookies = page.getByRole("complementary", { name: "Cookies" });
  const signedInHome = page.getByRole("heading", { name: "Mes groupes" });
  await page.clock.setFixedTime(new Date("2026-12-10T15:07:00+01:00"));
  await page.goto("/");
  await expect(cookies.getByRole("button", { name: "Compris" })).toBeVisible();
  await expect(page.locator(".release-dialog")).toHaveCount(0);

  await signup(page, "Alex", suffix);
  await expect(announcement).toContainText("7 jours précédents");
  const close = announcement.getByRole("button", { name: "Fermer" });
  await expect(close.locator("svg")).toBeVisible();
  await expect(close).toHaveText("");
  const desktopDialog = (await announcement.boundingBox())!;
  const desktopClose = (await close.boundingBox())!;
  expect(desktopClose.x + desktopClose.width).toBeCloseTo(desktopDialog.x + desktopDialog.width - 10);
  expect(desktopClose.y).toBeCloseTo(desktopDialog.y + 11);
  await page.screenshot({ path: testInfo.outputPath("announcement-desktop.png") });
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(announcement).toBeInViewport({ ratio: 1 });
  const mobileDialog = (await announcement.boundingBox())!;
  const mobileClose = (await close.boundingBox())!;
  expect(mobileClose.x + mobileClose.width).toBeCloseTo(mobileDialog.x + mobileDialog.width - 10);
  expect(mobileClose.y).toBeCloseTo(mobileDialog.y + 11);
  expect((await announcement.getByRole("heading").boundingBox())!.y).toBeGreaterThan(mobileClose.y + mobileClose.height);
  await page.screenshot({ path: testInfo.outputPath("announcement-mobile.png") });
  await close.click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), editAnnouncementKey)).toBe("seen");
  await page.reload();
  await expect(signedInHome).toBeVisible();
  await expect(announcement).toBeHidden();

  await page.evaluate((key) => localStorage.removeItem(key), editAnnouncementKey);
  await page.clock.setFixedTime(new Date("2026-12-10T15:06:59+01:00"));
  await page.reload();
  await expect(signedInHome).toBeVisible();
  await expect(announcement).toBeHidden();

  await page.clock.setFixedTime(new Date("2026-12-12T15:06:59+01:00"));
  await page.reload();
  await expect(announcement).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), editAnnouncementKey)).toBe("seen");

  await page.evaluate((key) => localStorage.removeItem(key), editAnnouncementKey);
  await page.clock.setFixedTime(new Date("2026-12-12T15:07:00+01:00"));
  await page.reload();
  await expect(signedInHome).toBeVisible();
  await expect(announcement).toBeHidden();

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Déconnexion" }).click();
  const signIn = page.getByRole("button", { name: "Se connecter", exact: true });
  await expect(signIn).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-10T15:07:00+01:00"));
  await signIn.click();
  await page.getByLabel("Adresse e-mail").fill(`alex-${suffix}@example.test`);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Me connecter", exact: true }).click();
  await expect(announcement).toBeVisible();
});
