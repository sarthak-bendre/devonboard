/**
 * Split Markdown into sections by ATX headings (# through ######).
 * Fenced code blocks are preserved and their contents are not parsed as headings.
 */
const UNTITLED = 'Untitled section';

function splitMarkdownIntoSections(markdown) {
  if (typeof markdown !== 'string' || markdown.trim() === '') return [];

  // Review fix: convert Windows (\r\n) and old Mac (\r) line endings to \n first, so no
  // stray \r characters end up inside section bodies saved to the database.
  const normalized = markdown.replace(/\r\n?/g, '\n');
  const lines = normalized.match(/[^\n]*(?:\n|$)/g) || [];
  const sections = [];
  let introduction = [];
  let current = null;
  let fence = null;

  const addSection = (heading, bodyLines) => {
    sections.push({
      heading,
      body: bodyLines.join('').trim(),
      order: sections.length,
    });
  };

  for (let index = 0; index < lines.length; index++) {
    const lineWithEnding = lines[index];
    if (lineWithEnding === '') continue;

    const line = lineWithEnding.replace(/\n$/, '');
    const fenceOpening = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);

    if (fence) {
      if (current) current.body.push(lineWithEnding);
      else introduction.push(lineWithEnding);

      const closing = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
      if (closing && closing[1][0] === fence.character && closing[1].length >= fence.length) {
        fence = null;
      }
      continue;
    }

    if (fenceOpening) {
      fence = {
        character: fenceOpening[1][0],
        length: fenceOpening[1].length,
      };
      if (current) current.body.push(lineWithEnding);
      else introduction.push(lineWithEnding);
      continue;
    }

    const headingMatch = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*)|$)/);
    if (headingMatch) {
      if (current) addSection(current.heading, current.body);

      let heading = (headingMatch[2] || '').trim();
      if (/^#+$/.test(heading)) heading = '';
      else heading = heading.replace(/[ \t]+#+[ \t]*$/, '').trim();
      // Review fix: "#" or "## ##" has no text; DocSection.heading is required.
      if (heading === '') heading = UNTITLED;

      // Review fix: the generated code had two identical branches here; one is enough.
      if (!current && introduction.join('').trim() !== '') {
        addSection('Introduction', introduction);
        introduction = [];
      }

      current = { heading, body: [] };
      continue;
    }

    if (current) current.body.push(lineWithEnding);
    else introduction.push(lineWithEnding);
  }

  if (current) addSection(current.heading, current.body);
  else if (introduction.join('').trim() !== '') {
    addSection('Introduction', introduction);
  }

  return sections;
}

module.exports = { splitMarkdownIntoSections };
