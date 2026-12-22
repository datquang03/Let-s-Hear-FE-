import test from "node:test";
import assert from "node:assert/strict";
import { defaults, normalizeVisuals, response } from "./visualSettings.js";

test("stored visual settings are bounded and profiles are independent", () => {
  const s = normalizeVisuals({mode:"fluid",quality:"eco",profiles:{
    fluid:{color:"#445566",speed:900,glow:-10,sensitivity:NaN},
    orbit:{color:"url(bad)"}
  }});
  assert.equal(s.mode,"fluid");
  assert.equal(s.quality,"eco");
  assert.deepEqual(s.profiles.fluid,{...defaults,speed:200,glow:0,color:"#445566"});
  assert.deepEqual(s.profiles.orbit,defaults);
  assert.deepEqual(normalizeVisuals(s),s);
});

test("unknown modes use defaults and audio response stays normalized", () => {
  assert.equal(normalizeVisuals({mode:"other"}).mode,"orbit");
  assert.equal(response(.85,200),1);
  assert.equal(response(.8,0),0);
  assert.equal(response(.8,50),.4);
});
