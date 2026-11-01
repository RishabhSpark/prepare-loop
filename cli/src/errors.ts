/** Exit codes (documented in docs/cli.md §4.1 and the skill's troubleshooting reference). */
export const EXIT = {
  ok: 0,
  error: 1,
  invalidInput: 2,
  notFound: 3,
  auth: 4,
  unavailable: 5,
} as const;

const BY_CODE: Record<string, number> = {
  invalid_input: EXIT.invalidInput,
  ambiguous: EXIT.invalidInput,
  confirmation_required: EXIT.invalidInput,
  usage: EXIT.invalidInput,
  not_found: EXIT.notFound,
  unknown_operation: EXIT.notFound,
  unauthorized: EXIT.auth,
  forbidden: EXIT.auth,
  onboarding_required: EXIT.auth,
  not_signed_in: EXIT.auth,
  access_denied: EXIT.auth,
  expired_token: EXIT.auth,
  unreachable: EXIT.unavailable,
  bad_response: EXIT.unavailable,
  internal: EXIT.unavailable,
  rate_limited: EXIT.unavailable,
  upstream_error: EXIT.unavailable,
};

export class CliError extends Error {
  readonly exitCode: number;
  constructor(
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "CliError";
    this.exitCode = BY_CODE[code] ?? EXIT.error;
  }
}

/** A short "what to do now" for the common failures. */
export function hintFor(code: string): string | null {
  switch (code) {
    case "unauthorized":
    case "not_signed_in":
    case "expired_token":
      return "Run `prepareloop login` to sign in.";
    case "forbidden":
      return "This token is read-only. Run `prepareloop login` and choose read + write.";
    case "onboarding_required":
      return "Open the app in a browser and finish onboarding first.";
    case "unreachable":
      return "Start the app (`npm run dev` or `docker compose up`) or check the URL with `prepareloop status`.";
    case "unknown_operation":
      return "The app is older than this CLI. Update the app, or use a matching CLI version.";
    case "confirmation_required":
      return "Re-run with --yes to confirm.";
    default:
      return null;
  }
}
