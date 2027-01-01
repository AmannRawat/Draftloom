const FORBIDDEN_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;

export function toSafeFilename(rawTitle = '', extension = '') {
  const cleaned = String(rawTitle)
    .replace(FORBIDDEN_FILENAME_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '');

  const base = cleaned || 'Untitled Document';
  if (!extension) {
    return base;
  }
  const normalizedExt = extension.startsWith('.') ? extension : `.${extension}`;
  return `${base}${normalizedExt}`;
}

function applyMarks(text, marks = []) {
  if (!text) return '';
  let result = text;

  for (const mark of marks) {
    switch (mark?.type) {
      case 'code': {
        const fence = result.includes('`') ? '``' : '`';
        result = `${fence}${result}${fence}`;
        break;
      }
      case 'bold':
        result = `**${result}**`;
        break;
      case 'italic':
        result = `*${result}*`;
        break;
      case 'underline':
        // Standard Markdown has no underline syntax; preserve with inline HTML
        result = `<u>${result}</u>`;
        break;
      case 'strike':
        result = `~~${result}~~`;
        break;
      default:
        break;
    }
  }

  return result;
}

function serializeInline(nodes = []) {
  let out = '';
  for (const node of nodes) {
    if (!node) continue;
    if (node.type === 'text') {
      out += applyMarks(node.text || '', node.marks);
    } else if (node.type === 'hardBreak') {
      out += '  \n';
    }
  }
  return out;
}

function serializeBlock(node, listContext = null) {
  if (!node) return '';

  switch (node.type) {
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 3);
      return `${'#'.repeat(level)} ${serializeInline(node.content)}`;
    }
    case 'paragraph':
      return serializeInline(node.content);
    case 'bulletList': {
      const items = (node.content || []).map((item) =>
        serializeListItem(item, '- ')
      );
      return items.join('\n');
    }
    case 'orderedList': {
      const start = Number(node.attrs?.start) || 1;
      const items = (node.content || []).map((item, idx) =>
        serializeListItem(item, `${start + idx}. `)
      );
      return items.join('\n');
    }
    case 'blockquote': {
      const inner = serializeBlocks(node.content || []);
      return inner
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n');
    }
    case 'codeBlock': {
      const code = (node.content || [])
        .map((child) => child.text || '')
        .join('');
      const lang = node.attrs?.language || '';
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case 'horizontalRule':
      return '---';
    case 'listItem':
      return serializeListItem(node, listContext || '- ');
    default:
      return serializeInline(node.content);
  }
}

function serializeListItem(item, prefix) {
  const children = item?.content || [];
  if (children.length === 0) return prefix.trimEnd();

  const indent = ' '.repeat(prefix.length);
  const parts = children.map((child) => serializeBlock(child));
  const combined = parts.join('\n\n').split('\n');

  return combined
    .map((line, index) => (index === 0 ? `${prefix}${line}` : `${indent}${line}`))
    .join('\n');
}

function serializeBlocks(nodes = []) {
  const blocks = [];
  for (const node of nodes) {
    const rendered = serializeBlock(node);
    if (rendered !== '') {
      blocks.push(rendered);
    }
  }
  return blocks.join('\n\n');
}

export function tiptapJsonToMarkdown(doc) {
  if (!doc || doc.type !== 'doc' || !Array.isArray(doc.content)) {
    return '';
  }
  const body = serializeBlocks(doc.content);
  return body ? `${body}\n` : '';
}

export function downloadMarkdownFile(doc, title) {
  const markdown = tiptapJsonToMarkdown(doc);
  const filename = toSafeFilename(title, 'md');
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Revoke after the browser initiates the download
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

export function exportDocumentAsPdf(title) {
  const previousTitle = document.title;
  const exportTitle = toSafeFilename(title);
  document.title = exportTitle;

  let restored = false;
  const restoreTitle = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener('afterprint', restoreTitle);
  };

  window.addEventListener('afterprint', restoreTitle);
  try {
    window.print();
  } finally {
    // Fallback restore in case a browser does not reliably fire afterprint
    setTimeout(restoreTitle, 1000);
  }
}

