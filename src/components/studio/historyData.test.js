import { test } from "node:test";
import assert from "node:assert/strict";
import { createHistoryCache, groupHistory, mergeHistory } from "./historyData.js";

const row = (_id, listenedAt) => ({ _id, listenedAt, song: { _id: "same" } });
const a = row("a","2026-12-21T23:59:00");
const b = row("b","2026-12-22T00:01:00");
const c = row("c","2026-12-22T10:15:00");

test("sort by time and retain repeated listens across overlapping pages", () => {
  assert.deepEqual(mergeHistory([a,b],[c,b]),[c,b,a]);
});
test("local calendar groups cross midnight", () => {
  const groups = groupHistory([c,b,a],new Date("2026-12-22T11:00:00"));
  assert.deepEqual(groups.map(([name,rows]) => [name,rows.length]),[["Hôm nay",2],["Hôm qua",1]]);
});
test("refresh retains loaded pages and isolates account caches", () => {
  const cache = createHistoryCache("a");
  const page = { page:1, pages:2, total:3 };
  cache.store([b],page);
  assert.equal(cache.next(),2);
  cache.store([a],{...page,page:2});
  cache.store([c,b],page);
  assert.deepEqual(cache.read(),[c,b,a]);
  assert.equal(cache.next(),null);
  assert.equal(createHistoryCache("b").read(),null);
  cache.store([],{page:1,pages:0,total:0});
  assert.deepEqual(cache.read(),[]);
});
