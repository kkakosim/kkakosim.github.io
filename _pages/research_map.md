---
layout: page
permalink: /research_map/
title: research map
description: Interactive network connecting research themes, fundamentals, topics, projects, publications, books, ideas, and people.
nav: true
nav_order: 4
---

<div id="research-network-app" class="rn-shell" data-json-url="{{ '/assets/json/research_network.json' | relative_url }}">
  <div class="rn-toolbar">
    <div class="rn-search-row">
      <div class="rn-search-box">
        <input
          id="rn-search"
          type="search"
          placeholder="Search themes, fundamentals, topics, papers, books, projects, ideas, or people..."
          aria-label="Search research network"
        >
        <button id="rn-clear-search" type="button" class="rn-icon-btn" hidden aria-label="Clear search">&times;</button>
      </div>
      <span id="rn-match-count" class="rn-match-count">Loading...</span>
      <button id="rn-focus-matches" type="button" class="rn-btn" disabled>Focus matches</button>
      <button id="rn-reset-view" type="button" class="rn-btn">Reset</button>
    </div>

    <div class="rn-filter-rows">
      <div class="rn-pill-group" role="group" aria-label="Group network by">
        <span class="rn-group-label">Group by:</span>
        <button type="button" class="rn-pill active" data-rn-groupby="themes">Themes</button>
        <button type="button" class="rn-pill" data-rn-groupby="fundamentals">Fundamentals</button>
        <button type="button" class="rn-pill" data-rn-groupby="topics">Topics</button>
      </div>

      <div id="rn-group-pills" class="rn-pill-group" role="group" aria-label="Filter by active grouping"></div>
    </div>

    <div class="rn-filter-rows">
      <div class="rn-pill-group" role="group" aria-label="Filter by node type">
        <span class="rn-group-label">Nodes:</span>
        <button type="button" class="rn-pill active" data-rn-type="topic" style="--rn-pill-color: #0284c7;">
          <i class="rn-sym rn-sym-topic"></i> Topics
        </button>
        <button type="button" class="rn-pill active" data-rn-type="project" style="--rn-pill-color: #059669;">
          <i class="rn-sym rn-sym-project"></i> Projects
        </button>
        <button type="button" class="rn-pill active" data-rn-type="article" style="--rn-pill-color: #64748b;">
          <i class="rn-sym rn-sym-article"></i> Articles
        </button>
        <button type="button" class="rn-pill active" data-rn-type="book" style="--rn-pill-color: #e11d48;">
          <i class="rn-sym rn-sym-book"></i> Books/Tech
        </button>
        <button type="button" class="rn-pill active" data-rn-type="idea" style="--rn-pill-color: #d97706;">
          <i class="rn-sym rn-sym-idea"></i> Ideas
        </button>
        <button type="button" class="rn-pill active" data-rn-type="person" style="--rn-pill-color: #7c3aed;">
          <i class="rn-sym rn-sym-person-current"></i> People
        </button>
      </div>
    </div>

    <div class="rn-options-row">
      <label class="rn-check"><input id="rn-toggle-group-hulls" type="checkbox" checked> Group outlines</label>
      <label class="rn-check"><input id="rn-toggle-current-only" type="checkbox"> Current people only</label>
      <label class="rn-check"><input id="rn-toggle-all-labels" type="checkbox"> Show all labels</label>

      <div class="rn-canvas-controls">
        <button id="rn-zoom-in" type="button" class="rn-btn" title="Zoom in">+</button>
        <button id="rn-zoom-out" type="button" class="rn-btn" title="Zoom out">&minus;</button>
        <button id="rn-reheat" type="button" class="rn-btn" title="Re-arrange layout">Re-layout</button>
        <button id="rn-fullscreen" type="button" class="rn-btn">Fullscreen</button>
      </div>
    </div>

  </div>

  <div class="rn-workspace">
    <div class="rn-stage">
      <svg id="rn-svg" aria-label="Interactive research network visualization"></svg>

      <div class="rn-legend" aria-label="Node legend">
        <span><i class="rn-sym rn-sym-topic"></i> Topic</span>
        <span><i class="rn-sym rn-sym-project"></i> Project</span>
        <span><i class="rn-sym rn-sym-article"></i> Article</span>
        <span><i class="rn-sym rn-sym-book"></i> Books/Tech</span>
        <span><i class="rn-sym rn-sym-idea"></i> Idea</span>
        <span><i class="rn-sym rn-sym-person-current"></i> Current</span>
        <span><i class="rn-sym rn-sym-person-alumni"></i> Alumni</span>
      </div>

      <div id="rn-tooltip" class="rn-tooltip" hidden></div>
    </div>

    <aside id="rn-detail" class="rn-detail" aria-live="polite"></aside>

  </div>
</div>

