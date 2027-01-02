import { TOPIC_COLORS } from "./topicColors.js";

export type Certificate = { name: string; course: string; units: string[]; date: string };

const WIDTH = 1600;
const HEIGHT = 1130;
const LEFT = 100;
const ROOM = WIDTH - 2 * LEFT;
const FAMILY = '"Host Grotesk Variable", "Helvetica Neue", Arial, sans-serif';
const font = (weight: number, size: number) => `${weight} ${size}px ${FAMILY}`;
const COLORS = Object.values(TOPIC_COLORS);

export const MAX_NAME = 60;
/** What was typed, without line breaks and spare spaces. */
export const cleanName = (typed: string) => typed.replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

/** The largest size, from `size` down, at which the text fits into `room`. */
export function fit(text: string, size: number, room: number, width: (text: string, size: number) => number): number {
  const wide = width(text, size);
  return wide <= room ? size : Math.max(20, Math.floor((size * room) / wide));
}

/** Draws the certificate in the browser, as a PNG. Nothing is sent anywhere. Null if the browser cannot draw. */
export async function makeCertificate({ name, course, units, date }: Certificate): Promise<Blob | null> {
  // Without waiting, the first picture would come in another font.
  await Promise.all([400, 600, 700].map((w) => document.fonts?.load(font(w, 40), `${name}${course}`))).catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const write = (text: string, x: number, y: number, weight: number, size: number, color: string, room = ROOM) => {
    const at = fit(text, size, room, (t, s) => ((ctx.font = font(weight, s)), ctx.measureText(t).width));
    ctx.font = font(weight, at);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#2447f0";
  ctx.fillRect(0, 0, WIDTH, 240);
  write("Design Drill", LEFT, 92, 700, 34, "#ffffff");
  write("Certificate of completion", LEFT, 180, 600, 66, "#ffffff");

  const [ink, quiet] = ["#15171a", "#62676f"];
  write(name, LEFT, 372, 600, 88, ink);
  write("finished the course", LEFT, 440, 400, 32, quiet);
  write(course, LEFT, 528, 600, 64, ink);
  write(`All ${units.length} units, the final test and the capstone. ${date}.`, LEFT, 592, 400, 32, ink);

  const rows = Math.ceil(units.length / 2);
  const step = Math.min(60, 320 / rows);
  units.forEach((unit, i) => {
    const x = LEFT + (i < rows ? 0 : ROOM / 2);
    const y = 650 + (i % rows) * step;
    const side = step - 14;
    ctx.fillStyle = COLORS[i % COLORS.length]!;
    ctx.fillRect(x, y, side, side);
    ctx.textAlign = "center";
    write(String(i + 1), x + side / 2, y + side / 2 + 8, 600, 24, ink, side);
    ctx.textAlign = "left";
    write(unit, x + side + 18, y + side / 2 + 9, 400, 27, ink, ROOM / 2 - side - 40);
  });

  ctx.fillStyle = "#dfe1e5";
  ctx.fillRect(LEFT, 1008, ROOM, 2);
  write("This certificate is from Design Drill. It is not an official certification.", LEFT, 1066, 400, 28, quiet);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
