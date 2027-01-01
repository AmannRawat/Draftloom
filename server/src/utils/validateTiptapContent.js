const MAX_CONTENT_BYTES = 512 * 1024; // 512 KB
const MAX_TREE_DEPTH = 25;
const MAX_NODE_COUNT = 20000;

const ALLOWED_NODE_TYPES = new Set([
  'doc',
  'paragraph',
  'heading',
  'text',
  'bulletList',
  'orderedList',
  'listItem',
  'hardBreak',
  'blockquote',
  'codeBlock',
  'horizontalRule',
]);

const ALLOWED_MARK_TYPES = new Set([
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateMarks(marks) {
  if (marks === undefined) return { valid: true };
  if (!Array.isArray(marks)) {
    return { valid: false, reason: 'Document marks must be an array.' };
  }
  for (const mark of marks) {
    if (!isPlainObject(mark) || typeof mark.type !== 'string') {
      return { valid: false, reason: 'Invalid mark entry in document content.' };
    }
    if (!ALLOWED_MARK_TYPES.has(mark.type)) {
      return { valid: false, reason: 'Document contains an unsupported formatting mark.' };
    }
  }
  return { valid: true };
}

function validateNode(node, depth, state) {
  if (depth > MAX_TREE_DEPTH) {
    return { valid: false, reason: 'Document nesting exceeds maximum allowed depth.' };
  }
  state.count += 1;
  if (state.count > MAX_NODE_COUNT) {
    return { valid: false, reason: 'Document contains too many elements.' };
  }
  if (!isPlainObject(node) || typeof node.type !== 'string') {
    return { valid: false, reason: 'Invalid element in document content.' };
  }
  if (!ALLOWED_NODE_TYPES.has(node.type)) {
    return { valid: false, reason: 'Document contains an unsupported block type.' };
  }

  if (node.type === 'text') {
    if (typeof node.text !== 'string') {
      return { valid: false, reason: 'Text nodes must contain string text.' };
    }
    const markCheck = validateMarks(node.marks);
    if (!markCheck.valid) return markCheck;
    return { valid: true };
  }

  if (node.type === 'heading' && node.attrs !== undefined) {
    if (!isPlainObject(node.attrs)) {
      return { valid: false, reason: 'Invalid heading attributes.' };
    }
    if (
      node.attrs.level !== undefined &&
      (typeof node.attrs.level !== 'number' ||
        !Number.isInteger(node.attrs.level) ||
        node.attrs.level < 1 ||
        node.attrs.level > 3)
    ) {
      return { valid: false, reason: 'Heading level must be 1, 2, or 3.' };
    }
  }

  if (node.marks !== undefined) {
    const markCheck = validateMarks(node.marks);
    if (!markCheck.valid) return markCheck;
  }

  if (node.content !== undefined) {
    if (!Array.isArray(node.content)) {
      return { valid: false, reason: 'Node content must be an array.' };
    }
    for (const child of node.content) {
      const childCheck = validateNode(child, depth + 1, state);
      if (!childCheck.valid) return childCheck;
    }
  }

  return { valid: true };
}

export function validateTiptapDocument(value) {
  if (!isPlainObject(value) || value.type !== 'doc') {
    return {
      valid: false,
      reason: 'Content must be a valid Tiptap document JSON.',
    };
  }

  let byteLength;
  try {
    byteLength = Buffer.byteLength(JSON.stringify(value), 'utf8');
  } catch {
    return {
      valid: false,
      reason: 'Content could not be serialized as valid JSON.',
    };
  }

  if (byteLength > MAX_CONTENT_BYTES) {
    return {
      valid: false,
      reason: 'Document content exceeds the maximum allowed size.',
    };
  }

  return validateNode(value, 0, { count: 0 });
}

export { MAX_CONTENT_BYTES };

