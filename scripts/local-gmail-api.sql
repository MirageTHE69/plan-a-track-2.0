alter table auth.smtp_settings
  add column if not exists gmail_credentials bytea,
  add column if not exists gmail_sender text,
  add column if not exists gmail_revision integer not null default 0;
