import { chromium, Page } from "playwright";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { today, add, dateText } from "../lib/domain";
const dest = "test-results/";
const base = process.env.CARE_URL || "http://localhost:3000";
const errors: string[] = [];
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
async function visit(p: Page) {
  p.setDefaultTimeout(60000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(base, { timeout: 120000 });
  await p.locator(".tile").first().waitFor();
}
async function sweep(p: Page, section: string) {
  await p.evaluate(() => document.fonts.ready);
  for (const width of [360, 390, 768, 1440]) {
    await p.setViewportSize({
      width,
      height: width === 1440 ? 1000 : width === 768 ? 1024 : 844,
    });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      section + " overflow " + width,
    );
    if (
      process.env.CARE_SHOTS === "1" ||
      process.env.CARE_SHOTS?.split(",").includes(section)
    )
      await p.screenshot({ path: dest + section + width + ".png" });
  }
  console.log(section);
}
async function main() {
  mkdirSync(dest, { recursive: true });
  const browser = await chromium.launch({
    args: ["--disable-gpu"],
    executablePath:
      process.env.CHROMIUM ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  const c = await browser.newContext({
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  const p = await c.newPage(),
    click = (s: string) => button(p, s).click();
  try {
    await visit(p);
    await sweep(p, "home");
    await click("Sign in");
    await click("Register as a patient");
    await p.getByLabel("Full name").fill("Test Person");
    await p.getByLabel("Email address").fill("aarav.sharma@example.test");
    await click("Register patient");
    await p.getByText("DUPLICATE_PATIENT").waitFor();
    await p.getByLabel("Email address").fill("person@example.test");
    await click("Register patient");
    await click("Book an appointment");
    await sweep(p, "directory");
    await p.getByLabel("Specialty").selectOption("dep0");
    await p.getByLabel("Available date").fill(add(today(), 21));
    await click("Book");
    await p.locator(".ribbon button:enabled").first().click();
    await sweep(p, "ribbon");
    await click("Review appointment");
    await click("Change time");
    await click("Review appointment");
    await button(p, "Confirm appointment").evaluate((b) => {
      (b as HTMLElement).click();
      (b as HTMLElement).click();
    });
    await p.locator(".stub img").waitFor();
    const id = (await button(p, "Copy ID").innerText()).trim();
    assert.match(id, /^CARE-[A-Z0-9]{8}$/);
    await p.reload();
    await p.locator(".stub img").waitFor();
    await sweep(p, "pass");
    const qr = await p.locator(".stub img").getAttribute("src");
    for (const [label, ext] of [
      ["Download PDF", "pdf"],
      ["Add to calendar", "ics"],
    ]) {
      const [dl] = await Promise.all([
        p.waitForEvent("download", { timeout: 60000 }),
        click(label),
      ]);
      const path = dest + "visit." + ext;
      await dl.saveAs(path);
      const file = readFileSync(path);
      assert.ok(
        ext === "pdf"
          ? file.toString().startsWith("%PDF") && file.length > 5000
          : file.includes(id) && file.includes("DTSTART"),
      );
    }
    await click("My appointments");
    assert.equal(await p.locator(".agenda>button").count(), 1);
    await click("ID lookup");
    for (const [value, code] of [
      ["bad", "INVALID_ID"],
      ["CARE-00000000", "NOT_FOUND"],
    ]) {
      await p.getByLabel("Appointment ID").fill(value);
      await click("Look up appointment");
      await p.getByText(code).waitFor();
    }
    await p.locator("input[type=file]").setInputFiles({
      name: "pass.png",
      mimeType: "image/png",
      buffer: Buffer.from(qr!.split(",")[1], "base64"),
    });
    await p.locator(".stub img").waitFor();
    assert.equal((await button(p, "Copy ID").innerText()).trim(), id);
    await click("Reschedule");
    await p.locator(".ribbon button:enabled").first().click();
    await click("Review appointment");
    await click("Confirm reschedule");
    await click("Cancel appointment");
    await click("Confirm cancellation");
    await p.locator(".pass").getByText("Cancelled").waitFor();
    console.log("PDF, ICS, QR lookup, reschedule and cancellation passed");
    await click("Test");
    await click("Staff demo");
    await p.locator(".activity").waitFor();
    await sweep(p, "staff");
    await click("Week");
    await click("Month");
    assert.ok((await p.locator(".calendar button").count()) >= 28);
    await click("Queue");
    await p
      .locator(".agenda button")
      .filter({ hasText: "Booked" })
      .first()
      .click();
    await click("Check in");
    await click("Mark completed");
    await p.locator(".pass").getByText("Completed").waitFor();
    await click("Hospital dashboard");
    await click("Patients");
    await click("Register patient");
    await p.getByLabel("Full name").fill("Desk Patient");
    await p.getByLabel("Email address").fill("desk@example.test");
    await click("Save patient");
    await p.getByText("Desk Patient", { exact: true }).waitFor();
    await click("Doctors");
    await click("Edit Dr. Ananya Rao");
    await p.getByLabel("Fee (INR)").fill("1250");
    await click("Save doctor");
    await p.locator("dialog").waitFor({ state: "hidden" });
    await click("Departments");
    await click("Edit Cardiology");
    await click("Save department");
    await p.locator("dialog").waitFor({ state: "hidden" });
    console.log("Staff controls passed");
    const q = await c.newPage();
    await visit(q);
    await Promise.all(
      [p, q].map(async (t) => {
        await t
          .getByRole("button", { name: "Demo · This browser only" })
          .first()
          .click();
        await button(t, "Patient demo").click();
        await button(t, "Book an appointment").click();
        await t.getByLabel("Available date").fill(add(today(), 23));
        await button(t, "Book").click();
        await t.locator(".ribbon button:enabled").first().click();
        await button(t, "Review appointment").click();
      }),
    );
    // Capture both controls before either tab writes. The other tab's storage
    // event may disable or replace its button before the second click.
    const controls = await Promise.all(
      [p, q].map((t) => button(t, "Confirm appointment").elementHandle()),
    );
    await Promise.all(
      controls.map((b) =>
        b.evaluate((el) => (el as HTMLButtonElement).click()),
      ),
    );
    await Promise.race([p, q].map((t) => t.locator(".stub img").waitFor()));
    const counts = await Promise.all(
      [p, q].map((t) => t.locator(".stub img").count()),
    );
    assert.equal(counts[0] + counts[1], 1);
    const loser = counts[0] ? q : p;
    await loser
      .getByText(/That time is unavailable/)
      .first()
      .waitFor();
    await loser.getByRole("button", { name: /^Try / }).click();
    assert.ok(await button(loser, "Review appointment").isEnabled());
    const winner = counts[0] ? p : q;
    await button(winner, "My appointments").click();
    const unique = await winner
      .locator(".agenda > button")
      .filter({
        hasText: dateText(add(today(), 23)),
      })
      .count();
    assert.equal(unique, 1);
    await q.close();
    await p.locator("footer .demo").click();
    await click("Reset demo");
    await click("Reset all demo data");
    await p.locator(".hero").waitFor();
    assert.deepEqual(errors, []);
    console.log("Two-tab booking, reset and console checks passed");
  } catch (e) {
    console.log(e, errors);
    await p.screenshot({ path: dest + "failure.png" });
    throw e;
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
