# Problem lists

Offer Loop keeps two things side by side:

- **My question bank**: every problem I track, browsable by topic (`/dsa`). It's personal:
  statuses, attempts and revision schedules live here.
- **Lists**: ordered sets of questions (`/lists`). Some are built in (NeetCode 150, Blind 75),
  some I create, and some other users publish. I **follow** a list to make it part of my track,
  and I always see my progress on it: *Blind 75 21/75, NeetCode 150 21/150*.

## Model

| Table | What it holds |
| --- | --- |
| `problem_lists` | `user_id` (owner, null for built-in), `system_key` (built-in only), title, description, `visibility` (`private` \| `public`) |
| `problem_list_items` | a self-contained question: title, link, difficulty, topic, `position` |
| `list_follows` | (`user_id`, `list_id`), plus when I followed it |

Lists are shared between users, so an item never points at one user's problem row. An item
**is** one of my problems when they share a LeetCode slug or, failing that, a normalised title
(`src/core/lists.ts`). The same rule dedupes questions when I follow a list, so overlapping
lists never create duplicates, and problems I added by hand still count toward a list.

- **Completed** = solved at least once (status *revising* or *mastered*). Mastered is shown too.
- **Following** adds the questions I don't have to my backlog, in list order, tagged with the
  pattern named like the item's topic (created if missing). **Unfollowing** keeps my problems.
- **Adding one question** from a list works without following it.
- **Visibility**: a list is visible to its owner and, when public, to everyone. A private list
  is indistinguishable from a missing one for other users; if a list I follow goes private,
  it disappears from my Following while my problems stay.
- **Built-in lists** come from `src/presets/dsa-data.ts`. `ensureSystemLists` runs once per
  server start (in `getDb`) and brings the database in line with the code.

## Roadmap

Tracked in the lists epic (issue 82): Phase 9 (foundation), Phase 10 (create and publish
lists), Phase 11 (progress on Today/Dashboard, planner, topic progress). See `docs/plan.md`.
