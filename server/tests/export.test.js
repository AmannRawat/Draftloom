import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  tiptapJsonToMarkdown,
  toSafeFilename,
} from '../../client/src/utils/exportDocument.js';
import { convertMarkdownToTiptap } from '../src/utils/importToTiptap.js';

describe('Markdown Export Serializer', () => {
  it('generates safe filenames and handles blank titles', () => {
    assert.equal(toSafeFilename('Project Planning', 'md'), 'Project Planning.md');
    assert.equal(
      toSafeFilename('Q1: Plan / Notes? *Draft*', 'md'),
      'Q1 Plan Notes Draft.md'
    );
    assert.equal(toSafeFilename('   ', 'md'), 'Untitled Document.md');
  });

  it('serializes headings, inline marks, lists, blockquote, code, rule, and line breaks', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Title' }],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Section' }],
        },
        {
          type: 'heading',
          attrs: { level: 3 },
          content: [{ type: 'text', text: 'Sub' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' ' },
            { type: 'text', text: 'italic', marks: [{ type: 'italic' }] },
            { type: 'text', text: ' ' },
            { type: 'text', text: 'under', marks: [{ type: 'underline' }] },
            { type: 'text', text: ' ' },
            { type: 'text', text: 'code', marks: [{ type: 'code' }] },
            { type: 'hardBreak' },
            { type: 'text', text: 'next line' },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Alpha' }] },
              ],
            },
          ],
        },
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'First' }] },
              ],
            },
          ],
        },
        {
          type: 'blockquote',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Quote' }] },
          ],
        },
        {
          type: 'codeBlock',
          content: [{ type: 'text', text: 'const x = 1;' }],
        },
        { type: 'horizontalRule' },
      ],
    };

    const md = tiptapJsonToMarkdown(doc);
    assert.ok(md.includes('# Title'));
    assert.ok(md.includes('## Section'));
    assert.ok(md.includes('### Sub'));
    assert.ok(md.includes('**bold** *italic* <u>under</u> `code`  \nnext line'));
    assert.ok(md.includes('- Alpha'));
    assert.ok(md.includes('1. First'));
    assert.ok(md.includes('> Quote'));
    assert.ok(md.includes('```\nconst x = 1;\n```'));
    assert.ok(md.includes('---'));
  });

  it('round-trips supported Markdown structures through the importer', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Round Trip' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Strong', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' and ' },
            { type: 'text', text: 'emphasis', marks: [{ type: 'italic' }] },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'One' }] },
              ],
            },
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Two' }] },
              ],
            },
          ],
        },
      ],
    };

    const md = tiptapJsonToMarkdown(doc);
    const reimported = convertMarkdownToTiptap(md);

    assert.equal(reimported.type, 'doc');
    assert.equal(reimported.content[0].type, 'heading');
    assert.equal(reimported.content[0].attrs.level, 1);
    assert.equal(reimported.content[1].type, 'paragraph');
    assert.equal(reimported.content[2].type, 'bulletList');
    assert.equal(reimported.content[2].content.length, 2);
  });
});

