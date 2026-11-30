---
layout: page
permalink: /people/
title: people
description: current and past members of the lab
nav: true
nav_order: 2
---

<div class="projects">
  <a id="current" href=".#current">
    <h2 class="category">Current</h2>
  </a>
  <h3 class="category">graduate</h3>
  <ul>
    {% for person in site.data.people.current_graduate %}
      {% unless person.hidden %}
        <li>{{ person.name }}: {{ person.description }}</li>
      {% endunless %}
    {% endfor %}
  </ul>
  <h3 class="category">undergraduate</h3>
  <ul>
    {% for person in site.data.people.current_undergraduate %}
      {% unless person.hidden %}
        <li>{{ person.name }} [{{ person.topic_text }}]</li>
      {% endunless %}
    {% endfor %}
  </ul>
  <a id="undergraduate-alumni" href=".#undergraduate-alumni">
    <h2 class="category">alumni Undergraduate</h2>
  </a>
  <ol>
    {% for person in site.data.people.alumni_undergraduate %}
      {% unless person.hidden %}
        <li>{{ person.name }} ({{ person.year }}): "{{ person.thesis }}"</li>
      {% endunless %}
    {% endfor %}
  </ol>
  <a id="doctorate" href=".#doctorate">
    <h2 class="category">alumni Doctorate</h2>
  </a>
  <ol>
    {% for person in site.data.people.alumni_doctorate %}
      {% unless person.hidden %}
        <li>
          {{ person.name }} ({{ person.year }}): {{ person.affiliation }}
          {% if person.url %}[<a href="{{ person.url }}">{{ person.link_label }}</a>]{% endif %}
        </li>
      {% endunless %}
    {% endfor %}
  </ol>
  <h2 class="category">alumni Post-Graduate</h2>
  <ol>
    {% for person in site.data.people.alumni_postgraduate %}
      {% unless person.hidden %}
        <li>
          {{ person.name }} ({{ person.period }}){% if person.note %}: {{ person.note }}{% elsif person.url %}{% if person.bracketed_link %} [<a href="{{ person.url }}">{{ person.link_label }}</a>]{% else %}, <a href="{{ person.url }}">{{ person.link_label }}</a>{% endif %}{% endif %}
        </li>
      {% endunless %}
    {% endfor %}
  </ol>

  <a id="TAMU-2012" href=".#TAMU-2012">
    <h2 class="category">alumni while at Texas A&M University (Qatar/College Station) 2012-2025</h2>
  </a>
  <h3 class="category">graduate</h3>
  <ol>
    {% for person in site.data.people.tamu_2012_graduate %}
      {% unless person.hidden %}
        <li>{{ person.name }} ({{ person.year }}): {{ person.thesis }}</li>
      {% endunless %}
    {% endfor %}
  </ol>
  <h3 class="category">undergraduate</h3>
  <ul>
    {% for group in site.data.people.tamu_2012_undergraduate_groups %}
      <li>{{ group.group }}: {{ group.members }}</li>
    {% endfor %}
  </ul>
</div>
