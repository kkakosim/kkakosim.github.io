---
name: research-map
description: >-
  Maintain, update, and troubleshoot the interactive Research Map (/research_map/) and its dynamic
  network generator. Use when adding or modifying people, research ideas, taxonomy terms, project/article
  tags, books/tech entries, or the D3.js visualization on kkakosim.github.io.
---

# Research Map Maintenance

Use this skill when updating content or visualization behavior for `/research_map/` on this `al-folio` v1.x site.

## Architecture & Source Files

All network nodes and edges are generated dynamically into `assets/json/research_network.json` by `bin/build_research_network.py` from five site-owned sources:

1. **Taxonomy & Keyword Rules**: `_data/research_taxonomy.yml`
   - `themes`: top-level domain polygons (`energy`, `environment`, `process-safety`) with `color`, `fill`, `stroke`.
   - `topics`: sub-field hub nodes (`hydrogen-production`, `carbides-synthesis`, etc.) mapped to `themes` and `aliases`.
   - `fundamentals`: conceptual/methodological polygons (`measurements`, `modeling`, `heat-transfer`, `light`, `kinetics`) with `color`, `fill`, `stroke`, and `aliases`.
2. **People (Single Source for `/people/` and `/research_map/`)**: `_data/people.yml`
   - `_pages/people.md` renders all sections from `_data/people.yml` via Liquid.
   - Network nodes are created for `current_graduate`, `current_undergraduate`, `alumni_undergraduate`, `alumni_doctorate`, `alumni_postgraduate`, and `tamu_2012_graduate`.
   - `tamu_2012_undergraduate_groups` renders only on `/people/` (no individual map nodes).
   - Set `hidden: true` to hide from both pages, or `network: false` to keep on `/people/` without adding a map node.
   - Use `match_names` (e.g., `["Tsakiridis"]`, `["Khan, Jibran", "Khan, J."]`) to link authors in `papers.bib`, `_projects/*.md`, and `_pages/books/*.md`.
3. **Research Ideas**: `_data/research_ideas.yml`
   - Single YAML list with `id`, `title`, `status` (`active`, `exploring`, `seeking-students`), `summary`, `themes`, `topics`, `fundamentals`, and `people` (referencing `id`s from `_data/people.yml`).
4. **Projects**: `_projects/*.md`
   - Classified automatically from `title`, `description`, and body text, or explicitly via frontmatter keys: `themes`, `topics`, `fundamentals`, `people`.
   - `category: Education` projects are skipped unless they explicitly set `themes`, `topics`, or `fundamentals`; set `network: false` to exclude any project.
5. **Articles & Books/Tech**:
   - `_bibliography/papers.bib`: classified via `title`, `keywords`, `abstract`, and `author`; optional explicit fields `themes`, `topics`, `fundamentals`, `students` are supported and hidden from BibTeX popups via `filtered_bibtex_keywords` in `_config.yml`.
   - `_pages/books/*.md`: parsed as `Books/Tech` nodes (`c1.*` books/chapters, `c3.*` patents) linked to `themes`, `topics`, `fundamentals`, and `people`.
6. **Frontend Visualization**:
   - `_pages/research_map.md`: single-page UI, scoped CSS, and SRI-pinned `d3` (`third_party_libraries.d3` in `_config.yml`).
   - `assets/js/research_network.js`: D3.js v7 force layout, `Themes` / `Fundamentals` / `Topics` grouping modes, overlapping convex hulls, fixed screen-size zoom labels, and categorized search sidebar.

## Common Update Workflows

### Adding or Updating People, Ideas, Articles, Projects, or Books/Tech

1. Edit the appropriate source file (`_data/people.yml`, `_data/research_ideas.yml`, `_projects/*.md`, `_bibliography/papers.bib`, or `_pages/books/*.md`).
2. If introducing a new domain keyword, topic, or fundamental alias, add it to `_data/research_taxonomy.yml`.
3. Regenerate the network JSON:

```bash
python bin/build_research_network.py
```

4. Check the script output for any `Unclassified projects` or `Unclassified articles` and inspect coverage if needed:

```bash
python -c "import json; d=json.load(open('assets/json/research_network.json', encoding='utf-8')); print(d['meta']['counts'])"
```

### Modifying the UI or Node Styles

- Respect the thin-starter contract in `AGENTS.md` and `test/style_contract.js`: **never** create `_includes/`, `_layouts/`, `_sass/`, or `_scripts/`. Keep page styles inside `_pages/research_map.md` and logic in `assets/js/research_network.js`.
- Keep `al_folio.compat.bootstrap.enabled: false` compatibility (vanilla JS + D3.js only; do not rely on Bootstrap JS or jQuery) and avoid `console.log` (`jekyll-terser` strips console calls).
- Ensure all Markdown/YAML/JS/JSON files use UTF-8 without BOM and LF line endings (see `CLAUDE.md` Windows/WSL note).

## Validation

Run before committing changes:

```bash
python bin/build_research_network.py
npx prettier --write _data/research_taxonomy.yml _data/people.yml _data/research_ideas.yml _pages/people.md _pages/research_map.md assets/js/research_network.js assets/json/research_network.json
npm run lint:style-contract
```

To verify the full Jekyll build and Terser JS minification via WSL (see `docs/LOCAL_DEVELOPMENT.md`):

```bash
wsl -d Ubuntu -e /bin/bash -c "cd /mnt/e/github/kkakosim.github.io && export PATH=/home/kkakosim/.local/share/gem/ruby/3.2.0/bin:/home/kkakosim/.nvm/versions/node/v24.13.0/bin:/usr/local/bin:/usr/bin:/bin && export BUNDLE_PATH=/home/kkakosim/.bundle/kkakosim-github && JEKYLL_ENV=production bundle exec jekyll build"
```

Or preview interactively at `http://localhost:4000/research_map/` using `serve.bat`.
