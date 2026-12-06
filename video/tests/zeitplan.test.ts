// Run with `npm test` (Node's built-in test runner, TypeScript via type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DREHBUECHER } from "../src/drehbuecher/index.ts";
import {
  FPS, INTRO, OUTRO, STIMME_VORLAUF, STIMME_NACHLAUF,
  sprechertexte, introFrames, outroFrames, aufnahmeFrames, kapitelFrames, gesamtFrames,
  type Drehbuch, type Szene, type Ton,
} from "../src/zeitplan.ts";

const szene = (dauer: number): Szene => ({ datei: "x.webm", dauer, marken: {} });
const ton = (stimmen: Record<string, number>): Ton => ({
  stimmen: Object.fromEntries(Object.entries(stimmen).map(([k, dauer]) => [k, { datei: `${k}.wav`, dauer, text: k }])),
});
const MINI: Drehbuch = {
  id: "Mini", ordner: "", untertitel: "", sprecherIntro: "Hallo", sprecherOutro: "Tschüss", outroPunkte: [],
  kapitel: [
    { szene: "a", bereich: "A", titel: "A", sprecher: "Text A" },
    { szene: "b", bereich: "B", titel: "B", sprecher: "Text B" },
  ],
};

test("intro and outro keep their minimum length without voice", () => {
  assert.equal(introFrames(), INTRO);
  assert.equal(outroFrames({ stimmen: {} }), OUTRO);
});

test("a long voice-over stretches intro and outro, including lead-in and tail", () => {
  const t = ton({ intro: 10, outro: 0.5 });
  assert.equal(introFrames(t), STIMME_VORLAUF + 10 * FPS + STIMME_NACHLAUF);
  assert.equal(outroFrames(t), OUTRO);
});

test("voice durations are rounded up to whole frames", () => {
  const t = ton({ a: 10.01 });
  assert.equal(kapitelFrames(MINI.kapitel[0], szene(1), t), STIMME_VORLAUF + Math.ceil(10.01 * FPS) + STIMME_NACHLAUF);
});

test("a chapter lasts as long as its recording or its voice, whichever is longer", () => {
  assert.equal(aufnahmeFrames(szene(2.5)), 75);
  assert.equal(kapitelFrames(MINI.kapitel[0], szene(20), ton({ a: 1 })), 20 * FPS);
  assert.ok(kapitelFrames(MINI.kapitel[0], szene(1), ton({ a: 10 })) > FPS * 10);
});

test("total length sums intro, recorded chapters and outro, skipping chapters without recording", () => {
  const szenen = { a: szene(10) };
  assert.equal(gesamtFrames(MINI, szenen), INTRO + 10 * FPS + OUTRO);
  assert.equal(gesamtFrames(MINI, { ...szenen, b: szene(5) }), INTRO + 15 * FPS + OUTRO);
});

test("voice-over texts are keyed by intro, scene and outro", () => {
  assert.deepEqual(sprechertexte(MINI), { intro: "Hallo", a: "Text A", b: "Text B", outro: "Tschüss" });
});

for (const [schluessel, d] of Object.entries(DREHBUECHER)) {
  test(`script "${schluessel}" is consistent`, () => {
    const szenen = d.kapitel.map((k) => k.szene);
    assert.equal(new Set(szenen).size, szenen.length, "scene names are unique");
    assert.ok(!szenen.includes("intro") && !szenen.includes("outro"), "scene names do not clash with voice keys");
    assert.ok(d.ordner === "" || d.ordner.endsWith("/"), "folder is empty or ends with /");
    for (const k of d.kapitel) {
      assert.ok(k.sprecher.trim() && k.titel.trim() && k.bereich.trim(), `chapter ${k.szene} has title, area and voice-over`);
    }
    assert.ok(d.sprecherIntro.trim() && d.sprecherOutro.trim() && d.outroPunkte.length > 0);
  });
}

test("script ids are unique (they are the Remotion composition ids)", () => {
  const ids = Object.values(DREHBUECHER).map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every chapter is recorded by its recording script", () => {
  const skripte: Record<string, string> = { produkt: "aufnahme/aufnehmen.mjs", details: "aufnahme/details.mjs" };
  for (const [schluessel, d] of Object.entries(DREHBUECHER)) {
    const datei = skripte[schluessel];
    assert.ok(datei, `recording script for "${schluessel}" is known`);
    const quelle = readFileSync(new URL(`../${datei}`, import.meta.url), "utf8");
    const aufgenommen = [...quelle.matchAll(/szene\("([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(aufgenommen, d.kapitel.map((k) => k.szene), `${datei} records the chapters in order`);
  }
});
