(() => {
  const rootEl = document.getElementById("research-network-app");
  if (!rootEl || typeof d3 === "undefined") {
    return;
  }

  const dataUrl = rootEl.dataset.jsonUrl || "/assets/json/research_network.json";

  const svg = d3.select("#rn-svg");
  const searchInput = document.getElementById("rn-search");
  const clearSearchBtn = document.getElementById("rn-clear-search");
  const matchCountEl = document.getElementById("rn-match-count");
  const focusMatchesBtn = document.getElementById("rn-focus-matches");
  const resetViewBtn = document.getElementById("rn-reset-view");
  const zoomInBtn = document.getElementById("rn-zoom-in");
  const zoomOutBtn = document.getElementById("rn-zoom-out");
  const reheatBtn = document.getElementById("rn-reheat");
  const fullscreenBtn = document.getElementById("rn-fullscreen");
  const toggleGroupHulls = document.getElementById("rn-toggle-group-hulls");
  const toggleCurrentOnly = document.getElementById("rn-toggle-current-only");
  const toggleAllLabels = document.getElementById("rn-toggle-all-labels");
  const tooltipEl = document.getElementById("rn-tooltip");
  const detailEl = document.getElementById("rn-detail");
  const groupPillsEl = document.getElementById("rn-group-pills");
  const groupByButtons = Array.from(document.querySelectorAll("[data-rn-groupby]"));
  const typeButtons = Array.from(document.querySelectorAll("[data-rn-type]"));

  const TYPE_ORDER = ["topic", "project", "article", "book", "idea", "person"];

  const TYPE_META = {
    topic: { label: "Topic", plural: "Topics", color: "#0284c7" },
    project: { label: "Project", plural: "Projects", color: "#059669" },
    article: { label: "Article", plural: "Articles", color: "#64748b" },
    book: { label: "Books/Tech", plural: "Books/Tech", color: "#e11d48" },
    idea: { label: "Idea", plural: "Ideas", color: "#d97706" },
    person: { label: "Person", plural: "People", color: "#7c3aed" },
  };

  const state = {
    nodes: [],
    links: [],
    themes: [],
    fundamentals: [],
    topics: [],
    themeMap: new Map(),
    fundamentalMap: new Map(),
    topicMap: new Map(),
    nodeMap: new Map(),
    neighbors: new Map(),
    enabledTypes: new Set(TYPE_ORDER),
    groupBy: "themes",
    activeGroup: "all",
    searchQuery: "",
    selectedId: null,
    hoveredId: null,
    showGroupHulls: true,
    currentPeopleOnly: false,
    showAllLabels: false,
    zoomK: 1,
  };

  let width = 1000;
  let height = 680;
  let simulation = null;

  const gZoom = svg.append("g").attr("class", "rn-zoom-layer");
  const gGroupHulls = gZoom.append("g").attr("class", "rn-group-hulls");
  const gTopicHoverHull = gZoom.append("g").attr("class", "rn-topic-hover-hull");
  const gLinks = gZoom.append("g").attr("class", "rn-links");
  const gNodes = gZoom.append("g").attr("class", "rn-nodes");
  const gLabels = gZoom.append("g").attr("class", "rn-labels");
  const gHullLabels = gZoom.append("g").attr("class", "rn-hull-labels");

  const trianglePath = d3.symbol().type(d3.symbolTriangle).size(125)();
  const diamondPath = d3.symbol().type(d3.symbolDiamond).size(205)();
  const diamondHaloPath = d3.symbol().type(d3.symbolDiamond).size(350)();
  const heartPath =
    "M0,6.6 C-1.4,5.3 -7.6,0.9 -7.6,-3.1 C-7.6,-5.7 -5.5,-7.5 -3.1,-7.5 C-1.6,-7.5 -0.4,-6.7 0,-5.5 C0.4,-6.7 1.6,-7.5 3.1,-7.5 C5.5,-7.5 7.6,-5.7 7.6,-3.1 C7.6,0.9 1.4,5.3 0,6.6 Z";

  const zoomBehavior = d3
    .zoom()
    .scaleExtent([0.25, 4.5])
    .on("zoom", (event) => {
      gZoom.attr("transform", event.transform);
      state.zoomK = event.transform.k;
      applyLabelScaleAndVisibility();
    });

  svg.call(zoomBehavior).on("dblclick.zoom", null);

  svg.on("click", (event) => {
    if (event.target === svg.node()) {
      state.selectedId = null;
      renderSidebar();
      updateHighlight();
    }
  });

  function activeGroupsList() {
    if (state.groupBy === "fundamentals") return state.fundamentals;
    if (state.groupBy === "topics") return state.topics;
    return state.themes;
  }

  function nodeGroups(d) {
    if (state.groupBy === "fundamentals") return d.fundamentals || [];
    if (state.groupBy === "topics") return d.topics || [];
    return d.themes || [];
  }

  function nodeColor(d) {
    return TYPE_META[d.type]?.color || "#64748b";
  }

  function nodeRadius(d) {
    switch (d.type) {
      case "topic":
        return 13;
      case "project":
        return 10;
      case "idea":
        return 10.5;
      case "book":
        return 8.5;
      case "person":
        return 8;
      case "article":
      default:
        return 7.5;
    }
  }

  function hexagonPath(r) {
    const pts = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return `M${pts.map((p) => p.join(",")).join("L")}Z`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildSearchHaystack(d) {
    const parts = [
      d.label,
      d.subtitle,
      d.summary,
      d.authors,
      d.year,
      d.status,
      d.level,
      ...(d.themes || []),
      ...(d.topics || []),
      ...(d.fundamentals || []),
      ...(d.keywords || []),
    ];
    return parts.filter(Boolean).join(" ").toLowerCase();
  }

  function isNodeVisible(d) {
    if (!state.enabledTypes.has(d.type)) return false;
    if (state.currentPeopleOnly && d.type === "person" && d.status !== "current") return false;
    if (state.activeGroup !== "all") {
      return nodeGroups(d).includes(state.activeGroup);
    }
    return true;
  }

  function computeAnchors(w, h) {
    const cx = w / 2;
    const cy = h / 2;
    const groups = activeGroupsList();
    const scaleFactor = groups.length > 8 ? 0.39 : groups.length > 3 ? 0.34 : 0.31;
    const rx = Math.min(w, h) * scaleFactor;
    const ry = Math.min(w, h) * (scaleFactor - 0.03);
    const anchors = { center: { x: cx, y: cy } };

    groups.forEach((grp, idx) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * idx) / Math.max(groups.length, 1);
      anchors[grp.id] = {
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      };
    });
    return anchors;
  }

  function groupTargetPoint(d, anchors) {
    const groups = nodeGroups(d).filter((gid) => Boolean(anchors[gid]));
    if (groups.length === 0) return anchors.center;
    let sx = 0;
    let sy = 0;
    for (const gid of groups) {
      sx += anchors[gid].x;
      sy += anchors[gid].y;
    }
    return { x: sx / groups.length, y: sy / groups.length };
  }

  function paddedHullPoints(points, pad) {
    const expanded = [];
    const steps = 8;
    for (const [px, py] of points) {
      for (let i = 0; i < steps; i += 1) {
        const a = (2 * Math.PI * i) / steps;
        expanded.push([px + pad * Math.cos(a), py + pad * Math.sin(a)]);
      }
    }
    return d3.polygonHull(expanded);
  }

  const hullLine = d3
    .line()
    .x((d) => d[0])
    .y((d) => d[1])
    .curve(d3.curveCatmullRomClosed.alpha(0.55));

  function updateHulls(visibleNodes) {
    const groupShapes = [];
    if (state.showGroupHulls) {
      const pad = state.groupBy === "topics" ? 24 : 36;
      for (const grp of activeGroupsList()) {
        if (state.activeGroup !== "all" && state.activeGroup !== grp.id) continue;
        const pts = visibleNodes.filter((n) => nodeGroups(n).includes(grp.id) && Number.isFinite(n.x) && Number.isFinite(n.y)).map((n) => [n.x, n.y]);
        if (pts.length === 0) continue;
        const hull = paddedHullPoints(pts, pad);
        if (!hull) continue;

        let minY = Infinity;
        let topXSum = 0;
        let topCount = 0;
        for (const [, hy] of hull) {
          if (hy < minY) minY = hy;
        }
        for (const [hx, hy] of hull) {
          if (hy <= minY + 18) {
            topXSum += hx;
            topCount += 1;
          }
        }
        groupShapes.push({
          id: grp.id,
          label: grp.label.toUpperCase(),
          color: grp.color,
          fill: grp.fill || "rgba(100,116,139,0.09)",
          stroke: grp.stroke || grp.color,
          path: hullLine(hull),
          labelX: topCount > 0 ? topXSum / topCount : d3.mean(hull, (p) => p[0]),
          labelY: minY - 10,
        });
      }
    }

    const groupPaths = gGroupHulls.selectAll("path.rn-group-hull").data(groupShapes, (d) => `${state.groupBy}:${d.id}`);
    groupPaths
      .join(
        (enter) => enter.append("path").attr("class", "rn-group-hull"),
        (update) => update,
        (exit) => exit.remove()
      )
      .attr("d", (d) => d.path)
      .attr("fill", (d) => d.fill)
      .attr("stroke", (d) => d.stroke);

    const hullLabels = gHullLabels.selectAll("g.rn-hull-label").data(groupShapes, (d) => `${state.groupBy}:${d.id}`);
    const hullLabelsEnter = hullLabels
      .enter()
      .append("g")
      .attr("class", "rn-hull-label")
      .style("cursor", "pointer")
      .on("click", (_, d) => {
        setGroupFilter(state.activeGroup === d.id ? "all" : d.id);
      });
    hullLabelsEnter.append("rect").attr("rx", 10).attr("ry", 10);
    hullLabelsEnter.append("text").attr("text-anchor", "middle").attr("dominant-baseline", "central");

    hullLabels.exit().remove();

    const invHullScale = 1 / Math.max(0.75, Math.min(state.zoomK, 2.5));
    const mergedHullLabels = hullLabelsEnter.merge(hullLabels);
    mergedHullLabels.attr("transform", (d) => `translate(${d.labelX}, ${d.labelY}) scale(${invHullScale})`);
    mergedHullLabels.each(function (d) {
      const g = d3.select(this);
      const text = g.select("text").text(d.label).attr("fill", d.color);
      const bbox = text.node().getBBox();
      g.select("rect")
        .attr("x", bbox.x - 10)
        .attr("y", bbox.y - 4)
        .attr("width", bbox.width + 20)
        .attr("height", bbox.height + 8)
        .attr("stroke", d.stroke);
    });

    updateTopicHoverHull();
  }

  function updateTopicHoverHull() {
    const focusId = state.hoveredId || state.selectedId;
    const focusNode = focusId ? state.nodeMap.get(focusId) : null;
    if (!focusNode || focusNode.type !== "topic" || state.groupBy === "topics") {
      gTopicHoverHull.selectAll("path").remove();
      return;
    }

    const visibleMap = new Map(visibleNodes.map((n) => [n.id, n]));
    const pts = [[focusNode.x, focusNode.y]];
    const nbrs = state.neighbors.get(focusNode.id) || new Set();
    nbrs.forEach((nid) => {
      const nb = visibleMap.get(nid);
      if (nb && Number.isFinite(nb.x) && Number.isFinite(nb.y)) {
        pts.push([nb.x, nb.y]);
      }
    });

    if (pts.length < 2) {
      gTopicHoverHull.selectAll("path").remove();
      return;
    }

    const hull = paddedHullPoints(pts, 20);
    if (!hull) return;

    gTopicHoverHull
      .selectAll("path.rn-topic-focus-hull")
      .data([hullLine(hull)])
      .join("path")
      .attr("class", "rn-topic-focus-hull")
      .attr("d", (d) => d);
  }

  let visibleNodes = [];
  let visibleLinks = [];
  let matchedIds = new Set();
  let neighborhoodIds = new Set();

  function recomputeSearchMatches() {
    const q = state.searchQuery.trim().toLowerCase();
    matchedIds = new Set();
    neighborhoodIds = new Set();

    if (!q) {
      matchCountEl.textContent = `${visibleNodes.length} nodes`;
      focusMatchesBtn.disabled = true;
      return;
    }

    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    for (const node of visibleNodes) {
      if (node._haystack.includes(q)) {
        matchedIds.add(node.id);
        neighborhoodIds.add(node.id);
        const nbrs = state.neighbors.get(node.id);
        if (nbrs) {
          nbrs.forEach((nid) => {
            if (visibleSet.has(nid)) neighborhoodIds.add(nid);
          });
        }
      }
    }

    matchCountEl.textContent = `${matchedIds.size} match${matchedIds.size === 1 ? "" : "es"}`;
    focusMatchesBtn.disabled = matchedIds.size === 0;
  }

  function applyLabelScaleAndVisibility() {
    const focusId = state.hoveredId || state.selectedId;
    const focusNbrs = focusId ? state.neighbors.get(focusId) || new Set() : null;
    const hasSearch = state.searchQuery.trim().length > 0;

    // Keep labels at an approximately fixed on-screen size as the user zooms in
    const invScale = 1 / Math.max(0.75, state.zoomK);

    gLabels
      .selectAll("text.rn-node-label")
      .style("font-size", (d) => {
        const base = d.type === "topic" ? 11.5 : 10.5;
        return `${(base * invScale).toFixed(2)}px`;
      })
      .style("stroke-width", `${(3.5 * invScale).toFixed(2)}px`)
      .attr("dy", (d) => -(nodeRadius(d) + 5 * invScale))
      .style("display", (d) => {
        if (d.type === "topic" && state.groupBy !== "topics") return null;
        if (state.showAllLabels) return null;
        if (focusId && (d.id === focusId || (focusNbrs && focusNbrs.has(d.id)))) return null;
        if (hasSearch && matchedIds.has(d.id)) {
          if (matchedIds.size <= 18 || state.zoomK >= 1.2) return null;
        }
        if (d.type === "idea" && state.zoomK >= 1.05) return null;
        if ((d.type === "project" || d.type === "person" || d.type === "book") && state.zoomK >= 1.45) return null;
        if (d.type === "article" && state.zoomK >= 2.0) return null;
        return "none";
      });

    // Keep outline labels fixed-size too
    const invHullScale = 1 / Math.max(0.75, Math.min(state.zoomK, 2.5));
    gHullLabels.selectAll("g.rn-hull-label").attr("transform", (d) => `translate(${d.labelX}, ${d.labelY}) scale(${invHullScale})`);
  }

  function updateHighlight() {
    recomputeSearchMatches();
    const hasSearch = state.searchQuery.trim().length > 0;
    const focusId = state.hoveredId || state.selectedId;
    const focusNbrs = focusId ? state.neighbors.get(focusId) || new Set() : null;

    gNodes.selectAll("g.rn-node").each(function (d) {
      const el = d3.select(this);
      let opacity = 1;
      let isMatched = false;

      if (hasSearch) {
        if (matchedIds.has(d.id)) {
          opacity = 1;
          isMatched = true;
        } else if (neighborhoodIds.has(d.id)) {
          opacity = 0.85;
        } else {
          opacity = 0.11;
        }
      }

      if (focusId) {
        if (d.id === focusId) {
          opacity = 1;
          isMatched = true;
        } else if (focusNbrs && focusNbrs.has(d.id)) {
          opacity = Math.max(opacity, 0.92);
        } else if (!hasSearch) {
          opacity = 0.14;
        }
      }

      el.style("opacity", opacity);
      el.classed("is-highlighted", isMatched || d.id === state.selectedId);
    });

    gLinks.selectAll("line.rn-link").each(function (l) {
      const sid = typeof l.source === "object" ? l.source.id : l.source;
      const tid = typeof l.target === "object" ? l.target.id : l.target;
      let opacity = 0.28;
      let active = false;

      if (hasSearch) {
        if (matchedIds.has(sid) || matchedIds.has(tid)) {
          opacity = 0.72;
          active = true;
        } else {
          opacity = 0.04;
        }
      }

      if (focusId) {
        if (sid === focusId || tid === focusId) {
          opacity = 0.88;
          active = true;
        } else if (!hasSearch) {
          opacity = 0.05;
        }
      }

      d3.select(this).style("stroke-opacity", opacity).classed("is-active", active);
    });

    gLabels.selectAll("text.rn-node-label").style("opacity", (d) => {
      if (hasSearch && !neighborhoodIds.has(d.id)) return 0.12;
      if (focusId && d.id !== focusId && !(focusNbrs && focusNbrs.has(d.id)) && !hasSearch) return 0.15;
      return 1;
    });

    gGroupHulls.selectAll("path.rn-group-hull").style("opacity", (hull) => {
      if (!hasSearch && !focusId) return 1;
      const activeIds = focusId ? new Set([focusId, ...(focusNbrs || [])]) : neighborhoodIds;
      const hasAny = visibleNodes.some((n) => nodeGroups(n).includes(hull.id) && activeIds.has(n.id));
      return hasAny ? 1 : 0.2;
    });

    updateTopicHoverHull();
    applyLabelScaleAndVisibility();
  }

  function renderSearchResultsList() {
    const q = state.searchQuery.trim();
    const matchedNodes = visibleNodes.filter((n) => matchedIds.has(n.id));

    if (matchedNodes.length === 0) {
      detailEl.innerHTML = `
        <div class="rn-detail-empty">
          <h3>No matches for &ldquo;${escapeHtml(q)}&rdquo;</h3>
          <p>Try another keyword, person name, topic, or clear one of the active filters.</p>
        </div>
      `;
      return;
    }

    const grouped = new Map();
    for (const kind of TYPE_ORDER) {
      grouped.set(kind, []);
    }
    for (const n of matchedNodes) {
      if (!grouped.has(n.type)) grouped.set(n.type, []);
      grouped.get(n.type).push(n);
    }

    let groupsHtml = "";
    grouped.forEach((items, kind) => {
      if (!items || items.length === 0) return;
      items.sort((a, b) => String(b.year || "").localeCompare(String(a.year || "")) || a.label.localeCompare(b.label));
      const meta = TYPE_META[kind] || { plural: kind, color: "#64748b" };
      const listHtml = items
        .map(
          (item) => `
          <li>
            <button type="button" class="rn-result-item" data-node-id="${escapeHtml(item.id)}">
              <span class="rn-result-title">${escapeHtml(item.label)}</span>
              ${item.year ? `<span class="rn-result-year">${escapeHtml(item.year)}</span>` : ""}
            </button>
          </li>
        `
        )
        .join("");

      groupsHtml += `
        <div class="rn-conn-group">
          <h4><span class="rn-dot" style="background:${meta.color}"></span> ${escapeHtml(meta.plural)} (${items.length})</h4>
          <ul>${listHtml}</ul>
        </div>
      `;
    });

    detailEl.innerHTML = `
      <div class="rn-detail-card">
        <div class="rn-detail-header">
          <span class="rn-meta-status">${matchedNodes.length} match${matchedNodes.length === 1 ? "" : "es"}</span>
          <span class="rn-detail-sub" style="margin:0;">for &ldquo;${escapeHtml(q)}&rdquo;</span>
        </div>
        <p class="rn-detail-summary" style="margin-top:0.45rem;">
          Click any item below to highlight and zoom to it on the map.
        </p>
        <div class="rn-search-results">${groupsHtml}</div>
      </div>
    `;

    detailEl.querySelectorAll("[data-node-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = state.nodeMap.get(btn.dataset.nodeId);
        if (target) focusNode(target);
      });
    });
  }

  function renderDetailCard(node) {
    const nbrIds = Array.from(state.neighbors.get(node.id) || []);
    const connected = nbrIds
      .map((id) => state.nodeMap.get(id))
      .filter(Boolean)
      .sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.label.localeCompare(b.label));

    const grouped = new Map();
    for (const c of connected) {
      if (!grouped.has(c.type)) grouped.set(c.type, []);
      grouped.get(c.type).push(c);
    }

    const tagChips = [
      ...(node.themes || []).map(
        (t) =>
          `<button type="button" class="rn-chip rn-chip-theme" style="border-color:${escapeHtml(state.themeMap.get(t)?.color || "")}" data-query="${escapeHtml(state.themeMap.get(t)?.label || t)}">${escapeHtml(state.themeMap.get(t)?.label || t)}</button>`
      ),
      ...(node.topics || []).map(
        (t) =>
          `<button type="button" class="rn-chip" data-query="${escapeHtml(state.topicMap.get(t)?.label || t.replace(/-/g, " "))}">${escapeHtml(state.topicMap.get(t)?.label || t.replace(/-/g, " "))}</button>`
      ),
      ...(node.fundamentals || []).map(
        (f) =>
          `<button type="button" class="rn-chip rn-chip-fund" style="border-color:${escapeHtml(state.fundamentalMap.get(f)?.color || "")}" data-query="${escapeHtml(state.fundamentalMap.get(f)?.label || f)}">${escapeHtml(state.fundamentalMap.get(f)?.label || f)}</button>`
      ),
    ].join("");

    let connectionsHtml = "";
    grouped.forEach((items, kind) => {
      const kindLabel = TYPE_META[kind]?.plural || kind;
      const listHtml = items
        .map((item) => `<li><button type="button" class="rn-conn-link" data-node-id="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button></li>`)
        .join("");
      connectionsHtml += `
        <div class="rn-conn-group">
          <h4>${escapeHtml(kindLabel)} (${items.length})</h4>
          <ul>${listHtml}</ul>
        </div>
      `;
    });

    const linkAction = node.url
      ? `<a class="rn-external-btn" href="${escapeHtml(node.url)}"${node.url.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>Open source page &rarr;</a>`
      : "";

    const backToSearchBtn =
      state.searchQuery.trim().length > 0
        ? `<button type="button" id="rn-back-to-results" class="rn-back-btn">&larr; Back to search results (${matchedIds.size})</button>`
        : "";

    detailEl.innerHTML = `
      <div class="rn-detail-card">
        ${backToSearchBtn}
        <div class="rn-detail-header">
          <span class="rn-type-pill" style="background:${nodeColor(node)}">${escapeHtml(TYPE_META[node.type]?.label || node.type)}</span>
          ${node.year ? `<span class="rn-meta-year">${escapeHtml(node.year)}</span>` : ""}
          ${node.status ? `<span class="rn-meta-status">${escapeHtml(node.status)}</span>` : ""}
        </div>
        <h3>${escapeHtml(node.label)}</h3>
        ${node.subtitle ? `<p class="rn-detail-sub">${escapeHtml(node.subtitle)}</p>` : ""}
        ${node.authors ? `<p class="rn-detail-authors">${escapeHtml(node.authors)}</p>` : ""}
        ${node.summary ? `<p class="rn-detail-summary">${escapeHtml(node.summary)}</p>` : ""}
        ${tagChips ? `<div class="rn-detail-tags">${tagChips}</div>` : ""}
        ${linkAction}
        <div class="rn-detail-connections">${connectionsHtml || "<p>No visible connections.</p>"}</div>
      </div>
    `;

    const backBtn = document.getElementById("rn-back-to-results");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        state.selectedId = null;
        renderSidebar();
        updateHighlight();
      });
    }

    detailEl.querySelectorAll("[data-node-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = state.nodeMap.get(btn.dataset.nodeId);
        if (target) focusNode(target);
      });
    });

    detailEl.querySelectorAll("[data-query]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedId = null;
        searchInput.value = btn.dataset.query;
        state.searchQuery = btn.dataset.query;
        clearSearchBtn.hidden = false;
        updateHighlight();
        renderSidebar();
      });
    });
  }

  function renderSidebar() {
    if (state.selectedId) {
      const selected = state.nodeMap.get(state.selectedId);
      if (selected) {
        renderDetailCard(selected);
        return;
      }
    }

    if (state.searchQuery.trim().length > 0) {
      renderSearchResultsList();
      return;
    }

    detailEl.innerHTML = `
      <div class="rn-detail-empty">
        <h3>Explore the Research Map</h3>
        <p>
          Switch between <strong>Themes</strong>, <strong>Fundamentals</strong>, and <strong>Topics</strong>
          to reorganize the network. Multi-group items sit in overlap zones. Search to list all
          matching items by category here, or click any node to inspect its connections.
        </p>
        <div class="rn-stats-summary">
          <span><strong>${visibleNodes.length}</strong> visible nodes</span>
          <span><strong>${visibleLinks.length}</strong> visible connections</span>
        </div>
      </div>
    `;
  }

  function focusNode(node) {
    state.selectedId = node.id;
    updateHighlight();
    renderSidebar();
    if (Number.isFinite(node.x) && Number.isFinite(node.y)) {
      const targetScale = Math.max(state.zoomK, 1.65);
      const transform = d3.zoomIdentity.translate(width / 2 - node.x * targetScale, height / 2 - node.y * targetScale).scale(targetScale);
      svg.transition().duration(450).call(zoomBehavior.transform, transform);
    }
  }

  function fitNodes(nodeList) {
    const pts = nodeList.filter((n) => Number.isFinite(n.x) && Number.isFinite(n.y));
    if (pts.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of pts) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    const pad = 75;
    const bw = Math.max(maxX - minX + pad * 2, 180);
    const bh = Math.max(maxY - minY + pad * 2, 180);
    const scale = Math.min(2.2, Math.max(0.38, Math.min(width / bw, height / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const transform = d3.zoomIdentity.translate(width / 2 - cx * scale, height / 2 - cy * scale).scale(scale);
    svg.transition().duration(500).call(zoomBehavior.transform, transform);
  }

  function renderGroupPills() {
    const labelMap = {
      themes: "Themes:",
      fundamentals: "Fundamentals:",
      topics: "Topics:",
    };
    const list = activeGroupsList();
    let html = `<span class="rn-group-label">${labelMap[state.groupBy] || "Group:"}</span>`;
    html += `<button type="button" class="rn-pill ${state.activeGroup === "all" ? "active" : ""}" data-rn-group="all">All</button>`;
    for (const item of list) {
      const isActive = state.activeGroup === item.id ? "active" : "";
      html += `
        <button type="button" class="rn-pill ${isActive}" data-rn-group="${escapeHtml(item.id)}" style="--rn-pill-color: ${escapeHtml(item.color)};">
          <span class="rn-dot" style="background: ${escapeHtml(item.color)};"></span>${escapeHtml(item.label)}
        </button>
      `;
    }
    groupPillsEl.innerHTML = html;
    groupPillsEl.querySelectorAll("[data-rn-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setGroupFilter(btn.dataset.rnGroup);
      });
    });
  }

  function rebuildGraph() {
    const box = svg.node().getBoundingClientRect();
    width = Math.max(box.width || 900, 320);
    height = Math.max(box.height || 660, 440);

    visibleNodes = state.nodes.filter(isNodeVisible);
    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    visibleLinks = state.links.filter((l) => {
      const sid = typeof l.source === "object" ? l.source.id : l.source;
      const tid = typeof l.target === "object" ? l.target.id : l.target;
      return visibleSet.has(sid) && visibleSet.has(tid);
    });

    const anchors = computeAnchors(width, height);

    if (simulation) simulation.stop();

    simulation = d3
      .forceSimulation(visibleNodes)
      .force(
        "link",
        d3
          .forceLink(visibleLinks)
          .id((d) => d.id)
          .distance((l) => (l.kind === "has-topic" ? 56 : 68))
          .strength((l) => (l.kind === "has-topic" ? 0.36 : 0.18))
      )
      .force(
        "charge",
        d3.forceManyBody().strength((d) => {
          if (d.type === "topic") return -240;
          if (d.type === "project" || d.type === "idea" || d.type === "book") return -105;
          return -75;
        })
      )
      .force(
        "collide",
        d3.forceCollide().radius((d) => nodeRadius(d) + (d.type === "topic" ? 16 : 6))
      )
      .force(
        "x",
        d3.forceX((d) => groupTargetPoint(d, anchors).x).strength((d) => (nodeGroups(d).length > 0 ? 0.22 : 0.08))
      )
      .force(
        "y",
        d3.forceY((d) => groupTargetPoint(d, anchors).y).strength((d) => (nodeGroups(d).length > 0 ? 0.22 : 0.08))
      );

    // Links
    const linkSel = gLinks
      .selectAll("line.rn-link")
      .data(
        visibleLinks,
        (l) => `${typeof l.source === "object" ? l.source.id : l.source}->${typeof l.target === "object" ? l.target.id : l.target}:${l.kind}`
      )
      .join(
        (enter) => enter.append("line").attr("class", (l) => `rn-link rn-link-${l.kind}`),
        (update) => update,
        (exit) => exit.remove()
      );

    // Nodes (distinct shapes & distinct colors per node type)
    const nodeSel = gNodes
      .selectAll("g.rn-node")
      .data(visibleNodes, (d) => d.id)
      .join(
        (enter) => {
          const g = enter.append("g").attr("class", (d) => `rn-node rn-node-${d.type}`);
          g.each(function (d) {
            const sel = d3.select(this);
            const r = nodeRadius(d);
            const color = nodeColor(d);

            if (d.type === "project") {
              sel.append("path").attr("class", "rn-shape").attr("d", hexagonPath(r)).attr("fill", color);
            } else if (d.type === "article") {
              sel.append("path").attr("class", "rn-shape").attr("d", trianglePath).attr("fill", color);
            } else if (d.type === "book") {
              sel.append("path").attr("class", "rn-shape").attr("d", heartPath).attr("fill", color);
            } else if (d.type === "idea") {
              sel.append("path").attr("class", "rn-idea-halo").attr("d", diamondHaloPath).attr("stroke", color);
              sel.append("path").attr("class", "rn-shape").attr("d", diamondPath).attr("fill", color);
            } else if (d.type === "person") {
              const size = r * 1.75;
              sel
                .append("rect")
                .attr("class", "rn-shape")
                .attr("x", -size / 2)
                .attr("y", -size / 2)
                .attr("width", size)
                .attr("height", size)
                .attr("rx", 3.5)
                .attr("ry", 3.5)
                .attr("fill", d.status === "current" ? color : "var(--global-bg-color)")
                .attr("stroke", color)
                .attr("stroke-width", 2.2);
            } else {
              // topic
              sel.append("circle").attr("class", "rn-shape").attr("r", r).attr("fill", color);
            }
          });
          return g;
        },
        (update) => update,
        (exit) => exit.remove()
      );

    nodeSel
      .on("mouseenter", (event, d) => {
        state.hoveredId = d.id;
        updateHighlight();
        tooltipEl.innerHTML = `
          <strong>${escapeHtml(d.label)}</strong>
          <span>${escapeHtml(TYPE_META[d.type]?.label || d.type)}${d.year ? ` · ${escapeHtml(d.year)}` : ""}</span>
        `;
        tooltipEl.hidden = false;
        const rect = rootEl.getBoundingClientRect();
        tooltipEl.style.left = `${Math.min(event.clientX - rect.left + 14, rect.width - 240)}px`;
        tooltipEl.style.top = `${Math.max(event.clientY - rect.top - 10, 8)}px`;
      })
      .on("mousemove", (event) => {
        const rect = rootEl.getBoundingClientRect();
        tooltipEl.style.left = `${Math.min(event.clientX - rect.left + 14, rect.width - 240)}px`;
        tooltipEl.style.top = `${Math.max(event.clientY - rect.top - 10, 8)}px`;
      })
      .on("mouseleave", () => {
        state.hoveredId = null;
        tooltipEl.hidden = true;
        updateHighlight();
      })
      .on("click", (event, d) => {
        event.stopPropagation();
        state.selectedId = d.id;
        updateHighlight();
        renderSidebar();
      })
      .call(
        d3
          .drag()
          .on("start", (event, d) => {
            if (!event.active) simulation.alphaTarget(0.25).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on("end", (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    // Node labels
    const labelSel = gLabels
      .selectAll("text.rn-node-label")
      .data(visibleNodes, (d) => d.id)
      .join(
        (enter) =>
          enter
            .append("text")
            .attr("class", (d) => `rn-node-label rn-label-${d.type}`)
            .attr("text-anchor", "middle")
            .text((d) => d.shortLabel || d.label),
        (update) => update.text((d) => d.shortLabel || d.label),
        (exit) => exit.remove()
      );

    simulation.on("tick", () => {
      linkSel
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);

      nodeSel.attr("transform", (d) => `translate(${d.x}, ${d.y})`);
      labelSel.attr("x", (d) => d.x).attr("y", (d) => d.y);
      updateHulls(visibleNodes);
    });

    simulation.alpha(0.9).restart();
    for (let i = 0; i < 65; i += 1) {
      simulation.tick();
    }
    updateHulls(visibleNodes);
    updateHighlight();
    renderSidebar();
  }

  function setGroupFilter(groupId) {
    state.activeGroup = groupId;
    renderGroupPills();
    rebuildGraph();
    setTimeout(() => fitNodes(visibleNodes), 180);
  }

  function setGroupBy(mode) {
    if (state.groupBy === mode) return;
    state.groupBy = mode;
    state.activeGroup = "all";
    groupByButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.rnGroupby === mode);
    });
    renderGroupPills();
    rebuildGraph();
    setTimeout(() => fitNodes(visibleNodes), 200);
  }

  // Event wiring
  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.searchQuery = searchInput.value;
      state.selectedId = null;
      clearSearchBtn.hidden = !state.searchQuery;
      updateHighlight();
      renderSidebar();
    }, 100);
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.searchQuery = "";
    state.selectedId = null;
    clearSearchBtn.hidden = true;
    updateHighlight();
    renderSidebar();
  });

  focusMatchesBtn.addEventListener("click", () => {
    const matched = visibleNodes.filter((n) => matchedIds.has(n.id));
    if (matched.length > 0) fitNodes(matched);
  });

  resetViewBtn.addEventListener("click", () => {
    state.selectedId = null;
    searchInput.value = "";
    state.searchQuery = "";
    clearSearchBtn.hidden = true;
    updateHighlight();
    renderSidebar();
    fitNodes(visibleNodes);
  });

  zoomInBtn.addEventListener("click", () => svg.transition().duration(250).call(zoomBehavior.scaleBy, 1.3));
  zoomOutBtn.addEventListener("click", () => svg.transition().duration(250).call(zoomBehavior.scaleBy, 0.77));
  reheatBtn.addEventListener("click", () => {
    if (simulation) simulation.alpha(0.75).restart();
  });

  fullscreenBtn.addEventListener("click", () => {
    rootEl.classList.toggle("is-fullscreen");
    fullscreenBtn.textContent = rootEl.classList.contains("is-fullscreen") ? "Exit Fullscreen" : "Fullscreen";
    setTimeout(() => fitNodes(visibleNodes), 120);
  });

  toggleGroupHulls.addEventListener("change", () => {
    state.showGroupHulls = toggleGroupHulls.checked;
    updateHulls(visibleNodes);
  });

  toggleCurrentOnly.addEventListener("change", () => {
    state.currentPeopleOnly = toggleCurrentOnly.checked;
    rebuildGraph();
  });

  toggleAllLabels.addEventListener("change", () => {
    state.showAllLabels = toggleAllLabels.checked;
    applyLabelScaleAndVisibility();
  });

  groupByButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setGroupBy(btn.dataset.rnGroupby);
    });
  });

  typeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.dataset.rnType;
      if (state.enabledTypes.has(t)) {
        if (state.enabledTypes.size === 1) return;
        state.enabledTypes.delete(t);
        btn.classList.remove("active");
      } else {
        state.enabledTypes.add(t);
        btn.classList.add("active");
      }
      rebuildGraph();
    });
  });

  // Load JSON and initialize
  fetch(dataUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      state.themes = data.meta?.themes || [];
      state.fundamentals = data.meta?.fundamentals || [];
      state.topics = data.meta?.topics || [];
      state.themeMap = new Map(state.themes.map((t) => [t.id, t]));
      state.fundamentalMap = new Map(state.fundamentals.map((f) => [f.id, f]));
      state.topicMap = new Map(state.topics.map((t) => [t.id, t]));
      state.nodes = (data.nodes || []).map((n) => ({
        ...n,
        _haystack: buildSearchHaystack(n),
      }));
      state.links = data.links || [];
      state.nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
      state.neighbors = new Map();
      for (const n of state.nodes) state.neighbors.set(n.id, new Set());
      for (const l of state.links) {
        if (state.neighbors.has(l.source)) state.neighbors.get(l.source).add(l.target);
        if (state.neighbors.has(l.target)) state.neighbors.get(l.target).add(l.source);
      }

      renderGroupPills();
      rebuildGraph();
      setTimeout(() => fitNodes(visibleNodes), 150);
    })
    .catch(() => {
      detailEl.innerHTML = `<div class="rn-detail-empty"><p>Could not load research network data.</p></div>`;
    });
})();
