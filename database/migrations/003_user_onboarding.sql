ALTER TABLE users
  ADD COLUMN onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE AFTER must_change_password;

UPDATE users SET onboarding_completed = TRUE WHERE onboarding_completed = FALSE;
