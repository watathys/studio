import { z } from "zod";
import { atonomRequest, AtonomError, type AtonomOptions } from "../clients/atonom";
import { EMPLOYEES } from "./employees";

const ListSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string() })).nullable() });
const PAGE_SIZE = 100;

const listed = async (options: AtonomOptions) => ListSchema.parse(await atonomRequest(`/specialists?limit=${PAGE_SIZE}`, { method: "GET" }, options)).items ?? [];

/** The Atonom id of each of our employees, by name. */
export async function findTeam(options: AtonomOptions): Promise<ReadonlyMap<string, string>> {
  const ids = new Map((await listed(options)).map((x) => [x.name, x.id]));
  const missing = EMPLOYEES.filter((e) => !ids.has(e.name)).map((e) => e.name);
  if (missing.length > 0) throw new AtonomError(`Not in Atonom yet: ${missing.join(", ")}. Run pnpm team:script --setup`);
  return ids;
}

/** Puts the research team in the Atonom account as it is written in `employees.ts`: updates who is there by exact name and adds the rest. Everybody else is left alone. Safe to run again. */
export async function setUpTeam(options: AtonomOptions): Promise<string[]> {
  const there = await listed(options);
  for (const employee of EMPLOYEES) {
    const old = there.find((x) => x.name === employee.name);
    await atonomRequest(`/specialists${old ? `/${old.id}` : ""}`, { method: old ? "PATCH" : "POST", body: JSON.stringify(employee) }, options);
  }
  return EMPLOYEES.map((e) => e.name);
}
