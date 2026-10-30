-- Sign-in only needs the provider identity; stop keeping the provider's tokens.
UPDATE "accounts" SET "access_token" = NULL, "refresh_token" = NULL, "id_token" = NULL, "session_state" = NULL;
