#!/usr/bin/env node
/**
 * Updates the daily random arcade fortune block in README.md.
 * - Default mode: deterministic per Beijing date (UTC+8) so repeated local runs are idempotent.
 * - Pass --random (e.g. on manual workflow_dispatch) to roll a fresh random result immediately.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const dataPath = path.join(repoRoot, "data", "daily-rolls.json");
const readmePath = path.join(repoRoot, "README.md");

const START_MARKER = "<!-- DAILY_ROLL:START -->";
const END_MARKER = "<!-- DAILY_ROLL:END -->";

function getBeijingDateString(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

function pickFromSeed(items, seedText) {
  const hash = crypto.createHash("sha256").update(seedText).digest();
  const num = hash.readUInt32BE(0);
  return items[num % items.length];
}

function pickRandom(items) {
  return items[crypto.randomInt(0, items.length)];
}

function formatRankBadge(rank) {
  const labels = {
    SSR: "`✦ SSR`",
    SR: "`◆ SR`",
    R: "`● R`",
    CURSED: "`☠ CURSED`",
  };
  return labels[rank] || `\`${rank}\``;
}

function main() {
  const useRandom = process.argv.includes("--random");
  const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  const dateStr = getBeijingDateString();

  const fortune = useRandom
    ? pickRandom(data.fortunes)
    : pickFromSeed(data.fortunes, `fortune:${dateStr}`);
  const drop = useRandom
    ? pickRandom(data.drops)
    : pickFromSeed(data.drops, `drop:${dateStr}`);
  const petMood = useRandom
    ? pickRandom(data.petMoods)
    : pickFromSeed(data.petMoods, `pet:${dateStr}`);

  const block = [
    START_MARKER,
    `> 🎲 **${dateStr} 每日副本抽签** · ${formatRankBadge(fortune.rank)} **${fortune.title}**`,
    ">",
    `> - **今日 Buff**：${fortune.buff}`,
    `> - **随机掉落**：\`${drop}\``,
    `> - **今日支线**：${fortune.quest}`,
    `> - **像素黑猫**：${petMood}`,
    END_MARKER,
  ].join("\n");

  const readme = fs.readFileSync(readmePath, "utf8");
  const startIdx = readme.indexOf(START_MARKER);
  const endIdx = readme.indexOf(END_MARKER);

  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    console.error("Could not find DAILY_ROLL markers in README.md");
    process.exit(1);
  }

  const updated =
    readme.slice(0, startIdx) + block + readme.slice(endIdx + END_MARKER.length);

  if (updated !== readme) {
    fs.writeFileSync(readmePath, updated, "utf8");
    console.log(`Updated README.md daily roll for ${dateStr}: [${fortune.rank}] ${fortune.title}`);
  } else {
    console.log(`README.md daily roll already up to date for ${dateStr}`);
  }
}

main();
