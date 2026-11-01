# Troubleshooting

## Exit codes

| Code | Meaning | Typical `error.code` |
| --- | --- | --- |
| 0 | Success | |
| 1 | Unexpected error | |
| 2 | Invalid input: a bad flag or value, an ambiguous name, a missing `--yes` | `invalid_input`, `ambiguous`, `confirmation_required`, `usage` |
| 3 | Not found | `not_found`, `unknown_operation` |
| 4 | Not allowed | `unauthorized`, `not_signed_in`, `forbidden`, `onboarding_required` |
| 5 | The app, or a service it uses, is unavailable | `unreachable`, `upstream_error`, `rate_limited`, `internal` |

## Common problems

- **`unauthorized` / `not_signed_in`:**
  1. Run `prepareloop login`. It prints a link and a code.
  2. Ask the user to open the link, check the code and approve.
  3. The command finishes on its own once they approve.
- **`forbidden`:** the token is read-only. Run `prepareloop login` again and ask the user to
  choose **Read and change**.
- **`onboarding_required`:** the user hasn't finished the first-run questions. Ask them to
  open the app in a browser.
- **`ambiguous`:** `error.candidates` lists the matches with ids. Show them to the user and
  ask which one they mean, then retry with the id.
- **`not_found`:** check the spelling, or use `prepareloop search <text>`. Records belonging
  to other users are never visible, by design.
- **`confirmation_required`:** a destructive command was run without `--yes`.
- **`unreachable`:** the app isn't running, or the URL is wrong. `prepareloop status` shows
  which URL and profile are in use. In development the app runs on
  `http://localhost:3000` (start it with `npm run dev` or `docker compose up`).
- **`unknown_operation`:** the app is older than the CLI. Update the app, or run
  `prepareloop doctor`.
- **`rate_limited`:** too many requests in a minute. Wait a moment before retrying.
- **A "newer app" warning** on stderr: run `prepareloop upgrade`.

## Several apps (profiles)

`prepareloop login --profile prod --url https://…` saves a second app, such as a deployed one.
Use `--profile prod` on any command, or make it the default with `prepareloop profile use prod`.
The `PREPARELOOP_URL` and `PREPARELOOP_TOKEN` environment variables override both.

## Checking the setup

`prepareloop doctor --json` lists each check with a suggested fix. The checks cover:

- Node.js version
- the credentials file's permissions
- whether the app is reachable
- version compatibility between the CLI and the app
- the account, onboarding and token expiry
- whether the installed skill is current
