const { splitMarkdownIntoSections } = require('../src/utils/markdownSections');

describe('splitMarkdownIntoSections', () => {
  it('returns an empty array for empty or whitespace-only input', () => {
    expect(splitMarkdownIntoSections('')).toEqual([]);
    expect(splitMarkdownIntoSections('   \r\n\t')).toEqual([]);
  });

  it('creates one Introduction section for a document without headings', () => {
    expect(splitMarkdownIntoSections('Plain text\nMore text')).toEqual([
      { heading: 'Introduction', body: 'Plain text\nMore text', order: 0 },
    ]);
  });

  it('puts text before the first heading in an Introduction section', () => {
    expect(splitMarkdownIntoSections('Welcome here.\n\n# Setup\nInstall it')).toEqual([
      { heading: 'Introduction', body: 'Welcome here.', order: 0 },
      { heading: 'Setup', body: 'Install it', order: 1 },
    ]);
  });

  it('skips whitespace before the first heading', () => {
    expect(splitMarkdownIntoSections('  \r\n\r\n## Setup\r\nReady')).toEqual([
      { heading: 'Setup', body: 'Ready', order: 0 },
    ]);
  });

  it('does not parse headings inside backtick or tilde fenced code blocks', () => {
    const markdown =
      '# Guide\n' +
      '```js\n' +
      '# not a heading\n' +
      '~~~\n' +
      '```\n' +
      '~~~md\n' +
      '## also not a heading\n' +
      '~~~';

    expect(splitMarkdownIntoSections(markdown)).toEqual([
      {
        heading: 'Guide',
        body:
          '```js\n' +
          '# not a heading\n' +
          '~~~\n' +
          '```\n' +
          '~~~md\n' +
          '## also not a heading\n' +
          '~~~',
        order: 0,
      },
    ]);
  });

  it('keeps consecutive headings and gives the first heading an empty body', () => {
    expect(splitMarkdownIntoSections('# First\n## Second\nText')).toEqual([
      { heading: 'First', body: '', order: 0 },
      { heading: 'Second', body: 'Text', order: 1 },
    ]);
  });

  it('handles Windows line endings', () => {
    expect(splitMarkdownIntoSections('# Setup\r\n\r\nInstall the app\r\n')).toEqual([
      { heading: 'Setup', body: 'Install the app', order: 0 },
    ]);
  });

  it('does not treat hashtag text as a heading and strips closing hashes', () => {
    expect(splitMarkdownIntoSections('#hashtag\n\n## Setup ##\nDetails')).toEqual([
      { heading: 'Introduction', body: '#hashtag', order: 0 },
      { heading: 'Setup', body: 'Details', order: 1 },
    ]);
  });
});
