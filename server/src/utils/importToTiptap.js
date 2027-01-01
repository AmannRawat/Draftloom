import path from 'path';
import { marked } from 'marked';
import { AppError } from './AppError.js';
import { MAX_TITLE_LENGTH } from '../services/documentService.js';

export function deriveSafeTitle(originalname = '') {
  const baseName = path.basename(originalname.replace(/\\/g, '/'));
  const ext = path.extname(baseName);
  const withoutExt = ext ? baseName.slice(0, -ext.length) : baseName;
  const cleaned = withoutExt
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return 'Imported Document';
  }
  return cleaned.slice(0, MAX_TITLE_LENGTH);
}

export function decodeAndValidateTextBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('Uploaded file is empty.', 400);
  }

  // Reject binary files containing null bytes
  if (buffer.includes(0)) {
    throw new AppError('Binary files are not supported. Upload plain text (.txt or .md).', 400);
  }

  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  if (!text.trim()) {
    throw new AppError('Uploaded file contains no readable text.', 400);
  }

  // Reject buffers with excessive control characters (excluding \t, \n, \r)
  let controlCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (
      (code < 32 && code !== 9 && code !== 10 && code !== 13) ||
      code === 65533 // Unicode replacement character
    ) {
      controlCount += 1;
    }
  }
  if (controlCount / text.length > 0.05) {
    throw new AppError('File does not appear to be valid UTF-8 text.', 400);
  }

  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function makeTextNode(text, marks = []) {
  const node = { type: 'text', text };
  if (marks.length > 0) {
    node.marks = marks.map((type) => ({ type }));
  }
  return node;
}

export function convertTxtToTiptap(text) {
  const blocks = text.split(/\n{2,}/);
  const content = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    const inline = [];

    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].length > 0) {
        inline.push(makeTextNode(lines[i]));
      }
      if (i < lines.length - 1) {
        inline.push({ type: 'hardBreak' });
      }
    }

    if (inline.length > 0) {
      content.push({ type: 'paragraph', content: inline });
    }
  }

  return {
    type: 'doc',
    content: content.length > 0 ? content : [{ type: 'paragraph' }],
  };
}

function inlineTokensToNodes(tokens = [], activeMarks = []) {
  const nodes = [];

  for (const token of tokens) {
    switch (token.type) {
      case 'text': {
        if (token.tokens && token.tokens.length > 0) {
          nodes.push(...inlineTokensToNodes(token.tokens, activeMarks));
        } else if (token.text) {
          nodes.push(makeTextNode(token.text, activeMarks));
        }
        break;
      }
      case 'strong': {
        const nextMarks = activeMarks.includes('bold')
          ? activeMarks
          : [...activeMarks, 'bold'];
        nodes.push(...inlineTokensToNodes(token.tokens || [], nextMarks));
        break;
      }
      case 'em': {
        const nextMarks = activeMarks.includes('italic')
          ? activeMarks
          : [...activeMarks, 'italic'];
        nodes.push(...inlineTokensToNodes(token.tokens || [], nextMarks));
        break;
      }
      case 'del': {
        const nextMarks = activeMarks.includes('strike')
          ? activeMarks
          : [...activeMarks, 'strike'];
        nodes.push(...inlineTokensToNodes(token.tokens || [], nextMarks));
        break;
      }
      case 'codespan': {
        if (token.text) {
          const nextMarks = activeMarks.includes('code')
            ? activeMarks
            : [...activeMarks, 'code'];
          nodes.push(makeTextNode(token.text, nextMarks));
        }
        break;
      }
      case 'br': {
        nodes.push({ type: 'hardBreak' });
        break;
      }
      case 'link': {
        // Editor does not register link mark; keep link text safely as plain text
        if (token.tokens && token.tokens.length > 0) {
          nodes.push(...inlineTokensToNodes(token.tokens, activeMarks));
        } else if (token.text) {
          nodes.push(makeTextNode(token.text, activeMarks));
        }
        break;
      }
      case 'html': {
        // Never execute or render raw HTML — preserve strictly as plain text
        if (token.raw) {
          nodes.push(makeTextNode(token.raw, activeMarks));
        }
        break;
      }
      default: {
        const fallback = token.text || token.raw;
        if (fallback) {
          nodes.push(makeTextNode(fallback, activeMarks));
        }
      }
    }
  }

  return nodes;
}

function blockTokensToNodes(tokens = []) {
  const nodes = [];

  for (const token of tokens) {
    switch (token.type) {
      case 'space':
        break;
      case 'heading': {
        const level = Math.min(Math.max(token.depth || 1, 1), 3);
        const inline = inlineTokensToNodes(token.tokens || []);
        nodes.push({
          type: 'heading',
          attrs: { level },
          ...(inline.length > 0 ? { content: inline } : {}),
        });
        break;
      }
      case 'paragraph': {
        const inline = inlineTokensToNodes(token.tokens || []);
        if (inline.length > 0) {
          nodes.push({ type: 'paragraph', content: inline });
        }
        break;
      }
      case 'text': {
        const inline =
          token.tokens && token.tokens.length > 0
            ? inlineTokensToNodes(token.tokens)
            : token.text
              ? [makeTextNode(token.text)]
              : [];
        if (inline.length > 0) {
          nodes.push({ type: 'paragraph', content: inline });
        }
        break;
      }
      case 'list': {
        const listType = token.ordered ? 'orderedList' : 'bulletList';
        const items = (token.items || []).map((item) => {
          const itemChildren = blockTokensToNodes(item.tokens || []);
          const safeChildren =
            itemChildren.length > 0
              ? itemChildren
              : [
                  {
                    type: 'paragraph',
                    ...(item.text ? { content: [makeTextNode(item.text)] } : {}),
                  },
                ];
          // Ensure first child of listItem is a valid block
          return {
            type: 'listItem',
            content: safeChildren,
          };
        });

        if (items.length > 0) {
          nodes.push({ type: listType, content: items });
        }
        break;
      }
      case 'blockquote': {
        const children = blockTokensToNodes(token.tokens || []);
        if (children.length > 0) {
          nodes.push({ type: 'blockquote', content: children });
        }
        break;
      }
      case 'code': {
        nodes.push({
          type: 'codeBlock',
          ...(token.text ? { content: [makeTextNode(token.text)] } : {}),
        });
        break;
      }
      case 'hr': {
        nodes.push({ type: 'horizontalRule' });
        break;
      }
      case 'html': {
        const raw = (token.raw || '').trim();
        if (raw) {
          nodes.push({
            type: 'paragraph',
            content: [makeTextNode(raw)],
          });
        }
        break;
      }
      default: {
        const fallback = (token.text || token.raw || '').trim();
        if (fallback) {
          nodes.push({
            type: 'paragraph',
            content: [makeTextNode(fallback)],
          });
        }
      }
    }
  }

  return nodes;
}

export function convertMarkdownToTiptap(text) {
  const tokens = marked.lexer(text);
  const content = blockTokensToNodes(tokens);
  return {
    type: 'doc',
    content: content.length > 0 ? content : [{ type: 'paragraph' }],
  };
}

export function convertUploadedFileToDocument(file) {
  if (!file) {
    throw new AppError('Please attach a .txt or .md file to import.', 400);
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  const title = deriveSafeTitle(file.originalname);
  const text = decodeAndValidateTextBuffer(file.buffer);
  const content =
    ext === '.md' ? convertMarkdownToTiptap(text) : convertTxtToTiptap(text);

  return { title, content };
}
