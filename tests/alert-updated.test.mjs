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

test("incident update fields parse and drive the detail view", async () => {
  const { incidentUpdate, occurrenceLabel, visibleSupportingEvidence, wordsHeard } = await import("../lib/alert-presentation.ts");
  const first = parseAlertResponse(BASE);
  assert.equal(incidentUpdate(first), null);
  assert.deepEqual(visibleSupportingEvidence(first, ["semantic_repeated:false"]), ["semantic_repeated:false"]);

  const terms = Array.from({ length: 14 }, (_, i) => ({ ...TERM, term_id: i + 1, term: `word ${i}` }));
  const updated = parseAlertResponse({
    ...BASE,
    matched_terms: terms,
    occurrence_count: 3,
    update_reason: "More words heard",
    updated_at: "2026-07-28T03:02:00Z",
  });
  assert.deepEqual(incidentUpdate(updated), { count: 3, reason: "More words heard", updatedAt: "2026-07-28T03:02:00Z" });
  assert.equal(occurrenceLabel(3), "Heard 3 times");
  assert.equal(occurrenceLabel(1), "Heard once");
  assert.deepEqual(visibleSupportingEvidence(updated, ["semantic_repeated:false", "loudness:loud"]), ["loudness:loud"]);
  assert.equal(wordsHeard(updated, Infinity).length, 14);

  const bad = parseAlertResponse({ ...BASE, occurrence_count: 0, update_reason: "  ", updated_at: null });
  assert.equal(bad.occurrence_count, null);
  assert.equal(bad.update_reason, null);
  assert.equal(incidentUpdate(bad), null);
});
