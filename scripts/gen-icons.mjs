// Membuat registri ikon SVG inline dari Material Symbols (Apache-2.0) agar tidak
// bergantung pada font ikon eksternal dan tetap tersedia saat offline.
import { readFileSync, writeFileSync } from "node:fs";

const NAMES = [
  "accessible", "add", "apartment", "arrow_back", "badge", "block", "calendar_month",
  "campaign", "cancel", "chat", "check", "check_circle", "chevron_left", "chevron_right",
  "close", "cloud_done", "cloud_off", "dashboard", "database", "description", "directions",
  "done_all", "download", "edit_note", "elderly", "error", "event_repeat", "face",
  "filter_list", "format_size", "gavel", "help", "history", "home", "hourglass_top", "info",
  "inventory_2", "local_shipping", "location_on", "lock", "logout", "map", "menu",
  "my_location", "pending", "person", "photo_camera", "policy", "print", "qr_code_2",
  "qr_code_scanner", "refresh", "report", "route", "schedule", "search", "send", "shield",
  "stop_circle", "swap_horiz", "sync", "task_alt", "travel_explore", "upload",
  "visibility", "volume_up", "warehouse", "warning", "keyboard", "flag", "groups",
  "menu_open", "manage_search", "contrast", "list_alt", "hide_image",
  "verified", "arrow_upward", "arrow_downward", "pin_drop", "edit_location", "remove", "near_me", "restart_alt",
];

const dir = "node_modules/@material-symbols/svg-400/outlined";
const out = {};
for (const name of NAMES) {
  const svg = readFileSync(`${dir}/${name}.svg`, "utf8");
  const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
  if (!paths.length) throw new Error(`Ikon tanpa path: ${name}`);
  out[name] = paths.join(" ");
}

const body = Object.entries(out)
  .map(([k, v]) => `  ${k}: "${v}",`)
  .join("\n");
writeFileSync(
  "src/components/ui/icon-paths.ts",
  `// Dibuat oleh scripts/gen-icons.mjs dari @material-symbols/svg-400 (Apache-2.0). Jangan diedit manual.\n` +
    `export const ICON_PATHS = {\n${body}\n} as const;\n\nexport type IconName = keyof typeof ICON_PATHS;\n`,
);
console.log(`${NAMES.length} ikon ditulis ke src/components/ui/icon-paths.ts`);
