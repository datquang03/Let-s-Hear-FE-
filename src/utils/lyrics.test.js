import assert from "node:assert/strict";
import { test } from "node:test";
import { findLyricCue, lineProgress, parseLyrics } from "./lyrics.js";

test("parses LRC offsets, duplicate timestamps, repeated lines and Unicode", () => {
  const lyrics = parseLyrics("\uFEFF[ti:Example]\r\n[offset:100]\r\n[00:12.50][01:12.50] Tiếp nối giai điệu\r\n[00:12.500] 你好 안녕\r\n[00:16]\r\n[00:60.3] bỏ qua\r\n[00:17.025] 日本語");
  assert.equal(lyrics.kind, "timed");
  assert.deepEqual(lyrics.cues, [
    { time: 12.4, lines: ["Tiếp nối giai điệu", "你好 안녕"] },
    { time: 15.9, lines: [] },
    { time: 16.925, lines: ["日本語"] },
    { time: 72.4, lines: ["Tiếp nối giai điệu"] },
  ]);
});

test("keeps plain paragraphs and distinguishes empty inputs", () => {
  assert.deepEqual(parseLyrics("Một dòng\r\n\r\nDòng tiếp"), { kind: "plain", text: "Một dòng\n\nDòng tiếp" });
  for (const value of [null, "", "  \n ", "[ti:No lyrics]\n[00:20]"]) {
    assert.equal(parseLyrics(value).kind, "empty");
  }
});

test("finds cues in both seek directions and bounds line fill", () => {
  const { cues } = parseLyrics("[00:02] A\n[00:04] B\n[00:08] C");
  assert.equal(findLyricCue(cues, 1.999), -1);
  assert.equal(findLyricCue(cues, 8), 2);
  assert.equal(findLyricCue(cues, 4.1), 1);
  assert.equal(findLyricCue(cues, 2), 0);
  assert.equal(lineProgress(cues, 1, 6, 12), .5);
  assert.equal(lineProgress(cues, 2, 9, 12), .25);
  assert.equal(lineProgress(cues, 2, 13, 12), 1);
});
