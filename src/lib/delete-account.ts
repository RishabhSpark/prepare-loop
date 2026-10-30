/** What the person types to confirm deleting their account (compared case-insensitively). */
export const DELETE_ACCOUNT_PHRASE = "delete my account";

export const isDeleteConfirmation = (typed: string) =>
  typed.trim().toLowerCase() === DELETE_ACCOUNT_PHRASE;
