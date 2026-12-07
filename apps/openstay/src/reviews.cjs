'use strict';
// Guest reviews. The dates are the listing's real review dates (Inside Airbnb); the reviewer names and the words are
// generated here, when read, from the listing's own fields, so no real guest's text or name is carried. Each review
// is marked synthetic and is the same on every read.
const {hash32} = require('./domain-utils.cjs');

const NAMES = ['Ana', 'Bilal', 'Carmen', 'Daniel', 'Eun-ji', 'Fatima', 'George', 'Hiro', 'Ines', 'Jakob', 'Keiko', 'Luca',
  'Marta', 'Noah', 'Oskar', 'Paula', 'Ravi', 'Sofia', 'Tomas', 'Valentina', 'William', 'Yasmin', 'Zoltan', 'Aiko', 'Bastien',
  'Camila', 'Dmitri', 'Elif', 'Felix', 'Greta', 'Hamza', 'Ingrid', 'Jun', 'Leila', 'Mateo', 'Nadia', 'Pablo', 'Rania'];
const OPEN = ['Lovely stay.', 'Exactly as described.', 'Great base for exploring.', 'Comfortable and quiet.', 'Would stay again.',
  'Good value for the area.', 'A solid choice.', 'Very clean place.'];
const PLACE = {'Entire home/apt': 'the whole place', 'Private room': 'the room', 'Shared room': 'the shared room', 'Hotel room': 'the room'};

function reviewsFor(data, l) {
  const host = data.catalog.hosts.find(h => h.id === l.host_id);
  const hood = data.catalog.neighbourhoods.find(n => n.id === l.neighbourhood_id);
  const has = re => l.amenities.some(a => re.test(a));
  return l.review_dates.map((date, i) => {
    const h = hash32(l.id + '|' + date + '|' + i);
    const stars = l.rating >= 4.85 ? 5 : l.rating >= 4.6 ? (h % 4 ? 5 : 4) : l.rating >= 4.2 ? (h % 3 ? 4 : 5) : (h % 2 ? 3 : 4);
    const bits = [OPEN[h % OPEN.length],
      `${host.name} was ${h % 3 ? 'quick to answer' : 'helpful'}${h % 5 === 0 ? ' and left good notes about ' + hood.name : ''}.`,
      has(/kitchen/i) && h % 2 ? 'The kitchen had what we needed.' : has(/workspace/i) && h % 3 === 0 ? 'Handy desk for a work call.' : null,
      stars < 5 ? (h % 2 ? `${PLACE[l.room_type]} was smaller than we expected.` : 'A little noise from the street at night.') : `${PLACE[l.room_type][0].toUpperCase() + PLACE[l.room_type].slice(1)} was spotless.`];
    return {review_id: `${l.id}-r${i + 1}`, date, reviewer: NAMES[h % NAMES.length], stars,
      text: bits.filter(Boolean).join(' '), synthetic: true};
  });
}

module.exports = {reviewsFor};
