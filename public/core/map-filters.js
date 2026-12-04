/**
 * Shared Category Tabs (Olimpiade vs Topik), Jenjang (grade band), and Sumber
 * (competition source) filter controller for subject map screens (#mapScreen).
 */

export function gradeLabel(code) {
  if (code === "tk") return "TK";
  if (code === "sd-1") return "SD Kelas 1";
  if (code === "sd-1-2") return "SD Kelas 1–2";
  return String(code || "").toUpperCase();
}

export function getShardCategory(shard) {
  return shard?.category === "topic" ? "topic" : "olympiad";
}

export function resolveCategoryFromHash(rawHash, hasTopics) {
  return rawHash === "topic" && hasTopics ? "topic" : "olympiad";
}

const CATEGORY_TABS = [
  { id: "olympiad", label: "🏆 Olimpiade" },
  { id: "topic", label: "📚 Topik" }
];

export function createMapFilterController({
  tabContainer,
  gradeContainer,
  compContainer,
  onChange,
  onCategoryChange
} = {}) {
  let allShards = [];
  let activeCategory = "olympiad";
  let hasTopics = false;
  let activeGrade = "all";
  let activeComp = "all";
  let grades = ["all"];
  let comps = ["all"];

  function syncAvailableFilters() {
    const catShards = allShards.filter((s) => getShardCategory(s) === activeCategory);
    grades = ["all", ...new Set(catShards.map((s) => s.gradeBand).filter(Boolean))];
    comps =
      activeCategory === "olympiad"
        ? [
            "all",
            ...[
              ...new Set(
                catShards
                  .flatMap((s) => (Array.isArray(s.competitions) ? s.competitions : []))
                  .filter(Boolean)
              )
            ].sort()
          ]
        : ["all"];

    if (!grades.includes(activeGrade)) activeGrade = "all";
    if (activeCategory !== "olympiad" || !comps.includes(activeComp)) activeComp = "all";
  }

  function renderTabs() {
    if (!tabContainer) return;
    if (!hasTopics) {
      tabContainer.hidden = true;
      tabContainer.replaceChildren();
      return;
    }

    tabContainer.hidden = false;
    const frag = document.createDocumentFragment();
    CATEGORY_TABS.forEach((tab) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = activeCategory === tab.id;
      btn.className = `oa-cat-tab${isSelected ? " active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(isSelected));
      btn.textContent = tab.label;
      btn.addEventListener("click", () => {
        if (activeCategory === tab.id) return;
        setActiveCategory(tab.id);
      });
      frag.appendChild(btn);
    });
    tabContainer.replaceChildren(frag);
  }

  function renderGroup(container, labelText, values, activeValue, formatLabel, onSelect) {
    if (!container) return;
    const frag = document.createDocumentFragment();
    const label = document.createElement("span");
    label.className = "oa-filter-label";
    label.textContent = labelText;
    frag.appendChild(label);

    values.forEach((value) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isActive = activeValue === value;
      btn.className = `oa-gh${isActive ? " active" : ""}`;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.textContent = value === "all" ? "Semua" : formatLabel(value);
      btn.addEventListener("click", () => {
        onSelect(value);
        render();
        onChange?.();
      });
      frag.appendChild(btn);
    });

    container.replaceChildren(frag);
  }

  function render() {
    renderTabs();
    renderGroup(gradeContainer, "Jenjang:", grades, activeGrade, gradeLabel, (value) => {
      activeGrade = value;
    });
    if (compContainer) {
      if (activeCategory === "topic") {
        compContainer.hidden = true;
        compContainer.replaceChildren();
      } else {
        compContainer.hidden = false;
        renderGroup(compContainer, "Sumber:", comps, activeComp, (value) => value, (value) => {
          activeComp = value;
        });
      }
    }
  }

  function setShards(shards) {
    allShards = Array.isArray(shards) ? shards : [];
    hasTopics = allShards.some((s) => getShardCategory(s) === "topic");
    if (!hasTopics) activeCategory = "olympiad";
    syncAvailableFilters();
  }

  function setActiveCategory(category, { silent = false } = {}) {
    activeCategory = resolveCategoryFromHash(category, hasTopics);
    syncAvailableFilters();
    if (!silent) {
      render();
      onCategoryChange?.(activeCategory);
      onChange?.();
    }
  }

  function filter(shards) {
    const list = Array.isArray(shards) ? shards : [];
    return list.filter((s) => {
      if (getShardCategory(s) !== activeCategory) return false;
      if (activeGrade !== "all" && s.gradeBand !== activeGrade) return false;
      if (activeCategory === "olympiad" && activeComp !== "all") {
        const listComps = Array.isArray(s.competitions) ? s.competitions : [];
        if (!listComps.includes(activeComp)) return false;
      }
      return true;
    });
  }

  function isFiltered() {
    return activeGrade !== "all" || (activeCategory === "olympiad" && activeComp !== "all");
  }

  function reset() {
    activeGrade = "all";
    activeComp = "all";
    render();
    onChange?.();
  }

  return {
    setShards,
    setActiveCategory,
    getActiveCategory: () => activeCategory,
    hasTopics: () => hasTopics,
    render,
    filter,
    isFiltered,
    reset
  };
}

export function renderEmptyFilterState(grid, { onReset } = {}) {
  if (!grid) return;
  const box = document.createElement("div");
  box.className = "oa-map-empty";

  const msg = document.createElement("p");
  msg.textContent = "Belum ada paket soal yang cocok dengan filter ini.";
  box.appendChild(msg);

  if (typeof onReset === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "oa-gh";
    btn.textContent = "Reset Filter";
    btn.addEventListener("click", () => onReset());
    box.appendChild(btn);
  }

  grid.replaceChildren(box);
}
