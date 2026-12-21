import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comingUp, pictureCandidates, sourceOf, subPages } from './draftPage.ts';
import { DAY } from './time.ts';

test('sourceOf: a website, an account, or neither', () => {
  assert.deepEqual(sourceOf(' bar-ostwind.de '), { url: 'https://bar-ostwind.de/', label: 'bar-ostwind.de' });
  assert.equal(sourceOf('http://www.bar-ostwind.de/kontakt/')?.label, 'bar-ostwind.de/kontakt');
  for (const x of ['@Bar.Ostwind', 'https://www.instagram.com/bar.ostwind/?hl=de', 'instagram.com/bar.ostwind']) assert.equal(sourceOf(x)?.handle, 'bar.ostwind', x);
  assert.equal(sourceOf('ostwind')?.handle, 'ostwind');
  for (const x of ['', 'Bar Ostwind', 'http://127.0.0.1/', 'https://localhost/x', 'https://a.internal', 'https://www.instagram.com/p/abc123/']) assert.equal(sourceOf(x), null, x);
});

test('subPages: one per kind, on the same host only', () => {
  const markup = '[Start](https://bar.de/) [Kontakt](https://bar.de/kontakt) [Über uns](https://www.bar.de/wir) [Galerie](https://other.de/galerie) ![Galerie](https://bar.de/galerie.jpg) [Bilder](https://bar.de/b.pdf)';
  assert.deepEqual(subPages(markup, 'https://bar.de/'), { contact: 'https://bar.de/kontakt', about: 'https://www.bar.de/wir' });
});

test('pictureCandidates: the preview first, no logos, no thumbnails', () => {
  const markup = '![](https://bar.de/logo.png) ![](https://bar.de/a-150x150.jpg) ![](https://bar.de/a-1024x768.jpg) ![](http://bar.de/plain.jpg)';
  assert.deepEqual(pictureCandidates([{ markup, preview: 'https://bar.de/front.jpg' }]), ['https://bar.de/front.jpg', 'https://bar.de/a-1024x768.jpg']);
});

test('comingUp: each event once, one that comes every week says so', () => {
  const at = Date.UTC(2027, 0, 13, 19);
  const quiz = [2, 0, 1].map((i) => ({ title: 'Kneipenquiz', startsAt: at + i * 7 * DAY }));
  const show = [1, 2, 3].map((i) => ({ title: 'Ausstellung', startsAt: at + i * DAY }));
  assert.deepEqual(comingUp([...quiz, ...show]), [{ title: 'Kneipenquiz', startsAt: at, weekly: true }, { title: 'Ausstellung', startsAt: at + DAY }]);
});
