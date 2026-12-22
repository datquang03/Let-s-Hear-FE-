import test from "node:test";
import assert from "node:assert/strict";
import { roomPosition } from "./roomClock.js";

const anchor = "2026-12-22T10:00:00Z";
const now = Date.parse(anchor) + 7000;
const room = { anchor, position: 42, playing: true, offset: -2000 };
test("playing includes server offset", () => assert.equal(roomPosition(room, 120, now), 47));
test("paused ignores elapsed time", () => assert.equal(roomPosition({ ...room, playing:false }, 120, now), 42));
test("clamps to media duration", () => assert.equal(roomPosition(room, 45, now), 45));
test("future anchor never rewinds", () => assert.equal(roomPosition(room, NaN, now - 8000), 42));
