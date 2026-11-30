#!/usr/bin/env python3
"""Build assets/json/research_network.json dynamically from site data sources.

Reads:
  - _data/research_taxonomy.yml  (themes, topics, fundamentals, keyword aliases)
  - _data/people.yml             (current and named alumni researchers)
  - _data/research_ideas.yml     (emerging and active research ideas)
  - _projects/*.md               (funded projects frontmatter + body)
  - _bibliography/papers.bib     (articles, authors, keywords, abstracts)

Writes:
  - assets/json/research_network.json
"""

from __future__ import annotations

import glob
import json
import re
from pathlib import Path
from typing import Any

import bibtexparser
import yaml

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "assets" / "json" / "research_network.json"

PEOPLE_SECTIONS = [
    ("current_graduate", "Current Graduate"),
    ("current_undergraduate", "Current Undergraduate"),
    ("alumni_undergraduate", "Alumni Undergraduate"),
    ("alumni_doctorate", "Alumni Doctorate"),
    ("alumni_postgraduate", "Alumni Post-Graduate"),
    ("tamu_2012_graduate", "Alumni Graduate (TAMU 2012-2025)"),
]


def load_yaml(path: Path) -> Any:
    if not path.exists():
        return None
    with path.open("r", encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def split_list(value: Any) -> list[str]:
    if not value:
        return []
    if isinstance(value, list):
        return [str(v).strip() for v in value if str(v).strip()]
    return [part.strip() for part in re.split(r"[,;\n]+", str(value)) if part.strip()]


def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def normalize_text(value: str) -> str:
    cleaned = re.sub(r"[{}]", "", value or "")
    return re.sub(r"\s+", " ", cleaned).strip().lower()


def alias_matches(text: str, alias: str) -> bool:
    needle = alias.strip().lower()
    if not needle or not text:
        return False
    if len(needle) <= 4 or needle.isalnum():
        pattern = rf"(?<![a-z0-9]){re.escape(needle)}(?![a-z0-9])"
        return re.search(pattern, text) is not None
    return needle in text


def parse_frontmatter_md(path: Path) -> tuple[dict[str, Any], str]:
    raw = path.read_text(encoding="utf-8")
    match = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", raw, flags=re.DOTALL)
    if not match:
        return {}, raw
    meta = yaml.safe_load(match.group(1)) or {}
    return meta, match.group(2)


def infer_education_or_fallback_themes(text: str) -> list[str]:
    themes: list[str] = []
    if any(k in text for k in ("energy", "solar", "hydrogen", "fuel", "photovoltaic", "carbide", "acetylene", "thermal", "heat")):
        themes.append("energy")
    if any(k in text for k in ("environment", "air", "particulate", "dust", "pollution", "co2", "emission", "water", "food", "climate")):
        themes.append("environment")
    if any(k in text for k in ("safety", "toxic", "h2s", "evacuation", "emergency", "release", "pipeline", "ingress", "coronavirus")):
        themes.append("process-safety")
    return themes


TOPIC_PALETTE = [
    "#0284c7",
    "#d97706",
    "#059669",
    "#dc2626",
    "#7c3aed",
    "#0891b2",
    "#ea580c",
    "#16a34a",
    "#4f46e5",
    "#db2777",
    "#ca8a04",
    "#0d9488",
    "#9333ea",
    "#2563eb",
    "#b45309",
    "#0f766e",
    "#be123c",
]


def hex_to_rgba(hex_color: str, alpha: float) -> str:
    h = hex_color.lstrip("#")
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return f"rgba({r}, {g}, {b}, {alpha})"


def build_taxonomy_index(taxonomy: dict[str, Any]) -> tuple[dict[str, dict], dict[str, dict], dict[str, dict]]:
    themes_by_id = {item["id"]: item for item in taxonomy.get("themes", [])}
    topics_by_id = {item["id"]: item for item in taxonomy.get("topics", [])}
    fundamentals_by_id = {item["id"]: item for item in taxonomy.get("fundamentals", [])}
    return themes_by_id, topics_by_id, fundamentals_by_id


def classify_text(
    text: str,
    themes_by_id: dict[str, dict],
    topics_by_id: dict[str, dict],
    fundamentals_by_id: dict[str, dict],
    explicit_themes: list[str] | None = None,
    explicit_topics: list[str] | None = None,
    explicit_fundamentals: list[str] | None = None,
) -> tuple[list[str], list[str], list[str]]:
    norm = normalize_text(text)

    topics: list[str] = []
    for t_id in explicit_topics or []:
        key = slugify(t_id)
        if key in topics_by_id and key not in topics:
            topics.append(key)

    for t_id, t_def in topics_by_id.items():
        candidates = [t_def["label"], t_id.replace("-", " "), *(t_def.get("aliases") or [])]
        if any(alias_matches(norm, alias) for alias in candidates):
            if t_id not in topics:
                topics.append(t_id)

    fundamentals: list[str] = []
    for f_id in explicit_fundamentals or []:
        key = slugify(f_id)
        if key in fundamentals_by_id and key not in fundamentals:
            fundamentals.append(key)

    for f_id, f_def in fundamentals_by_id.items():
        candidates = [f_def["label"], f_id.replace("-", " "), *(f_def.get("aliases") or [])]
        if any(alias_matches(norm, alias) for alias in candidates):
            if f_id not in fundamentals:
                fundamentals.append(f_id)

    themes: list[str] = []
    for th_id in explicit_themes or []:
        key = slugify(th_id)
        if key in themes_by_id and key not in themes:
            themes.append(key)

    for t_id in topics:
        for th_id in topics_by_id[t_id].get("themes", []):
            if th_id in themes_by_id and th_id not in themes:
                themes.append(th_id)

    if not themes:
        for th_id in infer_education_or_fallback_themes(norm):
            if th_id in themes_by_id and th_id not in themes:
                themes.append(th_id)

    return themes, topics, fundamentals


def match_people_in_text(text: str, people_records: list[dict[str, Any]]) -> list[str]:
    norm = normalize_text(text)
    matched: list[str] = []
    for person in people_records:
        tokens = person.get("match_names") or [person["name"]]
        for token in tokens:
            t_norm = normalize_text(token)
            if len(t_norm) < 3:
                continue
            pattern = rf"(?<![a-z0-9]){re.escape(t_norm)}(?![a-z0-9])"
            if re.search(pattern, norm):
                matched.append(person["node_id"])
                break
    return matched


def main() -> None:
    taxonomy = load_yaml(ROOT / "_data" / "research_taxonomy.yml") or {}
    people_data = load_yaml(ROOT / "_data" / "people.yml") or {}
    ideas_data = load_yaml(ROOT / "_data" / "research_ideas.yml") or []

    themes_by_id, topics_by_id, fundamentals_by_id = build_taxonomy_index(taxonomy)

    nodes: list[dict[str, Any]] = []
    links: list[dict[str, Any]] = []
    seen_links: set[tuple[str, str, str]] = set()

    def add_link(source: str, target: str, kind: str, weight: float = 1.0) -> None:
        if source == target:
            return
        key = (source, target, kind)
        if key in seen_links:
            return
        seen_links.add(key)
        links.append({"source": source, "target": target, "kind": kind, "weight": weight})

    # 1. Topic hub nodes
    topic_nodes_by_id: dict[str, dict[str, Any]] = {}
    for t_id, t_def in topics_by_id.items():
        t_themes = [th for th in (t_def.get("themes") or []) if th in themes_by_id]
        t_node = {
            "id": f"topic:{t_id}",
            "type": "topic",
            "label": t_def["label"],
            "shortLabel": t_def["label"],
            "themes": t_themes,
            "primaryTheme": t_themes[0] if t_themes else None,
            "topics": [t_id],
            "fundamentals": [],
            "keywords": t_def.get("aliases") or [],
            "summary": f"Research topic under {', '.join(themes_by_id[th]['label'] for th in t_themes)}.",
        }
        topic_nodes_by_id[t_id] = t_node
        nodes.append(t_node)

    # 3. People nodes (from _data/people.yml, excluding tamu_2012_undergraduate_groups)
    people_records: list[dict[str, Any]] = []
    for section_key, section_label in PEOPLE_SECTIONS:
        for entry in people_data.get(section_key) or []:
            if entry.get("hidden") or entry.get("network") is False:
                continue
            p_id = entry["id"]
            node_id = f"person:{p_id}"
            raw_summary = entry.get("description") or entry.get("thesis") or entry.get("topic_text") or entry.get("note") or entry.get("link_label") or ""
            themes, topics, fundamentals = classify_text(
                raw_summary,
                themes_by_id,
                topics_by_id,
                fundamentals_by_id,
                explicit_themes=entry.get("themes"),
                explicit_topics=entry.get("topics"),
                explicit_fundamentals=entry.get("fundamentals"),
            )
            record = {
                "node_id": node_id,
                "raw_id": p_id,
                "name": entry["name"],
                "match_names": entry.get("match_names") or [entry["name"]],
                "themes": themes,
                "topics": topics,
                "fundamentals": fundamentals,
                "work_links": 0,
            }
            people_records.append(record)
            nodes.append(
                {
                    "id": node_id,
                    "type": "person",
                    "label": entry["name"],
                    "shortLabel": entry["name"],
                    "status": entry.get("status", "alumni"),
                    "level": entry.get("level", ""),
                    "subtitle": section_label,
                    "year": entry.get("year") or entry.get("period") or "",
                    "themes": themes,
                    "primaryTheme": themes[0] if themes else None,
                    "topics": topics,
                    "fundamentals": fundamentals,
                    "keywords": [section_label, entry.get("affiliation", "")],
                    "summary": raw_summary,
                    "url": entry.get("url") or "/people/",
                }
            )

    people_by_node_id = {p["node_id"]: p for p in people_records}
    people_by_raw_id = {p["raw_id"]: p for p in people_records}

    # 4. Research Ideas (from _data/research_ideas.yml)
    for idea in ideas_data:
        idea_id = f"idea:{idea['id']}"
        text_blob = f"{idea.get('title', '')} {idea.get('summary', '')}"
        themes, topics, fundamentals = classify_text(
            text_blob,
            themes_by_id,
            topics_by_id,
            fundamentals_by_id,
            explicit_themes=idea.get("themes"),
            explicit_topics=idea.get("topics"),
            explicit_fundamentals=idea.get("fundamentals"),
        )
        nodes.append(
            {
                "id": idea_id,
                "type": "idea",
                "label": idea["title"],
                "shortLabel": idea["title"],
                "status": idea.get("status", "exploring"),
                "subtitle": f"Research Idea ({idea.get('status', 'exploring').replace('-', ' ')})",
                "themes": themes,
                "primaryTheme": themes[0] if themes else None,
                "topics": topics,
                "fundamentals": fundamentals,
                "keywords": [idea.get("status", "")],
                "summary": idea.get("summary", ""),
            }
        )
        for t_id in topics:
            add_link(idea_id, f"topic:{t_id}", "has-topic", 1.2)
        for raw_pid in idea.get("people") or []:
            p_rec = people_by_raw_id.get(raw_pid)
            if p_rec:
                add_link(p_rec["node_id"], idea_id, "involves-person", 1.1)
                p_rec["work_links"] += 1

    # 5. Funded Projects (from _projects/*.md)
    unclassified_projects: list[str] = []
    for proj_file in sorted(glob.glob(str(ROOT / "_projects" / "*.md"))):
        proj_path = Path(proj_file)
        meta, body = parse_frontmatter_md(proj_path)
        slug = proj_path.stem
        proj_id = f"project:{slug}"
        explicit_themes = split_list(meta.get("themes"))
        explicit_topics = split_list(meta.get("topics"))
        explicit_fundamentals = split_list(meta.get("fundamentals"))
        if meta.get("network") is False:
            continue
        if meta.get("category") == "Education" and not (explicit_themes or explicit_topics or explicit_fundamentals):
            continue
        title = str(meta.get("title") or slug).strip()
        desc = str(meta.get("description") or "").strip()
        text_blob = f"{title}\n{desc}\n{body}"

        themes, topics, fundamentals = classify_text(
            text_blob,
            themes_by_id,
            topics_by_id,
            fundamentals_by_id,
            explicit_themes=explicit_themes,
            explicit_topics=explicit_topics,
            explicit_fundamentals=explicit_fundamentals,
        )
        if not topics and not fundamentals:
            unclassified_projects.append(slug)

        explicit_people = []
        for raw_pid in split_list(meta.get("people")):
            if raw_pid in people_by_raw_id:
                explicit_people.append(people_by_raw_id[raw_pid]["node_id"])
            elif f"person:{raw_pid}" in people_by_node_id:
                explicit_people.append(f"person:{raw_pid}")

        matched_people = list(dict.fromkeys([*explicit_people, *match_people_in_text(body, people_records)]))

        nodes.append(
            {
                "id": proj_id,
                "type": "project",
                "label": title,
                "shortLabel": title if len(title) <= 44 else title[:41] + "...",
                "year": meta.get("year") or "",
                "status": meta.get("status") or "",
                "subtitle": f"{meta.get('category', 'Project')} Project ({meta.get('year', '')})".strip(),
                "themes": themes,
                "primaryTheme": themes[0] if themes else None,
                "topics": topics,
                "fundamentals": fundamentals,
                "keywords": [str(meta.get("category", "")), str(meta.get("role", "")), str(meta.get("status", ""))],
                "summary": desc,
                "url": f"/projects/{slug}/",
            }
        )
        for t_id in topics:
            add_link(proj_id, f"topic:{t_id}", "has-topic", 1.1)
        for p_nid in matched_people:
            add_link(p_nid, proj_id, "involves-person", 1.0)
            people_by_node_id[p_nid]["work_links"] += 1

    # 6. Research Articles (from _bibliography/papers.bib)
    unclassified_articles: list[str] = []
    bib_path = ROOT / "_bibliography" / "papers.bib"
    with bib_path.open("r", encoding="utf-8") as handle:
        bib_db = bibtexparser.load(handle)

    for entry in bib_db.entries:
        bib_id = entry.get("ID") or slugify(entry.get("title", "article"))
        art_id = f"article:{bib_id}"
        title = re.sub(r"[{}]", "", entry.get("title") or bib_id).strip()
        authors = re.sub(r"[{}]", "", entry.get("author") or "").strip()
        raw_kw = split_list(entry.get("keywords"))
        abstract = re.sub(r"[{}]", "", entry.get("abstract") or "").strip()
        year = str(entry.get("year") or "").strip()
        doi = str(entry.get("doi") or entry.get("DOI") or "").strip()
        url = str(entry.get("url") or "").strip()
        if not url and doi:
            url = f"https://doi.org/{doi}"

        text_blob = f"{title}\n{' '.join(raw_kw)}\n{abstract}"
        themes, topics, fundamentals = classify_text(
            text_blob,
            themes_by_id,
            topics_by_id,
            fundamentals_by_id,
            explicit_themes=split_list(entry.get("themes")),
            explicit_topics=split_list(entry.get("topics")),
            explicit_fundamentals=split_list(entry.get("fundamentals")),
        )
        if not topics and not fundamentals:
            unclassified_articles.append(bib_id)

        matched_people = match_people_in_text(f"{authors} {entry.get('students', '')}", people_records)

        short_title = title if len(title) <= 46 else title[:43] + "..."
        nodes.append(
            {
                "id": art_id,
                "type": "article",
                "label": title,
                "shortLabel": short_title,
                "year": year,
                "subtitle": f"Article ({year})" if year else "Article",
                "authors": authors,
                "themes": themes,
                "primaryTheme": themes[0] if themes else None,
                "topics": topics,
                "fundamentals": fundamentals,
                "keywords": raw_kw,
                "summary": abstract[:320] + ("..." if len(abstract) > 320 else "") if abstract else authors,
                "doi": doi,
                "url": url or "/publications/",
            }
        )
        for t_id in topics:
            add_link(art_id, f"topic:{t_id}", "has-topic", 1.0)
        for p_nid in matched_people:
            add_link(p_nid, art_id, "involves-person", 0.9)
            people_by_node_id[p_nid]["work_links"] += 1

    # 7. Books, Chapters & Patents (from _pages/books/*.md)
    for book_file in sorted(glob.glob(str(ROOT / "_pages" / "books" / "*.md"))):
        book_path = Path(book_file)
        raw = book_path.read_text(encoding="utf-8")
        slug = book_path.stem
        book_id = f"book:{slug}"
        is_patent = slug.startswith("c3.")

        heading_match = re.search(r"^##\s+(.+)$", raw, flags=re.MULTILINE)
        title = heading_match.group(1).strip() if heading_match else slug
        if slug == "c3.002.photoreactor" and "photocatalytic" in raw.lower():
            title = "Hybrid Slurry Photoreactor (US20240367130A1)"

        year_match = re.search(r"\b(20\d{2}|19\d{2})\b", raw)
        year = year_match.group(1) if year_match else ""

        url_match = re.search(r"\[(?:Publisher|Application)\]\((https?://[^)]+)\)", raw)
        url = url_match.group(1) if url_match else "/bookstech/"

        body_clean = re.sub(r"^#{1,6}\s+.*$", "", raw, flags=re.MULTILINE)
        body_clean = re.sub(r"\[[^\]]+\]\([^)]+\)", "", body_clean)
        body_clean = re.sub(r"\s+", " ", body_clean).strip()

        themes, topics, fundamentals = classify_text(
            f"{title}\n{raw}",
            themes_by_id,
            topics_by_id,
            fundamentals_by_id,
        )
        matched_people = match_people_in_text(raw, people_records)

        short_title = title if len(title) <= 44 else title[:41] + "..."
        nodes.append(
            {
                "id": book_id,
                "type": "book",
                "label": title,
                "shortLabel": short_title,
                "year": year,
                "subtitle": f"{'Patent / Technology' if is_patent else 'Book / Chapter'}{f' ({year})' if year else ''}",
                "themes": themes,
                "primaryTheme": themes[0] if themes else None,
                "topics": topics,
                "fundamentals": fundamentals,
                "keywords": ["patent" if is_patent else "book", "chapter"],
                "summary": body_clean[:320] + ("..." if len(body_clean) > 320 else ""),
                "url": url,
            }
        )
        for t_id in topics:
            add_link(book_id, f"topic:{t_id}", "has-topic", 1.1)
        for p_nid in matched_people:
            add_link(p_nid, book_id, "involves-person", 0.95)
            people_by_node_id[p_nid]["work_links"] += 1

    # Connect people to their topics so every researcher is anchored to the topic network.
    for p_rec in people_records:
        if p_rec["work_links"] == 0 or len(p_rec["topics"]) > 0:
            for t_id in p_rec["topics"]:
                add_link(p_rec["node_id"], f"topic:{t_id}", "works-on-topic", 0.85)

    # Dynamically infer each topic's dominant fundamentals from its member nodes
    topic_fund_counts: dict[str, dict[str, int]] = {t_id: {} for t_id in topic_nodes_by_id}
    topic_member_counts: dict[str, int] = {t_id: 0 for t_id in topic_nodes_by_id}
    for node in nodes:
        if node["type"] == "topic":
            continue
        for t_id in node.get("topics") or []:
            if t_id not in topic_fund_counts:
                continue
            topic_member_counts[t_id] += 1
            for f_id in node.get("fundamentals") or []:
                topic_fund_counts[t_id][f_id] = topic_fund_counts[t_id].get(f_id, 0) + 1

    for t_id, t_node in topic_nodes_by_id.items():
        counts = topic_fund_counts[t_id]
        ranked = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
        if ranked:
            top_cnt = ranked[0][1]
            selected = [ranked[0][0]]
            if len(ranked) > 1 and ranked[1][1] >= max(2, int(0.55 * top_cnt)):
                selected.append(ranked[1][0])
        else:
            selected = []
        t_node["fundamentals"] = selected

    # Filter out unused topics if any have 0 edges
    connected_ids = {link["source"] for link in links} | {link["target"] for link in links}
    nodes = [n for n in nodes if n["type"] != "topic" or n["id"] in connected_ids]

    active_topic_ids = {n["id"].replace("topic:", "") for n in nodes if n["type"] == "topic"}
    topic_meta = []
    for idx, (t_id, t_def) in enumerate(topics_by_id.items()):
        if t_id not in active_topic_ids:
            continue
        color = TOPIC_PALETTE[idx % len(TOPIC_PALETTE)]
        topic_meta.append(
            {
                "id": t_id,
                "label": t_def["label"],
                "description": topic_nodes_by_id[t_id]["summary"],
                "color": color,
                "fill": hex_to_rgba(color, 0.08),
                "stroke": hex_to_rgba(color, 0.5),
            }
        )

    payload = {
        "meta": {
            "themes": list(themes_by_id.values()),
            "fundamentals": [
                {
                    "id": f_def["id"],
                    "label": f_def["label"],
                    "description": f_def.get("description", ""),
                    "color": f_def.get("color", "#6366f1"),
                    "fill": f_def.get("fill", "rgba(99, 102, 241, 0.09)"),
                    "stroke": f_def.get("stroke", "rgba(99, 102, 241, 0.55)"),
                }
                for f_def in fundamentals_by_id.values()
            ],
            "topics": topic_meta,
            "counts": {
                "nodes": len(nodes),
                "links": len(links),
                "byType": {
                    kind: sum(1 for n in nodes if n["type"] == kind)
                    for kind in ("topic", "project", "article", "book", "idea", "person")
                },
            },
        },
        "nodes": nodes,
        "links": links,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")

    print(f"Generated {OUT_PATH.relative_to(ROOT)}: {len(nodes)} nodes, {len(links)} links")
    print("Counts by type:", payload["meta"]["counts"]["byType"])
    if unclassified_projects:
        print(f"Unclassified projects ({len(unclassified_projects)}):", unclassified_projects)
    if unclassified_articles:
        print(f"Unclassified articles ({len(unclassified_articles)}):", unclassified_articles)


if __name__ == "__main__":
    main()
