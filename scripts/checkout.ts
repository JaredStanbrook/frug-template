import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { checkout } from "./lib/checkout.ts";

const origin = spawnSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" });
const { template } = JSON.parse(readFileSync("frugal.json", "utf8"));
console.log(
  checkout(
    origin.status === 0 ? origin.stdout : "",
    template,
    readFileSync("wrangler.jsonc", "utf8"),
  ),
);
