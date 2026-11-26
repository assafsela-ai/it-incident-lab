import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

function read(path) {
  return readFile(new URL(path, import.meta.url), "utf8");
}

async function readJson(path) {
  return JSON.parse(await read(path));
}

const cases = await readJson("../docs/cases/index.json");

test("The public lab has distinct scenarios", () => {
  assert.ok(cases.length >= 2);
  assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);
});

for (const { id, name } of cases) {
  test(name + " has complete evidence links and a valid answer", async () => {
    const [incident, guide, solution] = await Promise.all([
      readJson("../docs/cases/" + id + ".json"),
      readJson("../docs/guides/" + id + ".json"),
      readJson("../docs/solutions/" + id + ".json"),
    ]);
    assert.equal(incident.id, id);
    assert.equal(incident.name, name);
    const ids = new Set(incident.evidence.map((entry) => entry.id));
    assert.equal(ids.size, incident.evidence.length);
    for (const kind of ["Metric", "Log", "Trace", "Change"]) {
      assert.ok(incident.evidence.some((entry) => entry.kind === kind), "Missing " + kind);
    }
    const refs = [
      incident.signalEvidence,
      incident.changeEvidence,
      ...incident.services.map(([, , ref]) => ref),
      ...guide.guide.flatMap(({ refs }) => refs),
      ...solution.refs,
    ];
    for (const ref of refs) assert.ok(ids.has(ref), "Unknown evidence " + ref);
    assert.ok(guide.hypotheses.some((option) => option.id === solution.answer));
    for (const option of guide.hypotheses) assert.ok(solution.feedback[option.id]);
    assert.equal(incident.timeline.length, 9);
    assert.ok(incident.timeline[incident.change]);
    assert.ok(incident.timeline.every(([, value]) => value >= 0 && value <= incident.max));
  });
}

test("Codex and Claude Code ship the same skill", async () => {
  const files = await Promise.all([".agents", ".claude"].map((folder) =>
    read("../" + folder + "/skills/incident-triage/SKILL.md")
  ));
  assert.equal(files[0], files[1]);
});
