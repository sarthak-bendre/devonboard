// Two-column layout for login/register: product story on the left, form on the right.
import Logo from '../components/Logo';

const POINTS = [
  ['Structured plans', 'Ordered steps with dependencies, so new joiners always know what is next.'],
  [
    'Answers from your docs',
    'Ask a question, get an answer grounded in the project docs, with sources.',
  ],
  ['See who is stuck', 'Leads see progress, blockers and bottleneck steps at a glance.'],
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <Logo />
        <div>
          <h2 className="max-w-md text-3xl leading-tight font-semibold">
            Onboard developers in days, not weeks.
          </h2>
          <ul className="mt-8 space-y-5">
            {POINTS.map(([heading, text]) => (
              <li key={heading} className="flex gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-indigo-400" />
                <div>
                  <p className="font-medium">{heading}</p>
                  <p className="text-sm text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-slate-500">
          MERN · Gemini · Built for the Frigga Cloud assessment
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 text-slate-900 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
