export const CLASS_LIST = [
  'Play Group',
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
];

export const CLASS_GROUPS = {
  'Play Group': ['play group', 'playgroup', 'play', 'pg', 'p.g.', 'p.g'],
  'Nursery': ['nursery', 'nur', 'nursury'],
  'LKG': ['lkg', 'l.k.g.', 'l.k.g', 'l k g'],
  'UKG': ['ukg', 'u.k.g.', 'u.k.g', 'u k g'],
  'Class 1': ['1', 'i', 'class 1', 'class i', 'std 1', 'std i', '1st', 'class 1st'],
  'Class 2': ['2', 'ii', 'class 2', 'class ii', 'std 2', 'std ii', '2nd', 'class 2nd'],
  'Class 3': ['3', 'iii', 'class 3', 'class iii', 'std 3', 'std iii', '3rd', 'class 3rd'],
  'Class 4': ['4', 'iv', 'class 4', 'class iv', 'std 4', 'std iv', '4th', 'class 4th'],
  'Class 5': ['5', 'v', 'class 5', 'class v', 'std 5', 'std v', '5th', 'class 5th'],
  'Class 6': ['6', 'vi', 'class 6', 'class vi', 'std 6', 'std vi', '6th', 'class 6th'],
  'Class 7': ['7', 'vii', 'class 7', 'class vii', 'std 7', 'std vii', '7th', 'class 7th'],
  'Class 8': ['8', 'viii', 'class 8', 'class viii', 'std 8', 'std viii', '8th', 'class 8th'],
};

export const normalizeClassName = (cls) => {
  if (!cls) return '';
  const clean = String(cls).trim().toLowerCase().replace(/\s+/g, ' ');
  for (const [canonical, aliases] of Object.entries(CLASS_GROUPS)) {
    if (canonical.toLowerCase() === clean || aliases.includes(clean)) {
      return canonical;
    }
  }
  return String(cls).trim();
};

export const isClassMatch = (itemClass, filter) => {
  if (!filter || filter === 'All') return true;
  if (!itemClass) return false;
  return normalizeClassName(itemClass).toLowerCase() === normalizeClassName(filter).toLowerCase();
};
