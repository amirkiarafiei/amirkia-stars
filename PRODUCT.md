# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Static HTML, CSS and JavaScript, served by GitHub Pages. The best modern UI libraries are welcome if the page stays fast. Final library choice is open.

## Users
One engineer, the owner of the GitHub account, with 1,000+ starred repositories. They remember roughly what a repository did, not its name, and want to find it again in seconds.

## Product Purpose
Search, filter and browse the owner's public GitHub stars. Success means finding a half-remembered repository faster than on GitHub's own stars page.

## Positioning
Every repository carries two layers: the facts from GitHub, and a second layer written by an AI agent (plain description, tags, many search keywords) that makes a vague search find the right repository.

## Operating Context
Opened from a link on the repository page, on a laptop, many short visits. A scheduled agent updates the data once a day.

## Capabilities and Constraints
- List view and card view of the same results.
- Always visible: owner / name (links to GitHub), GitHub's own description, stars with a yellow star icon, language, last update, forks.
- Visible only after expanding an entry: the agent's description, the agent's tags, and GitHub's own topics.
- Filters of several kinds, including topic and language. Fast text search over all fields, including hidden keywords.
- Each repository has exactly one topic. The agent never invents topics; it can suggest one.
- Private repositories never appear, in any form.
- Repository images or screenshots: open decision, not in the first version.

## Brand Commitments
The interface is simple, clear and easy to read, and modern. Animation is present and enjoyable but never slows navigation. Not bland.

## Evidence on Hand
`data/stars.json`: 1,052 real public stars, fetched without login.

## Product Principles
- Search first: the fastest path to one repository wins.
- GitHub's facts and the agent's notes are never mixed up.
- Snappy beats decorated.
- Familiar engineering English.
