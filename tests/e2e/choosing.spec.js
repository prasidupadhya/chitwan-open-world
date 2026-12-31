// The menus with a live picture: looking costs nothing, only the button takes, and closing puts everything back.
/* global room */
import { expect } from "@playwright/test";
import { test } from "./support/game.js";

test("Looking at clothes and cars, and taking one", async ({ game: { page, ok } }) => {
  await page.evaluate(() => {
    UIX.instant = 1;
    window.room = async (kind) => {
      const q = G.places.list.find((l) => l.k === kind);
      await tp(q.x, q.z);
      G.places.enter(kind, q);
      sim(0.1);
      return G.places.room;
    };
  });
  const rows = page.locator("#gcars button");

  // clothes: seen on yourself, not paid
  await page.evaluate(async () => {
    G.p.money = 5000;
    G.places.shop(await room("clothes"));
  });
  const worn = () => page.evaluate(() => (FRAME(), [G.p.mesh.userData.who, G.places.wear, G.p.money]));
  await rows.nth(1).click();
  expect(await worn(), "tried on").toEqual(["s_tank", "red", 5000]);
  await rows.last().click();
  await expect(page.locator("#gok"), "too expensive").toBeDisabled();
  await page.locator("#gclose").click();
  expect(await worn(), "your own clothes again").toEqual(["s_red", "red", 5000]);

  // a car: the paint of the real car changes, and changes back
  await page.evaluate(async () => {
    G.places.leave();
    sim(0.1);
    G.p.money = 5e6;
    G.places.browse(await room("cars"));
  });
  await rows.nth(1).click();
  await page.locator("#gok").click();
  const inside = () =>
    page.evaluate(() => {
      FRAME();
      const { T, m } = G.places.room.cars.sedan;
      return [T.children.length, m.visible, G.p.money, !!UIX.stage.shot];
    });
  await rows.nth(2).click();
  expect(await inside(), "two colours were looked at").toEqual([3, false, 5e6, true]);
  await page.keyboard.press("Escape");
  expect(await inside(), "back as it was").toEqual([3, true, 5e6, false]);
  const drive = await page.evaluate(() => {
    G.places.buy("sedan", G.places.room);
    document.querySelectorAll("#gcars button")[2].focus();
    document.getElementById("gok").click();
    sim(0.2);
    return [G.p.veh?.k, G.p.veh?.home?.sd, G.p.money, VIEW.post?.fine || 0];
  });
  ok("the blue car is yours and stands in the street", drive.join() === "sedan,1002,3100000,0", drive);
});

test("The start screen: who you are and the settings", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("narayanghat-save-v1-gfx", "eco");
    localStorage.setItem("narayanghat-save-v1-v", "11");
    window.requestAnimationFrame = () => 0;
  });
  await page.goto("/");
  await expect(page.locator("#next")).toBeVisible({ timeout: 150_000 });
  await page.getByRole("button", { name: "Richa" }).click();
  expect(await page.evaluate(() => [G.p.who, G.p.mesh.userData.who])).toEqual(["richa", "r_fleece"]);
  await page.locator("#setb").click();
  await page.getByRole("radio", { name: "2 hours" }).click();
  await page.getByRole("tab", { name: "Graphics" }).click();
  await expect(page.getByRole("radio", { name: "Eco" })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.locator("#pausep")).toBeHidden();
  expect(await page.evaluate(() => [G.day, localStorage.getItem("narayanghat-save-v1-day")])).toEqual([300, "300"]);
});
