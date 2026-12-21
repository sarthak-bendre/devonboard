// Extra edge cases found while reviewing the Code0-generated splitter.
const { splitMarkdownIntoSections } = require('../src/utils/markdownSections');

describe('splitMarkdownIntoSections (review cases)', () => {
  it('keeps "# comment" lines inside a bash code block in the body (README example)', () => {
    const md = '## Setup\n```bash\n# install dependencies\nnpm install\n```\n## Run\nnpm run dev';

    expect(splitMarkdownIntoSections(md)).toEqual([
      { heading: 'Setup', body: '```bash\n# install dependencies\nnpm install\n```', order: 0 },
      { heading: 'Run', body: 'npm run dev', order: 1 },
    ]);
  });

  it('normalises Windows line endings inside multi-line bodies (no stray \\r saved)', () => {
    const [section] = splitMarkdownIntoSections('# Setup\r\nline one\r\nline two\r\n');

    expect(section.body).toBe('line one\nline two');
  });

  it('gives a heading with no text a fallback name (DocSection.heading is required)', () => {
    const sections = splitMarkdownIntoSections('#\nSome text\n## ##\nMore');

    expect(sections.map((s) => s.heading)).toEqual(['Untitled section', 'Untitled section']);
  });

  it('treats a line indented 4+ spaces as code, not a heading', () => {
    expect(splitMarkdownIntoSections('# Real\n    # indented code')).toEqual([
      { heading: 'Real', body: '# indented code', order: 0 },
    ]);
  });

  it('keeps everything after an unclosed code fence in the same section', () => {
    const sections = splitMarkdownIntoSections('# A\n```\n# not heading\n## still code');

    expect(sections).toHaveLength(1);
    expect(sections[0].body).toContain('## still code');
  });

  it('handles all heading levels 1-6 and ignores level 7', () => {
    const md = '# 1\n## 2\n### 3\n#### 4\n##### 5\n###### 6\n####### 7';

    expect(splitMarkdownIntoSections(md).map((s) => s.heading)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
    ]);
  });
});
