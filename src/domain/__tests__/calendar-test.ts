import {
  addDays,
  addMonthsClamped,
  dayKey,
  monthGrid,
  parseTime,
  shortName,
  weekDays,
  withTime,
} from '../calendar';

describe('monthGrid', () => {
  test('weeks start on Monday; empty cells pad the first and last week', () => {
    // 1 November 2026 is a Sunday
    const grid = monthGrid('2026-11');

    expect(grid[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(grid[0][6]).toEqual(new Date(2026, 10, 1));
    expect(grid.at(-1)![0]).toEqual(new Date(2026, 10, 30));
    expect(grid.at(-1)!.slice(1)).toEqual([null, null, null, null, null, null]);
  });

  test('every week has 7 cells and every day appears once', () => {
    const grid = monthGrid('2026-02');
    const days = grid.flat().filter((d): d is Date => d !== null);

    expect(grid.every((week) => week.length === 7)).toBe(true);
    expect(days.map((d) => d.getDate())).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
  });
});

describe('dayKey', () => {
  test('is the local calendar day', () => {
    expect(dayKey(new Date(2026, 10, 8, 23, 30))).toBe('2026-11-08');
  });
});

describe('parseTime', () => {
  test('accepts HH:MM and H:MM, also with a dot', () => {
    expect(parseTime('14:00')).toEqual({ hours: 14, minutes: 0 });
    expect(parseTime('9:05')).toEqual({ hours: 9, minutes: 5 });
    expect(parseTime(' 9.30 ')).toEqual({ hours: 9, minutes: 30 });
  });

  test('rejects impossible times and other text', () => {
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('12:60')).toBeNull();
    expect(parseTime('noon')).toBeNull();
    expect(parseTime('')).toBeNull();
  });
});

describe('withTime', () => {
  test('keeps the day, sets the time', () => {
    expect(withTime(new Date(2026, 10, 8, 3, 15), { hours: 14, minutes: 0 })).toEqual(
      new Date(2026, 10, 8, 14, 0),
    );
  });
});

describe('weekDays', () => {
  test('the Monday-to-Sunday week of a day', () => {
    // Sunday 8 November 2026
    expect(weekDays(new Date(2026, 10, 8, 14, 0))).toEqual([
      new Date(2026, 10, 2),
      new Date(2026, 10, 3),
      new Date(2026, 10, 4),
      new Date(2026, 10, 5),
      new Date(2026, 10, 6),
      new Date(2026, 10, 7),
      new Date(2026, 10, 8),
    ]);
  });

  test('crosses month borders', () => {
    expect(weekDays(new Date(2026, 11, 1))[0]).toEqual(new Date(2026, 10, 30));
  });
});

describe('addMonthsClamped', () => {
  test('keeps the day of the month', () => {
    expect(addMonthsClamped(new Date(2026, 10, 8), 1)).toEqual(new Date(2026, 11, 8));
  });

  test('clamps to the last day of a shorter month', () => {
    expect(addMonthsClamped(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 28));
  });
});

describe('addDays', () => {
  test('moves by whole calendar days', () => {
    expect(addDays(new Date(2026, 10, 30), 7)).toEqual(new Date(2026, 11, 7));
  });
});

describe('shortName', () => {
  test('first name and the initial of the last name', () => {
    expect(shortName('Олександра Коваленко')).toBe('Олександра К.');
    expect(shortName('  Марина   Ткачук  ')).toBe('Марина Т.');
  });

  test('a single name stays as it is', () => {
    expect(shortName('Марина')).toBe('Марина');
  });
});
