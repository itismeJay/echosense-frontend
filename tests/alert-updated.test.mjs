import test from "node:test";
import assert from "node:assert/strict";
import { parseAlertResponse } from "../lib/alert-contract.ts";
import { applyAlertUpdated } from "../lib/alert-polling.ts";

const BASE = {
  id: 7,
  severity: "medium",
  confidence: 0.74,
  duration: 2.4,
  location: "Grade 6 - Rizal",
  status: "active",
  created_at: "2026-07-28T03:00:00Z",
};
const TERM = { term_id: 12, term: "example monitored phrase", language: "ceb", match_type: "phrase" };

const list = () => [parseAlertResponse(BASE), parseAlertResponse({ ...BASE, id: 8 })];

test("alert.updated replaces the matching alert in place (severity, terms)", () => {
  const before = list();
  const next = applyAlertUpdated(before, { ...BASE, severity: "high", confidence: 0.91, matched_terms: [TERM] });
  assert.ok(next);
  assert.equal(next.length, 2);
  assert.equal(next[0].id, 7);
  assert.equal(next[0].severity, "high");
  assert.equal(next[0].confidence, 0.91);
  assert.equal(next[0].matched_terms?.[0]?.term, TERM.term);
  assert.equal(next[1], before[1]);
  assert.equal(before[0].severity, "medium");
});

test("alert.updated accepts a payload wrapped as { alert }", () => {
  const next = applyAlertUpdated(list(), { alert: { ...BASE, severity: "low" } });
  assert.equal(next?.[0].severity, "low");
});

test("alert.updated ignores unknown alerts and invalid payloads", () => {
  assert.equal(applyAlertUpdated(list(), { ...BASE, id: 99 }), null);
  assert.equal(applyAlertUpdated(list(), { id: 7 }), null);
  assert.equal(applyAlertUpdated(list(), "nope"), null);
});
