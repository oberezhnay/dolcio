import { en } from '../locales/en';
import { ro } from '../locales/ro';
import { uk } from '../locales/uk';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
  }, {});
}

function placeholders(text: string) {
  return [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();
}

const source = flatten(en);

describe.each([
  ['uk', uk],
  ['ro', ro],
])('%s translations', (_name, locale) => {
  const target = flatten(locale);

  test('have exactly the keys of English', () => {
    expect(Object.keys(target).sort()).toEqual(Object.keys(source).sort());
  });

  test('keep the same interpolation placeholders', () => {
    for (const [key, text] of Object.entries(source)) {
      expect([key, placeholders(target[key] ?? '')]).toEqual([key, placeholders(text)]);
    }
  });

  test('have no empty strings', () => {
    expect(Object.entries(target).filter(([, text]) => text.trim() === '')).toEqual([]);
  });
});
