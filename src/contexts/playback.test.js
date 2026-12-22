import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, back, context, continueAutoplay, initial, insert, move, pack, peek, recommendations, unpack, shuffled, switchSmart, weave, upcoming } from "./playback.js";
import { fromSnapshot, requestFor, snapshotOf, sourceOf } from "./playbackContract.js";

const songs = ids => [...ids].map(_id => ({ _id, audioFile: "/" + _id, genre: "Piano", artist: _id }));
const album = (id, type = "ALBUM") => context(initial(), songs("ABCDE"), id, { type });
const sequence = s => [s.current, ...upcoming(s)].map(x => x.songId).join("");
const add = (s, ids, lane = "playNextQueue") => insert(s, songs(ids), lane, { type: "PLAYLIST" });
const auto = s => recommendations(s, songs("AXYZ"));
const end = s => advance(s, true);

test("single goes to autoplay", () => {
  const s = context(initial(), songs("A"), "A", { type: "SINGLE" });
  assert.equal(sequence(end(auto(s))), "XYZ");
});
test("album from beginning", () => assert.equal(sequence(album()), "ABCDE"));
test("album from middle never wraps", () => assert.equal(sequence(album("C")), "CDE"));
test("album end with autoplay", () => assert.equal(end(auto(album("E"))).current.songId, "X"));
test("album end without autoplay", () => assert.equal(end({ ...auto(album("E")), autoplayEnabled: false }), null));
for (const type of ["PLAYLIST","SAVED_PLAYLIST","FAVORITES","ARTIST","SEARCH","CHART","MOOD","RECENTLY_PLAYED"]) {
  test(type + " retains source order", () => assert.equal(sequence(album("B",type)), "BCDE"));
}
test("shuffle affects remaining context only and restores order", () => {
  const s = add(album("B","PLAYLIST"), "XX");
  const random = shuffled(s);
  assert.equal(sequence(random).slice(0,3), "BXX");
  assert.equal([...sequence(random).slice(3)].sort().join(""), "CDE");
  assert.equal(sequence(shuffled(random)), "BXXCDE");
  assert.equal(new Set(upcoming(random).map(x => x.queueItemId)).size, 5);
});
test("repeat one only for natural end", () => {
  const s = { ...album(), repeatMode: "ONE" };
  assert.equal(end(s), s);
  assert.equal(advance(s).current.songId, "B");
});
test("repeat all precedes autoplay and does not repeat manual items", () => {
  const s = { ...add(auto(album("E")), "F"), repeatMode: "ALL" };
  assert.equal(sequence(end(end(s))), "ABCDEXYZ");
});
test("play next overrides context", () => assert.equal(sequence(add(album(), "X")), "AXBCDE"));
test("play last before autoplay", () => assert.equal(sequence(add(auto(album("C","PLAYLIST")), "G", "playLastQueue")), "CDEGXYZ"));
test("insert album then return to original context", () => {
  const s = add(album(), "XYZ");
  assert.equal(sequence(s), "AXYZBCDE");
  assert.equal(sequence(end(end(end(end(s))))), "BCDE");
});
test("remove a single duplicate", () => assert.equal(sequence(move(add(album(), "XX"), "playNextQueue", 0, null)), "AXBCDE"));
test("reorder", () => assert.equal(sequence(move(album(), "contextQueue", 0, 2)), "ACDBE"));
test("previous retraces manual plays and next restores cursor", () => {
  const s = add(album(), "X");
  const b = advance(advance(s));
  assert.equal(sequence(back(back(b))), sequence(s));
  assert.equal(sequence(advance(back(b))), sequence(b));
});
test("jump to exact duplicate", () => {
  const s = add(album(), "XX");
  assert.equal(sequence(advance(s,false,s.playNextQueue[1].queueItemId)), "XBCDE");
});
test("serialized order and history", () => {
  const s = end(add(shuffled(album()), "X"));
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(s)))), s);
});
test("empty and invalid catalog terminates", () => {
  const s = album("E");
  assert.deepEqual(recommendations(s, [...songs("ABC"), { _id: "Z" }, { _id: "Y", audioFile: "javascript:x" }]).autoplayQueue, []);
  assert.equal(recommendations(s, []).exhausted, true);
});
test("exclude recently heard, queued, and already suggested songs", () => {
  const s = auto(add(album(), "F"));
  assert.deepEqual(recommendations({ ...s, seen: [...s.seen, "G"] },songs("AFXGH")).autoplayQueue.slice(3).map(x => x.songId), ["H"]);
});
test("autoplay off during recommendation preserves current and manual items", () => {
  const s = { ...add(end(auto(album("E"))), "F"), autoplayEnabled: false };
  assert.equal(sequence(s), "XF");
  assert.equal(end(end(s)), null);
});
test("new context gets independent session, retaining manual items by choice", () => {
  const s = add(auto(album()), "F");
  const next = context(s, songs("QR"), "Q", { type: "SEARCH" });
  assert.notEqual(next.playbackSessionId, s.playbackSessionId);
  assert.equal(sequence(next), "QFR");
  assert.equal(sequence(context(s,songs("Q"),"Q",{type:"SINGLE"},false)), "Q");
});

