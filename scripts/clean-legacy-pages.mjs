import { rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

const pathsToRemove = [
  "pages",
  join(".next", "server", "pages"),
  join(".next", "server", "pages-manifest.json"),
  join(".next", "server", "pages-manifest.json.nft.json")
];

for (const relativePath of pathsToRemove) {
  rmSync(join(root, relativePath), {
    force: true,
    recursive: true
  });
}
