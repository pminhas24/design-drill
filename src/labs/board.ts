import type { BoardLab, BoardState, Settings } from "./types.js";

/** How a board stands at first. */
export function startOf(lab: BoardLab): Settings {
  const out: Settings = {};
  for (const part of lab.parts) {
    if (part.kind === "choose") for (const f of part.fields) out[f.id] = f.start;
    if (part.kind === "table") for (const row of part.rows) for (const col of part.columns) out[`${row.id}.${col.id}`] = part.start[`${row.id}.${col.id}`] ?? part.options[0]!.id;
    if (part.kind === "lines") for (const l of part.lines) out[`${part.id}/${l.id}`] = "";
    if (part.kind === "order") out[part.id] = part.items.map((i) => i.id).join();
  }
  return out;
}

/** Whether a field can have this value. Saved work can come from an older version of a lab. */
function fits(lab: BoardLab, field: string, value: string): boolean {
  return lab.parts.some((part) => {
    if (part.kind === "choose") return part.fields.some((f) => f.id === field && f.options.some((o) => o.id === value));
    if (part.kind === "table") return part.rows.some((r) => part.columns.some((c) => `${r.id}.${c.id}` === field)) && part.options.some((o) => o.id === value);
    if (part.kind === "lines") return part.lines.some((l) => `${part.id}/${l.id}` === field) && (value === "" || value === "1");
    return part.kind === "order" && part.id === field && value.split(",").sort().join() === part.items.map((i) => i.id).sort().join();
  });
}

/** The board after the saved choices, each written as "field=value". */
export function settingsOf(lab: BoardLab, work: readonly string[]): Settings {
  const out = startOf(lab);
  for (const w of work) {
    const cut = w.indexOf("=");
    const [field, value] = [w.slice(0, cut), w.slice(cut + 1)];
    if (cut > 0 && fits(lab, field, value)) out[field] = value;
  }
  return out;
}

/** The work with one more choice. Only the last one of each field is kept. */
export const choose = (work: readonly string[], field: string, value: string): string[] => [...work.filter((w) => !w.startsWith(`${field}=`)), `${field}=${value}`];

export const asWork = (settings: Settings): string[] => Object.entries(settings).map(([field, value]) => `${field}=${value}`);

export function boardState(settings: Settings): BoardState {
  const get = (field: string) => {
    const value = settings[field];
    if (value === undefined) throw new Error(`no field ${field}`);
    return value;
  };
  return {
    get,
    marked: (lines) => Object.entries(settings).flatMap(([field, value]) => (value === "1" && field.startsWith(`${lines}/`) ? [field.slice(lines.length + 1)] : [])),
    before: (order, a, b) => {
      const list = get(order).split(",");
      if (!list.includes(a) || !list.includes(b)) throw new Error(`${a} or ${b} is not in ${order}`);
      return list.indexOf(a) < list.indexOf(b);
    },
  };
}
