export const BRANCH_MAIN_ID = 'branch-main-001';
export const BRANCH_DOWNTOWN_ID = 'branch-downtown-001';

export const DEFAULT_BRANCHES = [
  {
    id: BRANCH_MAIN_ID,
    name: 'Main Branch',
    slug: 'main',
    address: '100 Main Street, City Center',
    phone: '+44 20 7946 0001',
    city: 'London',
    hours: 'Daily 11:00 AM – 11:00 PM',
  },
  {
    id: BRANCH_DOWNTOWN_ID,
    name: 'Downtown Branch',
    slug: 'downtown',
    address: '250 Market Avenue, Downtown',
    phone: '+44 20 7946 0002',
    city: 'London',
    hours: 'Daily 11:00 AM – 11:00 PM',
  },
] as const;

export const DEFAULT_BRANCH_ID = BRANCH_MAIN_ID;
