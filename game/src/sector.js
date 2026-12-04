// The sector: one star, fourteen survey targets, two refuelling stations, three
// asteroid belts and three nebulae, all hand-placed so the map reads as a
// journey — close, easy finds near Lantern Station, stranger finds further out.
// Names, colours and flavour text are original to this game. Decoration
// (starfield, belt rocks, surface markings) is seeded in sector.js's helpers.

export const STAR = { name: 'Veyra', x: 2800, y: 1900, radius: 150, gravity: 90000 };

function body(id, name, kind, x, y, radius, colour, detail, dataValue, salvage, fuel, note, hint) {
  return {
    id, name, kind, x, y, radius, colour, detail,
    dataValue, salvage, fuel, note, hint,
    scanned: false, seed: id.length * 977 + x,
  };
}

export function createSector(random) {
  const bodies = [
    body('emberfall', 'Emberfall', 'lava world', 1500, 900, 58, '#e2622b',
      'Cracked basalt plains glow along fresh lava seams.',
      120, 6, 0,
      'Lava seams trace a grid no volcano makes on its own. Something laid pipes here.',
      'Follow the heat shimmer north-west of Lantern Station.'),
    body('thistledown', 'Thistledown', 'ocean world', 1150, 2500, 64, '#2f7fc4',
      'A single ocean under fast, silver cloud bands.',
      130, 4, 0,
      'Sonar returns a perfect ring on the seabed, 40 km wide. A harbour with no ships.',
      'The blue world south-west of home, past the first belt.'),
    body('karst9', 'Karst-9', 'ruin desert', 2400, 700, 52, '#c99a5b',
      'Wind-carved mesas around a buried avenue of arches.',
      140, 10, 0,
      'The arches are hollow and tuned: wind through them plays three clear notes.',
      'Due north of the star, among the mesas.'),
    body('glimmer', 'Glimmer Reef', 'ice world', 3900, 900, 48, '#a5e3f0',
      'Ringed ice with fractures that shine from inside.',
      150, 8, 0,
      'The fractures pulse in a slow count: 3, 7, 11. Prime numbers, in ice.',
      'North-east, past the star. Watch for its bright rings.'),
    body('hollow', 'Hollow Moon', 'derelict moon', 4300, 2300, 40, '#8d99ae',
      'A moon with a door. The door is open.',
      170, 14, 0,
      'Inside: empty berths, warm walls, and a chart of a sector nobody has named.',
      'East, beyond Glimmer Reef. It hums on approach.'),
    body('mirell', 'Mirell', 'swamp world', 4800, 1500, 70, '#5a8a4a',
      'Mist, black water, and forests that move when unobserved.',
      160, 6, 0,
      'The canopy spells one word in pollen drift, over and over: WELCOME.',
      'Far east, the big green disc. Mind the mist.'),
    body('brumal', 'Brumal', 'gas giant', 3400, 2900, 88, '#b08968',
      'Banded amber giant. Its rings hum with harvestable vapour.',
      150, 5, 18,
      'Scooping the inner ring refills the tanks. The vapour tastes of cinnamon. Probably fine.',
      'South of the star. Fly inside its rings to scoop fuel.'),
    body('signal', 'The Pale Signal', 'anomaly', 5100, 2600, 30, '#e879f9',
      'A signal with no source, repeating a lullaby in numbers.',
      200, 8, 0,
      'Decoded, the lullaby is coordinates — for a place one jump further out than the Veil.',
      'The violet pulse in the far south-east corner.'),
    body('aurvandil', 'SS Aurvandil', 'wreck', 2000, 3200, 26, '#94a3b8',
      'A survey ship, dead a century, its log buoy still blinking.',
      180, 22, 6,
      'Her last entry: "The Veil is not empty. It is polite. Chart it gently."',
      'South, low and slow, near the second belt.'),
    body('stone', 'The Listening Stone', 'monolith', 900, 3300, 34, '#475569',
      'A single black slab, older than the star it faces.',
      210, 10, 0,
      'Touching it with the scanner, every instrument on board says your own name.',
      'South-west corner, alone in the dark.'),
    body('ilex', 'Ilex Comet', 'comet', 5200, 600, 24, '#7dd3fc',
      'A comet with a tail of frozen light, on its first pass in 900 years.',
      130, 6, 0,
      'Its ice holds bubbles of air from a world with two suns. Neither is Veyra.',
      'Far north-east, the fast bright streak.'),
    body('choir', 'Choir Nebula', 'nebula heart', 600, 600, 90, '#c084fc',
      'A small nebula that sings when the scanner sweeps it.',
      190, 4, 0,
      'The song resolves into a chord the crew will hum for weeks. Data, and a tune.',
      'North-west corner, inside the violet cloud.'),
    body('ashen-a', 'Ashen Prime', 'twin world', 3000, 1180, 36, '#d6a05b',
      'One half of a tidally locked pair, forever facing its twin.',
      120, 5, 0,
      'The twins trade weather: storms born on Prime rain on Secundus by nightfall.',
      'Just north of the star — the paired amber dots.'),
    body('ashen-b', 'Ashen Secundus', 'twin world', 3160, 1300, 30, '#b07a45',
      'The second twin, mirroring Prime across a narrow gap.',
      120, 5, 0,
      'Its canyons spell the same word as Prime’s, in a different hand.',
      'Beside its twin, north of the star.'),
  ];

  const stations = [
    { id: 'lantern', name: 'Lantern Station', x: 700, y: 1900, radius: 34, home: true,
      note: 'Home. Fuel, repairs and strong tea.' },
    { id: 'wayfarer', name: "Wayfarer Rest", x: 4600, y: 3300, radius: 30, home: false,
      note: 'A lonely fuel depot. The keeper waves. Always.' },
  ];

  const belts = [
    { x: 1750, y: 1750, radius: 420, rocks: [] },
    { x: 2600, y: 2600, radius: 380, rocks: [] },
    { x: 4100, y: 1800, radius: 340, rocks: [] },
  ];
  for (const belt of belts) {
    const count = 34;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = belt.radius * (0.35 + random() * 0.6);
      belt.rocks.push({
        x: belt.x + Math.cos(angle) * dist,
        y: belt.y + Math.sin(angle) * dist,
        radius: 7 + random() * 13,
        spin: random() * Math.PI * 2,
      });
    }
  }

  const nebulae = [
    { x: 600, y: 600, radius: 260, colour: '#7c3aed' },
    { x: 4800, y: 900, radius: 220, colour: '#0e7490' },
    { x: 1800, y: 900, radius: 190, colour: '#9d4edd' },
  ];

  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: random() * 5600,
      y: random() * 3800,
      layer: 1 + Math.floor(random() * 3),
      size: 1.0 + random() * 2.2,
      twinkle: random() * Math.PI * 2,
    });
  }

  return { bodies, stations, belts, nebulae, stars, star: STAR };
}

/** The nearest unscanned target to a point, or null when the survey is done. */
export function nearestUnscanned(sector, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const target of sector.bodies) {
    if (target.scanned) continue;
    const dist = Math.hypot(target.x - x, target.y - y);
    if (dist < bestDist) { bestDist = dist; best = target; }
  }
  return best;
}
