export const DEFAULT_MAX_TEXT_LENGTH = 20_000;

const CELL_SEPARATOR = '\uE000';


// Macros that render generated content (no authored text inside): dropped entirely.
// Every other macro keeps its body, because layout macros (section, column, tabs, details...)
// usually wrap the real content of the page.
const EMPTY_CONTENT_MACROS = new Set([
  'toc',
  'toc-zone',
  'children',
  'pagetree',
  'recently-updated',
  'contentbylabel',
  'jira',
  'jiraissues',
  'include',
  'excerpt-include',
  'livesearch',
  'gallery',
  'attachments',
  'anchor',
  'profile',
  'create-from-template',
  'blog-posts',
  'popular-labels',
  'space-details',
]);

const INDENT = '\uE001';

const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  ndash: '–',
  mdash: '—',
  hellip: '...',
  bull: '-',
  copy: '©',
  reg: '®',
  trade: '™',
};

function decodeHtmlEntities(text) {
  return text
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return '';
      return String.fromCodePoint(code);
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return '';
      return String.fromCodePoint(code);
    })
    .replace(/&([a-zA-Z]+|#39);/g, (match, name) => {
      const key = name.toLowerCase();
      return Object.hasOwn(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : match;
    });
}

function escapePlainCode(raw) {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Leading whitespace is the structure of code, YAML and nested lists: protect it from the
// whitespace collapsing below and restore it at the very end.
function preserveIndent(text) {
  return String(text)
    .split('\n')
    .map((line) => line.replace(/^[ \t]+/, (ws) => INDENT.repeat(ws.replace(/\t/g, '    ').length)))
    .join('\n');
}

function extractAttr(attrs, attrName) {
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = attrs.match(new RegExp(`${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return (match?.[1] ?? match?.[2] ?? '').trim();
}

function processConfluenceMacros(input) {
  let result = input
    .replace(/<ac:plain-text-body[^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/ac:plain-text-body>/gi, (_m, code) =>
      `\n${preserveIndent(escapePlainCode(code))}\n`
    )
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_m, cdata) => escapePlainCode(cdata));

  // Resolve innermost macros outward so nested known macros (e.g. expand -> info) work cleanly.
  const macroPattern =
    /<ac:(structured-)?macro\b([^>]*)>((?:(?!<ac:(?:structured-)?macro\b)[\s\S])*?)<\/ac:(?:structured-)?macro>/gi;

  for (let pass = 0; pass < 8; pass += 1) {
    let changed = false;
    result = result.replace(macroPattern, (_match, _structured, attrs, inner) => {
      changed = true;
      const macroName = extractAttr(attrs, 'ac:name').toLowerCase();
      if (EMPTY_CONTENT_MACROS.has(macroName)) {
        return '\n';
      }
      const cleanedInner = inner.replace(/<ac:parameter\b[^>]*>[\s\S]*?<\/ac:parameter>/gi, '');
      return `\n${cleanedInner}\n`;
    });
    if (!changed) break;
  }

  return result
    .replace(/<ac:(structured-)?macro\b[^>]*\/>/gi, ' ')
    .replace(/<ac:parameter\b[^>]*>[\s\S]*?<\/ac:parameter>/gi, '')
    .replace(/<ac:parameter\b[^>]*\/>/gi, '');
}

function processImagesAndLinks(input) {
  return input
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_m, attrs, inner) => {
      const href = extractAttr(attrs, 'href');
      const label = inner.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      if (!/^https?:\/\//i.test(href)) return inner;
      if (!label || label === href) return ` ${href} `;
      return `${inner} (${href})`;
    })
    .replace(/<ac:image\b([^>]*)>[\s\S]*?<\/ac:image>/gi, (_m, attrs) => {
      const alt = extractAttr(attrs, 'ac:alt') || extractAttr(attrs, 'ac:title');
      return alt ? `\n[Image: ${alt}]\n` : ' ';
    })
    .replace(/<ac:image\b([^>]*)\/>/gi, (_m, attrs) => {
      const alt = extractAttr(attrs, 'ac:alt') || extractAttr(attrs, 'ac:title');
      return alt ? `\n[Image: ${alt}]\n` : ' ';
    })
    .replace(/<img\b([^>]*)\/?>/gi, (_m, attrs) => {
      const alt = extractAttr(attrs, 'alt') || extractAttr(attrs, 'title');
      return alt ? ` [Image: ${alt}] ` : ' ';
    })
    .replace(/<ac:link\b[^>]*>([\s\S]*?)<\/ac:link>/gi, (match, inner) => {
      if (/<ac:(?:plain-text-link-body|link-body)/i.test(inner)) {
        return inner;
      }
      const pageTitle = extractAttr(inner, 'ri:content-title');
      return pageTitle || match;
    });
}

function replaceTagBlocks(input, tagName, replacer) {
  const lower = input.toLowerCase();
  const openPrefix = `<${tagName.toLowerCase()}`;
  const closeTag = `</${tagName.toLowerCase()}>`;
  let out = '';
  let cursor = 0;

  while (cursor < input.length) {
    const start = lower.indexOf(openPrefix, cursor);
    if (start === -1) {
      out += input.slice(cursor);
      break;
    }
    const boundaryChar = lower[start + openPrefix.length];
    const isValidBoundary =
      boundaryChar === '>' ||
      boundaryChar === '/' ||
      boundaryChar === ' ' ||
      boundaryChar === '\t' ||
      boundaryChar === '\n' ||
      boundaryChar === '\r';
    if (!isValidBoundary) {
      out += input.slice(cursor, start + openPrefix.length);
      cursor = start + openPrefix.length;
      continue;
    }

    const openEnd = input.indexOf('>', start + openPrefix.length);
    if (openEnd === -1) {
      out += input.slice(cursor);
      break;
    }

    const closeStart = lower.indexOf(closeTag, openEnd + 1);
    if (closeStart === -1) {
      out += input.slice(cursor, openEnd + 1);
      cursor = openEnd + 1;
      continue;
    }

    out += input.slice(cursor, start);
    const inner = input.slice(openEnd + 1, closeStart);
    out += replacer(inner);
    cursor = closeStart + closeTag.length;
  }

  return out;
}

function convertConfluenceTasks(input) {
  const converted = replaceTagBlocks(input, 'ac:task', (inner) => {
    const isComplete = /<ac:task-status>\s*complete\s*<\/ac:task-status>/i.test(inner);
    const marker = isComplete ? '[x]' : '[ ]';
    const body = inner
      .replace(/<ac:task-id>[\s\S]*?<\/ac:task-id>/gi, '')
      .replace(/<ac:task-status>[\s\S]*?<\/ac:task-status>/gi, '')
      .replace(/<ac:task-body[^>]*>([\s\S]*?)<\/ac:task-body>/gi, '$1')
      .replace(/<(?:br|hr)\s*\/?>/gi, ' ')
      .replace(/<\/?(?:p|div)\b[^>]*>/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return `\n- ${marker} ${body}\n`;
  });
  return converted.replace(/<\/?ac:task-list\b[^>]*>/gi, '\n');
}

// Walks <ul>/<ol>/<li> with a stack so numbering and nesting survive: "1." for ordered lists,
// "-" for bullets, two spaces of indentation per nesting level.
function convertListItems(input) {
  const tagPattern = /<(\/?)(ol|ul|li)\b[^>]*>/gi;
  const stack = []; // { ordered, count }
  let liDepth = 0;
  let out = '';
  let cursor = 0;
  let match;

  const flattenInsideItem = (segment) =>
    liDepth > 0
      ? segment.replace(/<(?:br|hr)\s*\/?>/gi, ' ').replace(/<\/?(?:p|div)\b[^>]*>/gi, ' ')
      : segment;

  while ((match = tagPattern.exec(input)) !== null) {
    out += flattenInsideItem(input.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const closing = match[1] === '/';
    const tag = match[2].toLowerCase();

    if (tag === 'ol' || tag === 'ul') {
      if (closing) stack.pop();
      else stack.push({ ordered: tag === 'ol', count: 0 });
      if (closing || stack.length === 1) out += '\n';
    } else if (!closing) {
      const list = stack[stack.length - 1];
      let marker = '-';
      if (list) {
        list.count += 1;
        marker = list.ordered ? `${list.count}.` : '-';
      }
      const indent = INDENT.repeat(Math.max(0, stack.length - 1) * 2);
      out += `\n${indent}${marker} `;
      liDepth += 1;
    } else {
      liDepth = Math.max(0, liDepth - 1);
    }
  }
  out += flattenInsideItem(input.slice(cursor));
  return out;
}

function convertTableRows(input) {
  return input.replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, (_rowMatch, rowInner) => {
    const cells = [];
    rowInner.replace(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi, (_cellMatch, cellInner) => {
      const flatCell = cellInner
        .replace(/<(?:br|hr)\s*\/?>/gi, ' ')
        .replace(/<\/?(?:p|div|li|h[1-6]|blockquote)\b[^>]*>/gi, ' ');
      cells.push(flatCell);
      return '';
    });
    if (cells.length === 0) return '\n';
    return `\n${cells.join(CELL_SEPARATOR)}\n`;
  });
}

function formatTableLines(text) {
  return text
    .split('\n')
    .map((line) => {
      if (!line.includes(CELL_SEPARATOR)) {
        const m = line.match(new RegExp(`^[ \\t]*(${INDENT}*)([\\s\\S]*)$`));
        const rest = (m?.[2] ?? '').replace(/[ \t]+/g, ' ').trim();
        return rest ? (m?.[1] ?? '') + rest : '';
      }
      const cells = line
        .split(CELL_SEPARATOR)
        .map((cell) => cell.replace(/[ \t]+/g, ' ').trim());
      while (cells.length > 0 && cells[cells.length - 1] === '') {
        cells.pop();
      }
      return cells.filter(Boolean).join(' | ');
    })
    .join('\n');
}

function truncateAtBoundary(text, maxLength) {
  if (!Number.isInteger(maxLength) || maxLength <= 0 || text.length <= maxLength) {
    return text;
  }
  if (maxLength <= 3) {
    return text.slice(0, maxLength);
  }

  const limit = maxLength - 3;
  const slice = text.slice(0, limit);
  const lastSpace = Math.max(slice.lastIndexOf(' '), slice.lastIndexOf('\n'));
  const cut = lastSpace >= Math.floor(limit * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}...`;
}

/**
 * Converts Confluence storage XHTML into readable, bounded plain text
 * for PostgreSQL tsvector indexing and safe AI context (Task B06).
 */
export function htmlToPlainText(html = '', { maxLength = DEFAULT_MAX_TEXT_LENGTH } = {}) {
  if (!html) return '';

  let text = String(html).replace(/<!--[\s\S]*?-->/g, ' ');
  text = replaceTagBlocks(text, 'script', () => ' ');
  text = replaceTagBlocks(text, 'style', () => ' ');

  text = processConfluenceMacros(text);
  text = processImagesAndLinks(text);
  text = convertTableRows(text);
  text = convertConfluenceTasks(text);
  text = convertListItems(text);

  text = text
    // Breaks & horizontal rules
    .replace(/<(?:br|hr)\s*\/?>/gi, '\n')
    // Headings and block containers
    .replace(
      /<\/?(?:h[1-6]|p|div|blockquote|pre|section|article|header|footer|ul|ol|table|thead|tbody|tfoot|ac:rich-text-body|ac:plain-text-body|ac:task-list|ac:layout-cell|ac:layout-section|ac:layout)\b[^>]*>/gi,
      '\n'
    )
    // Strip all remaining inline HTML / Confluence XML tags without inserting extra spaces before punctuation
    .replace(/<\/?[a-zA-Z][^>]*>/g, '');

  text = text.replace(/\r\n?/g, '\n');
  text = decodeHtmlEntities(text);
  text = formatTableLines(text)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .replace(new RegExp(INDENT, 'g'), ' ');

  return truncateAtBoundary(text, maxLength);
}
