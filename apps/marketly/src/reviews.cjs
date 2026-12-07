'use strict';
// Synthetic review text, derived when read from the product's own fields with a generator seeded by its id, so the
// same product always shows the same reviews and the seed carries none. No stored review text from the source dataset
// is used (its release pages state no licence). Ratings, counts and the histogram shown beside them are real data
// (the histogram is solved from the real average; see tools/build-seeds.cjs).
const T = require('./time.cjs');

function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  let a = h;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const AUTHORS = ['Dana L.', 'Marcus T.', 'Priya S.', 'Jonah K.', 'Elena R.', 'Sam W.', 'Grace H.', 'Owen P.', 'Rita M.',
  'Theo B.', 'Hana Y.', 'Luis G.', 'Nora F.', 'Ben C.', 'Ivy D.', 'Caleb J.', 'Mei X.', 'Arjun N.', 'Tess V.', 'Felix A.'];
const TITLES = {5: ['Solid choice', 'Exactly what I needed'], 4: ['Good for the price', 'Happy with it'],
  3: ['Mixed feelings', 'It is okay'], 2: ['Not great', 'Wore out fast'], 1: ['Disappointed', 'Returned it']};

function bodies(p, stars) {
  const leaf = String(p.category[p.category.length - 1] || 'item').toLowerCase();
  const fact = Object.keys(p.facts || {})[0];
  return {
    5: ['Does exactly what I needed from a ' + leaf + '. The ' + p.brand + ' build feels solid.',
      'Second one I have bought. Easy to set up and it has held up well.'],
    4: ['Good ' + leaf + ' for the price.' + (fact ? ' The ' + fact.toLowerCase() + ' is as described.' : '') +
      ' Packaging could be better.', 'Works well; it took a day to figure out the settings.'],
    3: ['It works, but it is not quite what the listing made me expect.',
      'Fine, nothing special. I would look at the other sellers next time.'],
    2: ['Stopped working properly after a few weeks.', 'Smaller than I expected and the finish scratched quickly.'],
    1: ['Arrived damaged and I had to send it back.', 'Did not work out of the box. Returned it.']
  }[stars];
}

// two or three reviews; the last is sometimes an unhelpful one, as real review lists have
function reviewsFor(p) {
  const R = seeded(p.id);
  const pick = list => list[Math.floor(R() * list.length)];
  const draw = () => { let x = R() * 100; for (let i = 0; i < 5; i++) { x -= p.histogram[i]; if (x < 0) return 5 - i; } return 5; };
  const n = 2 + (R() < 0.5 ? 1 : 0), out = [];
  for (let i = 0; i < n; i++) {
    const unhelpful = i === n - 1 && R() < 0.35;
    const stars = unhelpful ? pick([3, 5]) : draw();
    out.push({review_id: p.id + '-r' + (i + 1), stars, title: unhelpful ? 'Just ordered' : pick(TITLES[stars]),
      body: unhelpful ? pick(['Have not opened it yet.', 'Bought this as a gift, so I cannot say.']) : pick(bodies(p, stars)),
      author: pick(AUTHORS), date: T.addDays('2025-01-01', Math.floor(R() * 720)),
      helpful_votes: unhelpful ? Math.floor(R() * 2) : Math.floor(R() * 49), synthetic: true});
  }
  return out;
}

module.exports = {reviewsFor};