<style>
  .rn-shell {
    position: relative;
    margin-top: 0.5rem;
    width: min(1240px, 94vw);
    margin-left: 50%;
    transform: translateX(-50%);
    color: var(--global-text-color);
  }

  .rn-shell.is-fullscreen {
    position: fixed;
    inset: 0;
    z-index: 1050;
    width: 100vw;
    height: 100vh;
    margin: 0;
    transform: none;
    padding: 0.75rem 1rem;
    background: var(--global-bg-color);
    display: flex;
    flex-direction: column;
  }

  .rn-shell.is-fullscreen .rn-workspace {
    flex: 1;
    min-height: 0;
  }

  .rn-shell.is-fullscreen .rn-stage,
  .rn-shell.is-fullscreen .rn-detail {
    height: 100%;
  }

  .rn-toolbar {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding: 0.75rem 0.9rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 10px;
    background: var(--global-card-bg-color);
    margin-bottom: 0.75rem;
  }

  .rn-search-row,
  .rn-filter-rows,
  .rn-options-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
  }

  .rn-search-box {
    position: relative;
    flex: 1 1 280px;
    display: flex;
    align-items: center;
  }

  .rn-search-box input {
    width: 100%;
    padding: 0.42rem 2rem 0.42rem 0.75rem;
    border-radius: 7px;
    border: 1px solid var(--global-divider-color);
    background: var(--global-bg-color);
    color: var(--global-text-color);
    font-size: 0.92rem;
  }

  .rn-search-box input:focus {
    outline: 2px solid var(--global-theme-color);
    outline-offset: 1px;
  }

  .rn-icon-btn {
    position: absolute;
    right: 0.45rem;
    border: none;
    background: transparent;
    color: var(--global-text-color-light);
    font-size: 1.15rem;
    line-height: 1;
    cursor: pointer;
  }

  .rn-match-count {
    font-size: 0.82rem;
    color: var(--global-text-color-light);
    min-width: 72px;
  }

  .rn-btn,
  .rn-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.28rem 0.65rem;
    border-radius: 999px;
    border: 1px solid var(--global-divider-color);
    background: var(--global-bg-color);
    color: var(--global-text-color);
    font-size: 0.8rem;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .rn-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .rn-pill.active {
    background: color-mix(in srgb, var(--rn-pill-color, var(--global-theme-color)) 15%, var(--global-bg-color));
    border-color: var(--rn-pill-color, var(--global-theme-color));
    font-weight: 600;
  }

  .rn-pill-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
  }

  .rn-group-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--global-text-color-light);
    margin-right: 0.15rem;
  }

  .rn-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
    flex-shrink: 0;
  }

  .rn-check {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.8rem;
    color: var(--global-text-color-light);
    margin: 0;
    cursor: pointer;
  }

  .rn-canvas-controls {
    margin-left: auto;
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .rn-workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 0.75rem;
    align-items: stretch;
  }

  .rn-stage {
    position: relative;
    height: 680px;
    border: 1px solid var(--global-divider-color);
    border-radius: 10px;
    background: var(--global-bg-color);
    overflow: hidden;
  }

  #rn-svg {
    width: 100%;
    height: 100%;
    display: block;
    cursor: grab;
  }

  #rn-svg:active {
    cursor: grabbing;
  }

  .rn-group-hull {
    stroke-width: 2px;
    stroke-dasharray: 7 4;
    transition: opacity 0.2s ease;
    pointer-events: none;
  }

  .rn-topic-focus-hull {
    fill: rgba(2, 132, 199, 0.08);
    stroke: #0284c7;
    stroke-width: 1.6px;
    stroke-dasharray: 4 3;
    pointer-events: none;
  }

  .rn-hull-label rect {
    fill: var(--global-bg-color);
    fill-opacity: 0.92;
    stroke-width: 1.4px;
  }

  .rn-hull-label text {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .rn-link {
    stroke: var(--global-text-color-light);
    stroke-width: 1px;
    stroke-opacity: 0.28;
    pointer-events: none;
  }

  .rn-link.is-active {
    stroke: var(--global-theme-color);
    stroke-width: 1.7px;
  }

  .rn-node {
    cursor: pointer;
    transition: opacity 0.16s ease;
  }

  .rn-node .rn-shape {
    stroke: var(--global-bg-color);
    stroke-width: 1.2px;
  }

  .rn-node.is-highlighted .rn-shape {
    stroke: var(--global-theme-color);
    stroke-width: 2.6px;
  }

  .rn-idea-halo {
    fill: none;
    stroke-width: 1.3px;
    stroke-dasharray: 3 2;
    opacity: 0.85;
  }

  .rn-node-label {
    font-size: 10.5px;
    fill: var(--global-text-color);
    pointer-events: none;
    paint-order: stroke;
    stroke: var(--global-bg-color);
    stroke-width: 3.5px;
    stroke-linejoin: round;
  }

  .rn-label-topic {
    font-size: 11.5px;
    font-weight: 700;
  }

  .rn-legend {
    position: absolute;
    left: 0.75rem;
    bottom: 0.75rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem 0.85rem;
    padding: 0.35rem 0.65rem;
    border-radius: 8px;
    border: 1px solid var(--global-divider-color);
    background: color-mix(in srgb, var(--global-bg-color) 90%, transparent);
    font-size: 0.75rem;
    color: var(--global-text-color-light);
    pointer-events: none;
  }

  .rn-legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }

  .rn-sym {
    display: inline-block;
    width: 10px;
    height: 10px;
    flex-shrink: 0;
  }

  .rn-sym-topic {
    border-radius: 50%;
    background: #0284c7;
  }

  .rn-sym-project {
    background: #059669;
    clip-path: polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%);
  }

  .rn-sym-article {
    background: #64748b;
    clip-path: polygon(50% 6%, 95% 92%, 5% 92%);
  }

  .rn-sym-book {
    background: #e11d48;
    clip-path: path("M5,9.2 C4.1,8.3 0.3,5.6 0.3,3 C0.3,1.3 1.6,0.2 3.1,0.2 C4,0.2 4.7,0.7 5,1.4 C5.3,0.7 6,0.2 6.9,0.2 C8.4,0.2 9.7,1.3 9.7,3 C9.7,5.6 5.9,8.3 5,9.2 Z");
  }

  .rn-sym-idea {
    background: #d97706;
    clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
  }

  .rn-sym-person-current {
    border-radius: 2.5px;
    background: #7c3aed;
  }

  .rn-sym-person-alumni {
    border-radius: 2.5px;
    border: 2px solid #7c3aed;
    background: transparent;
  }

  .rn-tooltip {
    position: absolute;
    pointer-events: none;
    z-index: 15;
    max-width: 240px;
    padding: 0.4rem 0.6rem;
    border-radius: 7px;
    border: 1px solid var(--global-divider-color);
    background: var(--global-card-bg-color);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
    font-size: 0.78rem;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .rn-tooltip span {
    color: var(--global-text-color-light);
    font-size: 0.72rem;
  }

  .rn-detail {
    height: 680px;
    overflow-y: auto;
    padding: 0.9rem;
    border: 1px solid var(--global-divider-color);
    border-radius: 10px;
    background: var(--global-card-bg-color);
  }

  .rn-detail-empty h3,
  .rn-detail-card h3 {
    font-size: 1.05rem;
    margin: 0.45rem 0 0.35rem;
    line-height: 1.3;
  }

  .rn-detail-empty p,
  .rn-detail-summary {
    font-size: 0.86rem;
    color: var(--global-text-color-light);
    line-height: 1.5;
  }

  .rn-stats-summary {
    display: flex;
    gap: 1rem;
    margin-top: 0.75rem;
    font-size: 0.82rem;
  }

  .rn-back-btn {
    display: inline-block;
    margin-bottom: 0.55rem;
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
    border: 1px solid var(--global-divider-color);
    background: var(--global-bg-color);
    color: var(--global-theme-color);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
  }

  .rn-detail-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .rn-type-pill {
    color: #fff;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
  }

  .rn-meta-year,
  .rn-meta-status {
    font-size: 0.75rem;
    color: var(--global-text-color-light);
    border: 1px solid var(--global-divider-color);
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
  }

  .rn-detail-sub,
  .rn-detail-authors {
    font-size: 0.82rem;
    color: var(--global-text-color-light);
    margin-bottom: 0.45rem;
  }

  .rn-detail-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin: 0.65rem 0;
  }

  .rn-chip {
    border: 1px solid var(--global-divider-color);
    background: var(--global-bg-color);
    color: var(--global-text-color);
    border-radius: 999px;
    padding: 0.15rem 0.5rem;
    font-size: 0.74rem;
    cursor: pointer;
  }

  .rn-chip:hover {
    border-color: var(--global-theme-color);
  }

  .rn-external-btn {
    display: inline-block;
    margin: 0.35rem 0 0.8rem;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--global-theme-color);
  }

  .rn-conn-group {
    margin-top: 0.75rem;
    padding-top: 0.6rem;
    border-top: 1px solid var(--global-divider-color);
  }

  .rn-conn-group h4 {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.76rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--global-text-color-light);
    margin-bottom: 0.35rem;
  }

  .rn-conn-group ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.28rem;
  }

  .rn-conn-link,
  .rn-result-item {
    border: none;
    background: transparent;
    padding: 0.1rem 0;
    text-align: left;
    color: var(--global-text-color);
    font-size: 0.82rem;
    cursor: pointer;
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
  }

  .rn-conn-link:hover,
  .rn-result-item:hover {
    color: var(--global-theme-color);
    text-decoration: underline;
  }

  .rn-result-year {
    font-size: 0.74rem;
    color: var(--global-text-color-light);
    flex-shrink: 0;
  }

  @media (max-width: 980px) {
    .rn-shell {
      width: 100%;
      margin-left: 0;
      transform: none;
    }

    .rn-workspace {
      grid-template-columns: 1fr;
    }

    .rn-stage {
      height: 520px;
    }

    .rn-detail {
      height: auto;
      max-height: 420px;
    }
  }
</style>

{% assign d3_ver_token = '{{version}}' %}
<script
  defer
  src="{{ site.third_party_libraries.d3.url.js | replace: d3_ver_token, site.third_party_libraries.d3.version }}"
  integrity="{{ site.third_party_libraries.d3.integrity.js }}"
  crossorigin="anonymous"
></script>
<script defer src="{{ '/assets/js/research_network.js' | relative_url }}"></script>
