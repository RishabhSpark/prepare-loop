# Problem lists

Prepare Loop keeps two things side by side:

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
  pattern named like the item's topic (created if missing), and remembers which list added
  them (`problem_list_origins`). **Unfollowing** keeps my problems, their history and the
  list's progress, but the problems it added stop being offered as new work: the daily plan
  and the pace on Today only draw on my own problems and those from lists I follow
  (`problemsInScope` in `src/core/lists.ts`). Following again brings them back.
- **Adding one question** from a list works without following it, and makes it my own: it's
  offered as new work whether or not I follow the list.
- **Visibility**: a list is visible to its owner and, when public, to everyone. A private list
  is indistinguishable from a missing one for other users; if a list I follow goes private,
  it disappears from my Following while my problems stay.
- **Built-in lists** come from `src/presets/dsa-data.ts`. `ensureSystemLists` brings the database in
  line with the code: on every start in development and with SQLite, and in the release
  step (`npm run db:deploy`) in production on Postgres.

## My own lists

- **Create** a list (private by default) from `/lists`. Add questions by typing them in or by
  picking from my bank, and add a problem to any of my lists from its page (**Add to list**).
  A question that's already in the list (same slug or title) is rejected.
- **Arrange** items with the arrows or Alt+↑/↓, and remove them. Deleting a list removes it for
  followers too. Everyone keeps the problems already in their bank.
- **Publish** by setting "Who can see it" to *Everyone*. Only the owner can ever edit a list;
  to anyone else, editing someone's list reports "not found", the same as for a list they
  can't see at all.
- **Copy** any list I can see into a new private list I own (`<title> (copy)`).
- **Backups** include my own lists and their items. Follows are left out because they can point
  at other users' lists. Restoring a backup replaces my lists with new ids, so anyone who
  followed them loses the follow.

## Progress everywhere

- `/dsa` can be filtered by any built-in, owned or followed list (`?list=<id>`; older
  `?list=blind75` links still work), and each topic chip shows solved/total, e.g. "Trees 4/15".
- Today and Dashboard show a "Your lists" card with progress for every followed list.
- The daily planner still works weakest pattern first, but within a pattern it picks backlog
  problems by manual priority, then position in followed lists (earliest-followed list
  first), then age (`backlogRanks` in `src/core/lists.ts`).

## Roadmap

Tracked in the lists epic (issue 82): Phase 9 (foundation), Phase 10 (create and publish
lists), Phase 11 (progress on Today/Dashboard, planner, topic progress). See `docs/plan.md`.