test("preload predicts the same song across repeat with shuffle", () => {
  const s = { ...shuffled(album("E")), repeatMode: "ALL" };
  assert.equal(peek(s)._id, advance(s).current.songId);
});
test("a new play-next takes priority after previous", () => {
  const s = back(advance(album()));
  assert.equal(sequence(add(s,"X")), "AXBCDE");
});
test("autoplay never reintroduces a previously heard song", () => {
  const s = end(end(end(auto(album("E")))));
  const next = auto(s);
  assert.equal(next.exhausted,true);
  assert.equal(end(next),null);
});
test("only valid source identifiers are sent", () => {
  assert.deepEqual(sourceOf({type:"ARTIST",id:"unknown"}),{type:"RECOMMENDATION"});
  assert.deepEqual(sourceOf({type:"SEARCH",id:"query"}),{type:"SEARCH"});
});
test("payload limits and cursor", () => {
  const tracks = Array.from({length:650}, (_,i) => ({_id:i.toString(16).padStart(24,"0"),audioFile:"/a.mp3"}));
  const s = context(initial(), tracks, null, {type:"SEARCH"});
  const req = requestFor(s,"session","cursor");
  assert.equal(req.cursor,"cursor");
  assert.equal(req.seedSongIds.length,50);
  assert.equal(req.excludeSongIds.length,500);
  const snapshot = snapshotOf(s,"device",90000,1);
  assert.equal(snapshot.queue.length,500);
  assert.equal(snapshot.position,86400);
  assert.ok(JSON.stringify(snapshot).length < 100*1024);
});
test("restore duplicate queue IDs, exclude private metadata", () => {
  const s = add(album(), "XX");
  const snap = snapshotOf(s,"phone",12,.6);
  assert.ok(!JSON.stringify(snap).includes("audioFile"));
  const restored = fromSnapshot(snap,"owner");
  assert.equal(sequence(restored), sequence(s));
  assert.deepEqual(restored.playNextQueue.map(x=>x.queueItemId),s.playNextQueue.map(x=>x.queueItemId));
  assert.equal(fromSnapshot({...snap,currentQueueItemId:null},"owner"), null);
});

test("new batch IDs keep the player session stable", () => {
  const s = album();
  const a = requestFor(s,"rec",null);
  const b = requestFor(s,"rec","next");
  assert.notEqual(a.requestId,b.requestId);
  assert.equal(a.playbackSessionId,s.playbackSessionId);
  assert.equal(a.playbackSessionId,b.playbackSessionId);
  assert.equal(b.sessionId,"rec");
});
test("smart shuffle inserts after three originals and preserves manual copies", () => {
  const s = switchSmart(album("A","PLAYLIST"));
  const mixed = weave(s,songs("ABXY"));
  assert.equal(sequence(mixed),"ABCXDE");
  const off = switchSmart(add(mixed,"X"));
  assert.equal(sequence(off),"AXBCDE");
  assert.deepEqual(off.originalContextTracks,s.originalContextTracks);
});
test("snapshot preserves previous, lane, original order and excludes non-autoplay cursors", () => {
  const s = advance(add(album(),"XX"));
  s.recommendationSessionId = "rec";
  s.nextCursor = "cursor";
  const snap = snapshotOf(s,"tablet",0,1);
  assert.equal(snap.nextCursor,"cursor");
  assert.equal(snap.queue[1].lane,"playNextQueue");
  assert.equal(snap.queue[1].sourceType,"PLAYLIST");
  const restored = fromSnapshot(snap,"owner");
  assert.equal(restored.playbackHistory[0].songId,"A");
  assert.deepEqual(restored.originalContextTracks.map(t=>t._id),[..."ABCDE"]);
  assert.equal(snapshotOf({...s,radio:"A"},"tablet",0,1).nextCursor,undefined);
  assert.equal(snapshotOf({...s,smart:true},"tablet",0,1).recommendationSessionId,undefined);
  assert.equal(pack(s).nextCursor,undefined);
});

test("continuous autoplay prefers fresh tracks then least recently played", () => {
  const s = end(end(album("A")));
  const next = continueAutoplay(s, songs("BBCAXX"));
  assert.equal(sequence(next), "CDEXAB");
  assert.equal(next.current, s.current);
});

test("continuous autoplay respects manual priority, hidden songs and invalid media", () => {
  const s = add(album("E"), "X");
  const next = continueAutoplay({ ...s, hiddenIds: ["B","Y"] }, [...songs("XYEZ"), { _id: "Q" }]);
  assert.equal(sequence(next), "EXZACD");
});

test("continuous autoplay stays bounded through 500 transitions with two songs", () => {
  let s = context(initial(), songs("AB"), "A", { type: "PLAYLIST" });
  for (let i = 0; i < 500; i++) {
    s = end(continueAutoplay(s));
    assert.equal(s.current.songId, i % 2 ? "A" : "B");
    assert.ok(s.playbackHistory.length <= 150);
  }
});

test("only replay a singleton if enabled, visible and nothing else is queued", () => {
  const s = context(initial(), songs("A"), "A", { type: "SINGLE" });
  assert.equal(sequence(continueAutoplay(s)), "AA");
  assert.equal(sequence(continueAutoplay(add(s, "B"))), "AB");
  assert.equal(sequence(continueAutoplay({ ...s, hiddenIds: ["A"] })), "A");
  assert.equal(sequence(continueAutoplay({ ...s, autoplayEnabled: false }, songs("B"))), "A");
});
