// Renders markdown written by leads.
// Safe by default: react-markdown does not render raw HTML, and its default URL
// transform removes dangerous links such as "javascript:...".
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm'; // tables, task lists, strikethrough, autolinks

const components = {
  // Links in docs open in a new tab and do not give the new page access to ours.
  // (Only href/title/children are passed on: react-markdown also sends a `node` prop.)
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

export default function MarkdownView({ children, className = '' }) {
  return (
    <div
      className={`prose prose-slate prose-sm max-w-none prose-pre:bg-slate-900 prose-code:before:content-none prose-code:after:content-none ${className}`}
    >
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </Markdown>
    </div>
  );
}
