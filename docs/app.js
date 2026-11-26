const $ = (id) => document.getElementById(id);
const text = (id, value) => { $(id).textContent = value; };
const number = new Intl.NumberFormat("en-US");
const kinds = ["All", "Metric", "Log", "Trace", "Change"];
const state = { cases: [], case: null, guide: null, kind: "All", selected: null, sample: null, step: 0, request: 0 };

async function loadJson(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error("Unable to load " + path);
  return response.json();
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function button(label, onClick, className) {
  const control = element("button", label, className);
  control.type = "button";
  control.addEventListener("click", onClick);
  return control;
}

function pressed(control, value) {
  control.setAttribute("aria-pressed", String(value));
}

function renderCases() {
  $("case-buttons").replaceChildren(...state.cases.map(({ id, name, tag }) => {
    const control = button(undefined, () => selectCase(id));
    control.dataset.case = id;
    control.append(element("span", name), element("span", tag));
    pressed(control, id === state.case?.id);
    return control;
  }));
}

function renderPlot() {
  const incident = state.case;
  $("axis").replaceChildren(...incident.axis.map((label) => element("span", label)));
  $("plot").replaceChildren(...incident.timeline.map(([time, value], index) => {
    const isChange = index === incident.change;
    const label = time + ", " + number.format(value) + incident.unit + (isChange ? ", nearby change" : "");
    const sample = button(undefined, () => {
      state.sample = index;
      updatePlotSelection();
      openEvidence(isChange ? incident.changeEvidence : incident.signalEvidence);
    }, "sample" + (isChange ? " change" : "") + (value >= incident.max / 2 ? " high" : ""));
    sample.setAttribute("aria-label", label);
    sample.title = label;
    const bar = element("span", undefined, "sample-bar");
    bar.setAttribute("aria-hidden", "true");
    bar.style.setProperty("--height", (value / incident.max * 100) + "%");
    const stamp = element("time", time);
    stamp.dateTime = time;
    sample.append(bar, stamp);
    return sample;
  }));
  updatePlotSelection();
}

function updatePlotSelection() {
  [...$("plot").children].forEach((control, index) => pressed(control, index === state.sample));
  const [time, value] = state.case.timeline[state.sample];
  text("sample-value", time + " · " + number.format(value) + state.case.unit);
}

function renderServices() {
  const list = state.case.services.map(([name, status, ref]) => {
    const item = element("li");
    const control = button(undefined, () => openEvidence(ref, true));
    control.dataset.ref = ref;
    control.append(element("strong", name), element("span", status, status === "Degraded" ? "degraded" : ""));
    item.append(control);
    return item;
  });
  $("services").replaceChildren(...list);
}

function renderFilters() {
  const filters = kinds.map((kind) => {
    const control = button(kind === "All" ? "All" : kind + "s", () => {
      state.kind = kind;
      const visible = filteredEvidence();
      if (!visible.some(({ id }) => id === state.selected)) state.selected = visible[0].id;
      renderEvidence();
    });
    control.dataset.kind = kind;
    return control;
  });
  $("filters").replaceChildren(...filters);
}

function filteredEvidence() {
  return state.case.evidence.filter(({ kind }) => state.kind === "All" || state.kind === kind);
}

function renderEvidence() {
  const previousFocus = document.activeElement?.dataset.evidence;
  const visible = filteredEvidence();
  text("evidence-count", visible.length + (visible.length === 1 ? " SIGNAL" : " SIGNALS"));
  for (const filter of $("filters").children) pressed(filter, filter.dataset.kind === state.kind);
  $("evidence-list").replaceChildren(...visible.map(({ id, time, kind, title }) => {
    const listItem = element("li");
    const control = button(undefined, () => openEvidence(id, true));
    control.dataset.evidence = id;
    control.setAttribute("aria-controls", "inspector");
    pressed(control, id === state.selected);
    control.append(element("span", id + " · " + time + " · " + kind), element("strong", title));
    listItem.append(control);
    return listItem;
  }));
  for (const control of $("services").querySelectorAll("button")) pressed(control, control.dataset.ref === state.selected);
  const selected = state.case.evidence.find(({ id }) => id === state.selected);
  $("inspector").replaceChildren(
    element("h3", selected.id + " · " + selected.source), element("p", selected.summary), element("pre", selected.raw)
  );
  if (previousFocus) {
    const restored = [...$("evidence-list").querySelectorAll("button")].find((control) => control.dataset.evidence === previousFocus);
    restored?.focus({ preventScroll: true });
  }
}

function openEvidence(id, focus = false) {
  if (!filteredEvidence().some((item) => item.id === id)) state.kind = "All";
  state.selected = id;
  renderEvidence();
  if (focus) $("inspector").focus();
}

function references(ids) {
  const list = element("div", undefined, "refs");
  list.append(...ids.map((id) => {
    const control = button(id, () => openEvidence(id, true), "ref");
    control.setAttribute("aria-label", "Inspect evidence " + id);
    return control;
  }));
  return list;
}

function renderGuide() {
  const { guide } = state.guide;
  const step = guide[state.step];
  text("step-label", "STEP " + (state.step + 1) + " OF " + guide.length);
  $("replay-content").replaceChildren(element("h3", step.title), element("p", step.text), references(step.refs));
  $("previous-step").disabled = state.step === 0;
  $("next-step").disabled = state.step === guide.length - 1;
  if (document.activeElement?.id === "next-step" && $("next-step").disabled) $("previous-step").focus();
  if (document.activeElement?.id === "previous-step" && $("previous-step").disabled) $("next-step").focus();
}

function updateSolutionFeedback(solution) {
  const answer = $("hypotheses").querySelector("input:checked")?.value;
  text("assessment", answer === undefined ? "SCENARIO ANSWER" : answer === solution.answer ? "SUPPORTED BY THE EVIDENCE" : "REVIEW YOUR HYPOTHESIS");
  text("hypothesis-feedback", solution.feedback[answer] ?? "");
}

function showSolution(solution) {
  const assessment = element("p", undefined, "assessment");
  assessment.id = "assessment";
  const feedback = element("p");
  feedback.id = "hypothesis-feedback";
  feedback.setAttribute("role", "status");
  const next = element("p");
  next.append(element("strong", "Next check. "), solution.next);
  $("solution").replaceChildren(assessment, element("h3", solution.title), element("p", solution.explanation), feedback, next, references(solution.refs));
  $("solution").hidden = false;
  $("reveal").setAttribute("aria-expanded", "true");
  updateSolutionFeedback(solution);
  $("solution").focus();
}

async function reveal() {
  if (state.pending) return;
  if (state.solution) {
    const wasHidden = $("solution").hidden;
    $("solution").hidden = !wasHidden;
    $("reveal").setAttribute("aria-expanded", String(wasHidden));
    text("reveal", wasHidden ? "Hide the cause" : "Reveal the cause");
    if (wasHidden) $("solution").focus();
    return;
  }
  const request = state.request;
  $("reveal").disabled = true;
  text("solution-status", "Loading the solution…");
  try {
    const solution = await loadJson("./solutions/" + state.case.id + ".json");
    if (request !== state.request) return;
    state.solution = solution;
    text("reveal", "Hide the cause");
    text("solution-status", "");
    showSolution(solution);
  } catch {
    if (request === state.request) {
      text("solution-status", "The solution could not load. Try again.");
      $("reveal").disabled = false;
      $("reveal").focus();
    }
  } finally {
    if (request === state.request) $("reveal").disabled = false;
  }
}

function renderHypotheses() {
  $("hypotheses").replaceChildren(...state.guide.hypotheses.map(({ id, label }) => {
    const radio = element("input");
    radio.type = "radio";
    radio.name = "hypothesis";
    radio.value = id;
    radio.addEventListener("change", () => {
      if (state.solution) updateSolutionFeedback(state.solution);
    });
    const option = element("label");
    option.append(radio, label);
    return option;
  }));
  $("reveal").disabled = false;
  $("reveal").setAttribute("aria-expanded", "false");
  $("reveal").setAttribute("aria-controls", "solution");
  text("reveal", "Reveal the cause");
  text("solution-status", "");
  $("solution").hidden = true;
  $("solution").replaceChildren();
}

async function selectCase(id) {
  if (id === state.case?.id && !state.pending) return;
  const request = ++state.request;
  const origin = document.activeElement?.dataset.case;
  state.pending = true;
  $("reveal").disabled = true;
  $("lab").setAttribute("aria-busy", "true");
  try {
    const [incident, guide] = await Promise.all([
      loadJson("./cases/" + id + ".json"),
      loadJson("./guides/" + id + ".json"),
    ]);
    if (request !== state.request) return;
    state.case = incident;
    state.guide = guide;
    state.kind = "All";
    state.selected = incident.signalEvidence;
    state.sample = incident.timeline.findIndex(([, value]) => value === Math.max(...incident.timeline.map(([, reading]) => reading)));
    state.step = 0;
    state.solution = null;
    text("severity", incident.severity);
    text("case-title", incident.name);
    text("case-description", incident.description);
    text("signal-title", incident.signal);
    text("peak", incident.peak);
    text("baseline", incident.baseline);
    text("window", incident.window);
    renderCases();
    renderPlot();
    renderServices();
    renderEvidence();
    renderGuide();
    renderHypotheses();
    $("lab").hidden = false;
    $("loading").hidden = true;
    if (origin && document.activeElement === document.body) {
      [...$("case-buttons").children].find((control) => control.dataset.case === origin)?.focus();
    }
    $("case-title").classList.remove("enter");
    requestAnimationFrame(() => $("case-title").classList.add("enter"));
  } catch {
    if (request !== state.request) return;
    if (state.case) $("reveal").disabled = false;
    if (state.case && !state.solution) text("solution-status", "");
    showLoadError(id);
  } finally {
    if (request === state.request) {
      state.pending = false;
      $("lab").removeAttribute("aria-busy");
    }
  }
}

function showLoadError(id) {
  $("loading").hidden = false;
  const message = element("p", "That scenario could not load.");
  const retry = button("Try again", () => id ? selectCase(id) : start(), "secondary");
  $("loading").replaceChildren(message, retry);
}

async function start() {
  try {
    state.cases = await loadJson("./cases/index.json");
    await selectCase(state.cases[0].id);
  } catch {
    showLoadError();
  }
}

$("previous-step").addEventListener("click", () => { state.step -= 1; renderGuide(); });
$("next-step").addEventListener("click", () => { state.step += 1; renderGuide(); });
$("reveal").addEventListener("click", reveal);
renderFilters();
start();
