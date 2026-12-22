// Where each role lands after login, and which links it sees in the navigation.
export const HOME_BY_ROLE = {
  lead: '/lead/projects',
  developer: '/dev/onboarding',
};

export const NAV_BY_ROLE = {
  lead: [{ to: '/lead/projects', label: 'Projects' }],
  developer: [
    { to: '/dev/onboarding', label: 'My onboarding' },
    { to: '/dev/ask', label: 'Ask the docs' },
  ],
};

export const ROLE_LABEL = { lead: 'Team lead', developer: 'Developer' };
