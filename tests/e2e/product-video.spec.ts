import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`reproduce el recorrido de la portada a ${width}px solo al solicitarlo`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".mp4")) requests.push(request.url());
    });
    await page.goto("/comercial");
    const video = page.locator("video");
    const play = page.getByRole("button", { name: /Ver video/ });
    await expect(play).toBeVisible();
    await expect(video).toHaveJSProperty("paused", true);
    expect(requests).toHaveLength(0);
    await play.focus();
    await page.keyboard.press("Enter");
    await expect(video).toHaveJSProperty("controls", true);
    await expect(video).toHaveJSProperty("muted", true);
    await expect(video).toHaveJSProperty("playsInline", true);
    await expect(video).toBeFocused();
    await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
    expect(requests[0]).toContain(width < 768 ? "cuadrevo-720.mp4" : "cuadrevo-1080.mp4");
    expect(await video.evaluate((el) => el.duration)).toBeCloseTo(70, 1);
    await page.keyboard.press("Space");
    await expect(video).toHaveJSProperty("paused", true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole("link", { name: "Solicitar demo" }).click();
    await expect(page).toHaveURL(/#demo$/);
  });
}

test("permite reintentar el recorrido cuando se corta la conexión", async ({ page }) => {
  await page.route("**/demo/*.mp4", (route) => route.abort());
  await page.goto("/comercial");
  await page.getByRole("button", { name: /Ver video/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "No se pudo reproducir el video." })).toBeVisible();
  await page.unroute("**/demo/*.mp4");
  await page.getByRole("button", { name: /Reintentar/ }).click();
  await expect.poll(() => page.locator("video").evaluate((el) => el.currentTime)).toBeGreaterThan(0);
});
