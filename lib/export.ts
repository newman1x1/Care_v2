import { Doctor, Visit, dateText, hour, zone } from "./domain";
export type Details = {
  visit: Visit;
  doc: Doctor;
  dept: string;
  patient: string;
};
function utc(v: Visit) {
  const target = Date.parse(v.day + "T" + v.time + "Z");
  let t = target;
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  });
  for (let i = 0; i < 3; i++)
    t += target - Date.parse(fmt.format(t).replace(" ", "T") + "Z");
  return t;
}
const iso = (n: number) =>
  new Date(n).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
const esc = (s: string) => s.replace(/[\\,;]/g, "\\$&").replace(/\n/g, "\\n");
export function ics({ visit: v, doc: d, dept }: Details) {
  const start = utc(v);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CARE//Appointments//EN",
    "BEGIN:VEVENT",
    "UID:" + v.id + "@care.invalid",
    "DTSTAMP:" + iso(Date.now()),
    "DTSTART:" + iso(start),
    "DTEND:" + iso(start + 1800000),
    "SUMMARY:" + esc("CARE · " + d.name),
    "LOCATION:" + esc(d.location),
    "DESCRIPTION:" + esc(v.id + " · " + dept + " · " + zone),
    "STATUS:" + (v.status === "Cancelled" ? "CANCELLED" : "CONFIRMED"),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map((line) => {
      let out = "",
        bytes = 0;
      for (const c of line) {
        const size = new TextEncoder().encode(c).length;
        if (bytes + size > 74) {
          out += "\r\n ";
          bytes = 1;
        }
        out += c;
        bytes += size;
      }
      return out;
    })
    .join("\r\n");
}
export async function pdf(
  { visit: v, doc: d, patient, dept }: Details,
  load: (path: string) => Promise<ArrayBuffer>,
) {
  const [{ PDFDocument, rgb }, fontkit, qr] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
    import("qrcode"),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit.default);
  const regular = await doc.embedFont(await load("/OpenSans-Regular.ttf"), {
      subset: true,
    }),
    bold = await doc.embedFont(await load("/OpenSans-Semibold.ttf"), {
      subset: true,
    });
  const page = doc.addPage([595.28, 841.89]),
    ink = rgb(0.06, 0.24, 0.23),
    light = rgb(0.35, 0.43, 0.4),
    sage = rgb(0.69, 0.78, 0.73);
  const text = (
    s: string,
    x: number,
    y: number,
    size = 11,
    strong = false,
    color = ink,
    w = 480,
  ) => {
    const font = strong ? bold : regular;
    page.drawText(s, {
      x,
      y: 842 - y,
      size: Math.min(size, (size * w) / font.widthOfTextAtSize(s, size)),
      font,
      color,
    });
  };
  const line = (y: number, dash = false) =>
    page.drawLine({
      start: { x: 44, y: 842 - y },
      end: { x: 551, y: 842 - y },
      color: sage,
      thickness: 0.7,
      dashArray: dash ? [4, 4] : undefined,
    });
  const mark = (x: number, y: number, scale: number) => {
    for (const path of [
      "M2 30C-2 5 29 -8 45 9Q51 16 43 19Q39 21 35 17C26 8 13 16 14 29Q7 24 2 30",
      "M2 33Q9 26 16 35C22 42 30 42 36 36C44 29 52 39 44 46C29 59 6 51 2 33",
      "M33 20h7v5h5v6h-5v5h-7v-5h-5v-6h5z",
    ])
      page.drawSvgPath(path, { x, y: 842 - y, scale, color: ink });
  };
  const code = await doc.embedPng(
    await qr.toDataURL(v.id, { width: 440, margin: 2 }),
  );
  const date = dateText(v.day, { dateStyle: "long" }),
    time = hour(v.time) + " · " + zone,
    fee = "INR " + v.fee.toLocaleString("en-IN");
  mark(42, 39, 0.7);
  text("CARE", 86, 67, 25, true);
  text("Your health, your time.", 426, 62, 11, false, light);
  line(97);
  text(
    v.status === "Booked" ? "Appointment confirmation" : "Appointment record",
    44,
    153,
    26,
    true,
    ink,
    359,
  );
  text(v.id, 44, 189, 17);
  page.drawImage(code, { x: 449, y: 625, width: 102, height: 102 });
  const rows = [
    ["Patient", patient, "Status", v.status],
    ["Doctor", d.name, "Department", dept],
    ["Date", date, "Local time", time],
    ["Location", d.location, "Consultation fee", fee],
  ];
  rows.forEach(([l, a, r, b], i) => {
    const y = 240 + i * 74;
    line(y);
    text(l, 44, y + 23, 10, false, light);
    text(a, 44, y + 49, 14, true, ink, 245);
    text(r, 320, y + 23, 10, false, light);
    text(b, 320, y + 49, 14, true, ink, 230);
  });
  line(536);
  text(
    "Use the ID or QR in CARE to check the current status of this visit.",
    44,
    565,
  );
  text("Academic demo only. No payment collected.", 44, 587, 10, false, light);
  line(630, true);
  mark(44, 661, 0.46);
  text("CARE   /   " + v.id, 80, 680, 14, true);
  text(v.status, 320, 680, 12, true);
  text(d.name, 44, 716, 12, true, ink, 185);
  text(dept, 243, 716, 12, true, ink, 195);
  text(date, 44, 743);
  text(time, 243, 743, 11, false, ink, 195);
  text(d.location, 44, 770, 11, false, ink, 185);
  text("Consultation   " + fee, 243, 770);
  page.drawImage(code, { x: 452, y: 65, width: 99, height: 99 });
  return doc.save();
}
export async function save(kind: "pdf" | "ics", details: Details) {
  const file =
    kind === "pdf"
      ? new Blob(
          [
            new Uint8Array(
              await pdf(details, (p) => fetch(p).then((r) => r.arrayBuffer())),
            ),
          ],
          { type: "application/pdf" },
        )
      : new Blob([ics(details)], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.download = details.visit.id + "." + kind;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
