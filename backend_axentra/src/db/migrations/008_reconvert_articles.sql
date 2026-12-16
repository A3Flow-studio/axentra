-- The HTML-to-text converter now keeps layout macros, list numbering, code indentation and link URLs.
-- Clearing source_version makes the next sync re-convert every synced article once.
UPDATE articles SET source_version = NULL WHERE is_demo = false;
