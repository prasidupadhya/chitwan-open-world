// Every entry in the tables of contents points at a real recording, and every line that can be said has one.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { L } from "../../src/people/lines.js";
import { POOL } from "../../src/people/names.js";

const AUDIO = path.resolve(import.meta.dirname, "../../public/audio");
const table = (name) => JSON.parse(fs.readFileSync(path.join(AUDIO, `${name}.json`), "utf8"));
const isMp3 = (data, [at, length]) =>
  at + length <= data.length &&
  ((data[at] === 0xff && (data[at + 1] & 0xe0) === 0xe0) || data.toString("latin1", at, at + 3) === "ID3");

test("sound effects", () => {
  const data = fs.readFileSync(path.join(AUDIO, "sounds.bin"));
  const broken = Object.entries(table("sounds")).filter(([, entry]) => !isMp3(data, entry));
  expect(broken).toEqual([]);
});

test("voices", () => {
  const data = fs.readFileSync(path.join(AUDIO, "voices.bin"));
  const voices = table("voices");
  const broken = Object.entries(voices).flatMap(([voice, lines]) =>
    Object.entries(lines)
      .filter(([, entry]) => !isMp3(data, entry))
      .map(([line]) => `${voice}/${line}`),
  );
  expect(broken).toEqual([]);
  expect(Object.keys(voices).length).toBe(28);
});

test("each line is spoken by somebody", () => {
  const spoken = new Set(Object.values(table("voices")).flatMap((lines) => Object.keys(lines)));
  expect(Object.keys(L).filter((line) => !spoken.has(line))).toEqual([]);
});

test("whoever can be a police officer or a passenger has all the lines for it", () => {
  const voices = table("voices"),
    missing = (pools, start) =>
      pools
        .flatMap((pool) => POOL[pool])
        .flatMap((voice) =>
          Object.keys(L)
            .filter((line) => line.startsWith(start) && !voices[voice]?.[line])
            .map((line) => `${voice}/${line}`),
        );
  expect(missing(["cm", "cf"], "tp_")).toEqual([]);
  expect(missing(["f", "m", "fo", "mo"], "rd_")).toEqual([]);
  expect(Object.values(POOL).flatMap((pool) => pool.filter((voice) => !voices[voice]))).toEqual([]);
});
