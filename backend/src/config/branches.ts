export const BRANCH_DEEPCUT_ID = 'branch-deepcut-001';
export const BRANCH_FARNBOROUGH_ID = 'branch-farnborough-001';
export const BRANCH_CAMBERLEY_ID = BRANCH_FARNBOROUGH_ID;

export const DEFAULT_BRANCHES = [
  {
    id: BRANCH_DEEPCUT_ID,
    name: 'Deepcut',
    slug: 'deepcut',
    address: '67 Deepcut Bridge Road, Deepcut, Farnborough, Surrey, GU16 6QP',
    phone: '+44 1235 611707',
    city: 'Deepcut',
    hours: 'Daily 4:00 PM – 10:00 PM',
  },
  {
    id: BRANCH_FARNBOROUGH_ID,
    name: 'Farnborough',
    slug: 'farnborough',
    address: '12 High Street, Farnborough, Hampshire, GU14 7NA',
    phone: '+44 1235 611707',
    city: 'Farnborough',
    hours: 'Daily 4:00 PM – 10:00 PM',
  },
] as const;

export const DEFAULT_BRANCH_ID = BRANCH_DEEPCUT_ID;
