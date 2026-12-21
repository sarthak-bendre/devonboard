/** Title, optional description and actions, used at the top of pages and tabs. */
export default function PageHeader({ title, description, actions, as: Heading = 'h1' }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <Heading
          className={`font-semibold tracking-tight text-slate-900 ${Heading === 'h1' ? 'text-2xl' : 'text-lg'}`}
        >
          {title}
        </Heading>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
