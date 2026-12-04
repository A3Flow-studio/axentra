/**
 * Converts Confluence storage XHTML into clean plain text for PostgreSQL tsvector indexing (Task B06).
 */
export function htmlToPlainText(html = '') {
  return String(html)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
