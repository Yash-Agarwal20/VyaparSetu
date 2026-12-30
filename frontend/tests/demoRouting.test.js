import test from "node:test";
import assert from "node:assert/strict";
import { createApiRouting } from "../src/demoRouting.js";

const config = {
  mainBase: "https://production.example.test/api/",
  demoBase: "https://demo.example.test/api/",
  demoEmail: " DEMO@example.test ",
};

test("owner email routes only to main API", () => {
  const r = createApiRouting(config);
  assert.equal(r.getApiBaseForEmail("owner@example.test"), "https://production.example.test/api");
  assert.equal(r.isDemoSession("owner@example.test", r.main), false);
});

test("demo email matches case-insensitively and routes only to separate demo API", () => {
  const r = createApiRouting(config);
  assert.equal(r.getApiBaseForEmail(" demo@EXAMPLE.test "), "https://demo.example.test/api");
  assert.equal(r.getDemoApiBase(), "https://demo.example.test/api");
  assert.equal(r.isDemoSession("demo@example.test", r.getDemoApiBase()), true);
  assert.equal(r.isDemoSession("demo@example.test", r.main), false);
});

test("missing demo endpoint fails closed rather than falling back to main", () => {
  const r = createApiRouting({ ...config, demoBase: "" });
  assert.equal(r.demoConfigured, false);
  assert.throws(() => r.getDemoApiBase(), /not configured/);
  assert.throws(() => r.getApiBaseForEmail("demo@example.test"), /not configured/);
  assert.equal(r.getApiBaseForEmail("owner@example.test"), r.main);
});

test("an identical API endpoint cannot be selected as the demo", () => {
  const r = createApiRouting({ ...config, demoBase: config.mainBase });
  assert.equal(r.demoConfigured, false);
  assert.throws(() => r.getApiBaseForEmail("demo@example.test"), /not configured/);
});

test("missing demo email disables demo access", () => {
  const r = createApiRouting({ ...config, demoEmail: "" });
  assert.equal(r.demoConfigured, false);
  assert.throws(() => r.getDemoApiBase(), /not configured/);
});

test("session restoration allows only configured API bases and demo labels require matching email", () => {
  const r = createApiRouting(config);
  assert.equal(r.isKnownApiBase(r.main), true);
  assert.equal(r.isKnownApiBase(r.getDemoApiBase()), true);
  assert.equal(r.isKnownApiBase("https://unexpected.example.test/api"), false);
  assert.equal(r.isDemoSession("owner@example.test", r.getDemoApiBase()), false);
});
