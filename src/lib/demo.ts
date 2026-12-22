export const demoPeople = [
  {
    name: 'Alex Morgan',
    handle: 'alexm',
    amount: 824000,
    change: '+2',
    initials: 'AM',
  },
  {
    name: 'Sam Rivera',
    handle: 'samr',
    amount: 685000,
    change: '−1',
    initials: 'SR',
  },
  {
    name: 'Jordan Lee',
    handle: 'jordan',
    amount: 542000,
    change: '+1',
    initials: 'JL',
  },
  {
    name: 'Taylor Okafor',
    handle: 'taylor',
    amount: 317500,
    change: '—',
    initials: 'TO',
  },
  {
    name: 'Casey Adams',
    handle: 'casey',
    amount: 246000,
    change: '—',
    initials: 'CA',
  },
  {
    name: 'Drew Park',
    handle: 'drew',
    amount: 156000,
    change: '—',
    initials: 'DP',
  },
];
const demoDays = [
  ['Jun 1', 34000, 120000],
  ['Jun 4', 43000, 150000],
  ['Jun 7', 27000, 100500],
  ['Jun 10', 63000, 240000],
  ['Jun 13', 60000, 190000],
  ['Jun 16', 93000, 300000],
  ['Jun 19', 75000, 260000],
  ['Jun 22', 125000, 430000],
  ['Jun 25', 120000, 400000],
  ['Jun 28', 184000, 580000],
] as const;

export const demoPoints = demoDays.map(([day, personal]) => ({
  day,
  total: String(personal),
}));
export const demoGroupPoints = demoDays.map(([day, , group]) => ({
  day,
  total: String(group),
}));
