import { redirect } from "@sveltejs/kit";
import { docs } from "#lib/links.js";

export function load() {
  redirect(308, docs("get-started"));
}
