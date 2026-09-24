# Workflows

Recipes for common requests. Every command takes `--json`. Say what changed at the end.

## Daily briefing

"What should I do today?" / "Plan my day"

1. `offerloop today --json`
2. Summarise, most important first:
   - interviews in the next few days
   - pending plan tasks, with the estimated time and the total against the day's budget
   - how many revisions are due
   - follow-ups due
   - waiting email suggestions
3. If `pace.status` is `behind`, say so in one sentence, with the numbers.
4. If the user has less time than planned, run `plan regenerate --budget <minutes>`, then summarise the new plan.

## Logging practice

- **"Did two sum, clean, 20 min":** run `attempt "two sum" clean --minutes 20`, then repeat the next review date from `message` or `nextReviewDate`.
- **Several problems at once:** run one `attempt` per problem.
- **Something the user did on an earlier day:** add `--date yesterday` (or whatever day they said).
- **A problem that isn't in the bank:** run `problems add "<title>" --difficulty <d>`, then log the attempt. If the user didn't say the difficulty, ask.
- **A system design session:** run `practice log "<question>" --rating <1-5> --missed "<what they missed>"`.
- **"Reviewed caching, feel good about it":** run `concepts review caching --confidence 4`.

## Applications and follow-ups

- **"Applied to Stripe, backend role, via Priya":**
  1. Run `applications add Stripe "Backend Engineer" --source referral`. The company is created if it's new; say so.
  2. Offer to add Priya: `contacts add "Priya" --company Stripe --relationship referrer`.
  3. Set a follow-up if the user wants one: `applications follow-up stripe --on +7d`.
- **"Recruiter called, moving to onsite":** run `applications move stripe onsite`.
- **"Followed up with Stripe":** run `applications follow-up stripe --done`. Add `--again-in-days 7` if the user wants another reminder.
- **"Who haven't I heard back from?":**
  1. Run `applications list --json`.
  2. Look at open stages (`applied`, `recruiter_screen`, `technical_screen`) whose `updatedAt` is more than about 10 days ago, and at overdue `nextFollowUpDate`s.
  3. List them, oldest first.

## Interview prep

"I have a Stripe onsite Friday, prep me"

1. If the interview doesn't exist yet, run `interviews add stripe --round <type> --date fri [--time HH:MM]`. Ask which round type if the user didn't say.
2. Run `interviews show stripe --json`. It gives the checklist, the patterns to revise and the linked stories.
3. Build the prep, depending on the round type:
   - **`dsa`:**
     - Run `problems list --pattern "<p>" --json` for each pattern to revise, or the weakest from `stats` if there are none.
     - Suggest 3–5 problems: due or in-progress ones first, then problems not yet mastered.
   - **`system_design`:** suggest the concepts at the top of `concepts list --needs-review --json`, and questions from `questions list --unpractised`.
   - **`behavioral` / `hiring_manager`:**
     - Look at the linked stories; if there are none, run `stories list --json` and pick by tags.
     - Link the chosen stories with `interviews stories stripe "<title>" "<title>"`.
4. Add concrete prep items: `interviews checklist add stripe "Redo LRU cache"`.
5. After the interview, record how it went: `interviews update stripe --outcome passed --feedback "<notes>"`.

## Turning notes into a STAR story

1. Draft situation, task, action and result from what the user wrote. Keep their words, facts and numbers; don't invent anything.
2. Show the draft briefly, then save it with `stories add "<title>" --situation … --task … --action … --result … --tags leadership --tags impact`. Use `@file` for long fields.
3. If it's for a specific interview, link it: `interviews stories <interview> "<title>"`.

## Email inbox

"Any new job emails?"

1. Run `inbox sync`. If it fails with exit 5 or `upstream_error`, pass on the message: Gmail may need reconnecting in the app.
2. Run `inbox list --json`. For each suggestion, show the email subject and the proposed change.
3. Approve clear matches with `inbox approve <id>`. To correct one first, add `--role`, `--stage` or `--company-name`. Reject noise with `inbox reject <id>`.
4. Ask only when it's unclear which company or role an email refers to.

## Weekly review

"How did my week go?"

1. Run `weekly --json` (and `stats --json` for trends).
2. Report:
   - tasks done and time actual against planned
   - problems started and solved clean
   - system design sessions
   - pipeline changes
   - the weakest pattern
3. If the user shares reflections, save them with `weekly reflect --went-well "…" --to-improve "…" --next-week-focus "…"`.

## Offers

"Compare my offers"

1. Run `offers list --json`.
2. Compare `annual` and `firstYear`, and note the deadlines. `bestAnnual` and `bestFirstYear` are only set when the currencies match; don't convert currencies yourself.
3. To record an offer: `offers add stripe --currency USD --base 200000 --equity 400000 --vesting-years 4 --sign-on 20000 --deadline 2026-10-15`.
