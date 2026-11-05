/**
 * Operators are the email addresses listed in ADMIN_EMAILS (comma separated). They can see
 * and answer everyone's feedback. Matching ignores case and spaces.
 */
export function isAdminEmail(
  email: string | null | undefined,
  list: string | undefined = process.env.ADMIN_EMAILS,
): boolean {
  if (!email || !list) return false;
  const wanted = email.trim().toLowerCase();
  return list
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(wanted);
}
