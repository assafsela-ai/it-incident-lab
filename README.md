# IT Incident Lab

[Open the interactive demo](https://assafsela-ai.github.io/it-incident-lab/)

A free training lab for IT support staff, on-call engineers, and students. Investigate a service outage using simulated metrics, logs, traces, and change records. The demo runs in your browser without a sign-in or API key.

- **Checkout down:** Explain why only some payments fail after a rollout.
- **Search slowdown:** Find what makes search slow while request volume stays steady.

Click a chart sample or service to inspect evidence. The guided replay is prewritten and links to the source records. Pick a hypothesis and reveal the case answer to see how the evidence supports or weakens your choice.

## Use the skill

Clone the repository and start Codex or Claude Code from its root. Both tools get the same `incident-triage` skill and use the same case data as the browser.

```sh
git clone https://github.com/assafsela-ai/it-incident-lab.git
cd it-incident-lab
```

| Tool | Run in the chat | Project skill |
| --- | --- | --- |
| Codex | `$incident-triage Investigate docs/cases/checkout-down.json. Cite evidence IDs and suggest one check.` | [SKILL.md](.agents/skills/incident-triage/SKILL.md) |
| Claude Code | `/incident-triage Investigate docs/cases/checkout-down.json. Cite evidence IDs and suggest one check.` | [SKILL.md](.claude/skills/incident-triage/SKILL.md) |

For another repository, copy the whole `incident-triage` folder into that project's `.agents/skills/` (Codex) or `.claude/skills/` (Claude Code). Point the skill to the logs, metrics, traces, or change records you want it to review. The skill runs in your usual Codex or Claude Code session.

## Run the demo locally

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [http://localhost:8000](http://localhost:8000). The demo has no build step. The public site uses GitHub Pages with `main:/docs` as its source.

## Contribute a case

Add the case to `docs/cases/index.json`. Use an existing case as the template for a matching file in each of `docs/cases/`, `docs/guides/`, and `docs/solutions/`. Include at least one piece of evidence for each filter, three guided steps, and nine metric samples. Use made-up data and stable evidence IDs. Put the answer in the solution file so learners and agents can open the evidence without seeing it.

Run `node --test` to check that evidence links work and that both skill copies stay in sync.

[MIT license](LICENSE). Instrument Sans is distributed under its [SIL Open Font License](docs/font-license.txt).
