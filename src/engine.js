// JetDrop corridor engine: real airport coordinates, great-circle distance, indicative empty-leg price bands.
// All prices are indicative market estimates, not live inventory or quotes.

export const AIRCRAFT_CLASSES = {
  very_light: { id: "very_light", name: "Very Light Jet", cruise_kt: 370, seats_min: 1, seats_max: 4, hourly_low: 2200, hourly_high: 3500 },
  light: { id: "light", name: "Light Jet", cruise_kt: 420, seats_min: 4, seats_max: 7, hourly_low: 3200, hourly_high: 5000 },
  midsize: { id: "midsize", name: "Midsize Jet", cruise_kt: 440, seats_min: 6, seats_max: 8, hourly_low: 4800, hourly_high: 7500 },
  super_midsize: { id: "super_midsize", name: "Super-Midsize Jet", cruise_kt: 460, seats_min: 8, seats_max: 10, hourly_low: 6500, hourly_high: 9500 },
  heavy: { id: "heavy", name: "Heavy Jet", cruise_kt: 480, seats_min: 10, seats_max: 16, hourly_low: 8500, hourly_high: 14000 },
};

const CLASS_ALIASES = {
  vlj: "very_light", verylight: "very_light", "very light": "very_light", "very light jet": "very_light", very_light: "very_light",
  light: "light", "light jet": "light", light_jet: "light",
  midsize: "midsize", mid: "midsize", "midsize jet": "midsize",
  super_midsize: "super_midsize", supermidsize: "super_midsize", "super midsize": "super_midsize", "super-midsize": "super_midsize", super_mid: "super_midsize",
  heavy: "heavy", "heavy jet": "heavy", heavy_jet: "heavy", large: "heavy",
};

// icao, iata, name, city, country, lat, lon
const RAW_AIRPORTS = [
  ["KTEB", "TEB", "Teterboro", "Teterboro / New York", "US", 40.8501, -74.0608],
  ["KHPN", "HPN", "Westchester County", "White Plains / New York", "US", 41.0670, -73.7076],
  ["KFRG", "FRG", "Republic", "Farmingdale / New York", "US", 40.7288, -73.4134],
  ["KMMU", "MMU", "Morristown Municipal", "Morristown", "US", 40.7994, -74.4149],
  ["KOPF", "OPF", "Miami-Opa Locka Executive", "Miami", "US", 25.9070, -80.2784],
  ["KMIA", "MIA", "Miami International", "Miami", "US", 25.7959, -80.2870],
  ["KPBI", "PBI", "Palm Beach International", "West Palm Beach", "US", 26.6832, -80.0956],
  ["KFXE", "FXE", "Fort Lauderdale Executive", "Fort Lauderdale", "US", 26.1973, -80.1707],
  ["KAPF", "APF", "Naples Municipal", "Naples", "US", 26.1526, -81.7753],
  ["KBCT", "BCT", "Boca Raton", "Boca Raton", "US", 26.3785, -80.1077],
  ["KVNY", "VNY", "Van Nuys", "Los Angeles", "US", 34.2098, -118.4899],
  ["KLAX", "LAX", "Los Angeles International", "Los Angeles", "US", 33.9416, -118.4085],
  ["KLAS", "LAS", "Harry Reid International", "Las Vegas", "US", 36.0840, -115.1537],
  ["KASE", "ASE", "Aspen/Pitkin County", "Aspen", "US", 39.2232, -106.8688],
  ["KDAL", "DAL", "Dallas Love Field", "Dallas", "US", 32.8471, -96.8518],
  ["KADS", "ADS", "Addison", "Dallas", "US", 32.9686, -96.8364],
  ["KSJC", "SJC", "San Jose International", "San Jose", "US", 37.3626, -121.9290],
  ["MMSD", "SJD", "Los Cabos International", "San Jose del Cabo", "MX", 23.1518, -109.7215],
  ["KACK", "ACK", "Nantucket Memorial", "Nantucket", "US", 41.2531, -70.0602],
  ["KMVY", "MVY", "Martha's Vineyard", "Martha's Vineyard", "US", 41.3931, -70.6143],
  ["KORD", "ORD", "Chicago O'Hare International", "Chicago", "US", 41.9742, -87.9073],
  ["KPWK", "PWK", "Chicago Executive", "Wheeling / Chicago", "US", 42.1142, -87.9015],
  ["KBOS", "BOS", "Boston Logan International", "Boston", "US", 42.3656, -71.0096],
  ["KBED", "BED", "Laurence G. Hanscom Field", "Bedford / Boston", "US", 42.4700, -71.2890],
  ["KSFO", "SFO", "San Francisco International", "San Francisco", "US", 37.6213, -122.3790],
  ["KSNA", "SNA", "John Wayne", "Santa Ana / Orange County", "US", 33.6757, -117.8682],
  ["KAPA", "APA", "Centennial", "Denver", "US", 39.5701, -104.8493],
  ["KDEN", "DEN", "Denver International", "Denver", "US", 39.8561, -104.6737],
  ["KPDK", "PDK", "DeKalb-Peachtree", "Atlanta", "US", 33.8756, -84.3020],
  ["KIAD", "IAD", "Washington Dulles International", "Washington", "US", 38.9531, -77.4565],
  ["KDCA", "DCA", "Ronald Reagan Washington National", "Washington", "US", 38.8512, -77.0402],
  ["KHOU", "HOU", "William P. Hobby", "Houston", "US", 29.6454, -95.2789],
  ["KAUS", "AUS", "Austin-Bergstrom International", "Austin", "US", 30.1945, -97.6699],
  ["KBFI", "BFI", "Boeing Field / King County International", "Seattle", "US", 47.5300, -122.3019],
  ["KSAN", "SAN", "San Diego International", "San Diego", "US", 32.7338, -117.1933],
  ["KPSP", "PSP", "Palm Springs International", "Palm Springs", "US", 33.8297, -116.5067],
  ["KJAC", "JAC", "Jackson Hole", "Jackson", "US", 43.6073, -110.7377],
  ["KEGE", "EGE", "Eagle County Regional", "Vail / Eagle", "US", 39.6426, -106.9177],
  ["EGLF", "FAB", "Farnborough", "London", "GB", 51.2758, -0.7763],
  ["EGGW", "LTN", "London Luton", "London", "GB", 51.8747, -0.3683],
  ["LFPB", "LBG", "Paris-Le Bourget", "Paris", "FR", 48.9694, 2.4414],
  ["LSGG", "GVA", "Geneva", "Geneva", "CH", 46.2381, 6.1090],
  ["LFMN", "NCE", "Nice Cote d'Azur", "Nice", "FR", 43.6584, 7.2159],
  ["LSZH", "ZRH", "Zurich", "Zurich", "CH", 47.4647, 8.5492],
  ["OMDB", "DXB", "Dubai International", "Dubai", "AE", 25.2532, 55.3657],
  ["OERK", "RUH", "King Khalid International", "Riyadh", "SA", 24.9576, 46.6988],
  ["OTHH", "DOH", "Hamad International", "Doha", "QA", 25.2731, 51.6081],
  ["MYNN", "NAS", "Lynden Pindling International", "Nassau", "BS", 25.0390, -77.4662],
];

export const AIRPORTS = RAW_AIRPORTS.map(([icao, iata, name, city, country, lat, lon]) => ({ icao, iata, name, city, country, lat, lon }));

const BY_CODE = new Map();
for (const a of AIRPORTS) {
  BY_CODE.set(a.icao, a);
  BY_CODE.set(a.iata, a);
}

export const CORRIDORS = [
  ["TEB", "OPF", "New York – Miami"],
  ["TEB", "PBI", "New York – Palm Beach"],
  ["VNY", "LAS", "Los Angeles – Las Vegas"],
  ["VNY", "ASE", "Los Angeles – Aspen"],
  ["TEB", "ASE", "New York – Aspen"],
  ["FAB", "GVA", "London – Geneva"],
  ["OPF", "NAS", "Miami – Nassau"],
  ["DAL", "ASE", "Dallas – Aspen"],
  ["SJC", "SJD", "San Jose – Los Cabos"],
  ["TEB", "ACK", "New York – Nantucket"],
  ["ORD", "OPF", "Chicago – Miami"],
  ["BOS", "PBI", "Boston – Palm Beach"],
  ["VNY", "SJD", "Los Angeles – Los Cabos"],
  ["LBG", "NCE", "Paris – Nice"],
  ["DXB", "RUH", "Dubai – Riyadh"],
  ["HPN", "PBI", "Westchester – Palm Beach"],
  ["TEB", "APF", "New York – Naples"],
  ["TEB", "FXE", "New York – Fort Lauderdale"],
  ["APA", "ASE", "Denver – Aspen"],
  ["LBG", "GVA", "Paris – Geneva"],
  ["LTN", "NCE", "London – Nice"],
  ["DXB", "DOH", "Dubai – Doha"],
  ["VNY", "PSP", "Los Angeles – Palm Springs"],
  ["TEB", "MVY", "New York – Martha's Vineyard"],
  ["PWK", "OPF", "Chicago Executive – Miami"],
  ["BED", "ACK", "Boston Hanscom – Nantucket"],
  ["SNA", "LAS", "Orange County – Las Vegas"],
  ["TEB", "JAC", "New York – Jackson Hole"],
  ["VNY", "JAC", "Los Angeles – Jackson Hole"],
  ["PDK", "OPF", "Atlanta – Miami"],
].map(([origin, destination, label]) => ({ origin, destination, label, bidirectional: true }));

export function findAirport(code) {
  if (!code) return null;
  const c = String(code).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return BY_CODE.get(c) || null;
}

export function normalizeClass(value) {
  if (value === undefined || value === null || value === "") return null;
  const k = String(value).trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  const compact = k.replace(/\s+/g, "");
  return CLASS_ALIASES[k] || CLASS_ALIASES[compact] || CLASS_ALIASES[String(value).trim().toLowerCase()] || null;
}

export function recommendClass(passengers) {
  const n = Math.max(1, Math.min(16, parseInt(passengers, 10) || 1));
  if (n <= 4) return "very_light";
  if (n <= 7) return "light";
  if (n <= 8) return "midsize";
  if (n <= 10) return "super_midsize";
  return "heavy";
}

function toRad(d) { return (d * Math.PI) / 180; }

export function haversineNm(a, b) {
  const R = 3440.065; // Earth radius in nautical miles
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function round(n, d = 0) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function money(n) {
  return Math.round(n / 50) * 50;
}

export function flightTimeHours(nm, cruiseKt) {
  // Cruise plus a fixed allowance for taxi, climb, and descent.
  return nm / cruiseKt + 0.35;
}

export function formatDuration(hours) {
  const mins = Math.round(hours * 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return (h ? h + "h " : "") + m + "m";
}

function corridorKey(a, b) {
  return [a, b].sort().join("-");
}

const CORRIDOR_INDEX = new Map(CORRIDORS.map((c) => [corridorKey(c.origin, c.destination), c]));

export function matchCorridor(originIata, destIata) {
  return CORRIDOR_INDEX.get(corridorKey(originIata, destIata)) || null;
}

export function publicAirport(a) {
  return { icao: a.icao, iata: a.iata, name: a.name, city: a.city, country: a.country, lat: a.lat, lon: a.lon };
}

export function estimateRoute(input = {}) {
  const origin = findAirport(input.origin);
  const destination = findAirport(input.destination);
  if (!origin) return { ok: false, status: 400, error: "Unknown origin airport. Use an IATA or ICAO code from GET /api/airports (for example TEB or KTEB)." };
  if (!destination) return { ok: false, status: 400, error: "Unknown destination airport. Use an IATA or ICAO code from GET /api/airports (for example OPF or KOPF)." };
  if (origin.icao === destination.icao) return { ok: false, status: 400, error: "Origin and destination must be different airports." };

  let passengers = input.passengers === undefined || input.passengers === "" ? 4 : parseInt(input.passengers, 10);
  if (!Number.isFinite(passengers) || passengers < 1 || passengers > 16) {
    return { ok: false, status: 400, error: "passengers must be an integer from 1 to 16." };
  }

  const recommended = recommendClass(passengers);
  let clsId = recommended;
  if (input.aircraft_class) {
    const n = normalizeClass(input.aircraft_class);
    if (!n) return { ok: false, status: 400, error: "Unknown aircraft_class. Use very_light, light, midsize, super_midsize, or heavy." };
    clsId = n;
  }
  const cls = AIRCRAFT_CLASSES[clsId];
  const nm = haversineNm(origin, destination);
  const hours = flightTimeHours(nm, cls.cruise_kt);
  const billableHours = Math.max(hours, 1.0);
  const standardLow = money(billableHours * cls.hourly_low);
  const standardHigh = money(billableHours * cls.hourly_high);
  // Empty legs are commonly marketed at about 50%–75% off standard on-demand charter.
  const emptyLow = money(standardLow * 0.25);
  const emptyHigh = money(standardHigh * 0.50);
  const emptyMid = (emptyLow + emptyHigh) / 2;
  const commissionLow = money(emptyMid * 0.05);
  const commissionHigh = money(emptyMid * 0.10);
  const corridor = matchCorridor(origin.iata, destination.iata);

  const byClass = {};
  for (const c of Object.values(AIRCRAFT_CLASSES)) {
    const h = flightTimeHours(nm, c.cruise_kt);
    const bh = Math.max(h, 1.0);
    const sLow = money(bh * c.hourly_low);
    const sHigh = money(bh * c.hourly_high);
    byClass[c.id] = {
      name: c.name,
      cruise_kt: c.cruise_kt,
      typical_seats: c.seats_min + "–" + c.seats_max,
      flight_time_hours: round(h, 2),
      flight_time: formatDuration(h),
      indicative_standard_charter_usd: { low: sLow, high: sHigh },
      indicative_empty_leg_usd: { low: money(sLow * 0.25), high: money(sHigh * 0.50) },
    };
  }

  return {
    ok: true,
    response: {
      ok: true,
      disclaimer: "Indicative empty-leg market estimates only. Not live inventory, not a quote, and not a guarantee that an empty leg exists on these dates. Typical empty-leg pricing is about 50%–75% below standard on-demand charter. JetDrop is an autonomous two-sided matchmaking exchange between buyers and licensed Part 135 charter brokers; it is not an air carrier or charter operator.",
      origin: publicAirport(origin),
      destination: publicAirport(destination),
      passengers,
      recommended_aircraft_class: recommended,
      recommended_aircraft_name: AIRCRAFT_CLASSES[recommended].name,
      aircraft_class: cls.id,
      aircraft_name: cls.name,
      distance_nm: round(nm, 1),
      flight_time_hours: round(hours, 2),
      flight_time: formatDuration(hours),
      indicative_standard_charter_usd: { low: standardLow, high: standardHigh },
      indicative_empty_leg_usd: { low: emptyLow, high: emptyHigh },
      empty_leg_discount_vs_standard: "50%–75% off indicative standard on-demand charter",
      estimated_broker_commission_potential_usd: {
        low: commissionLow,
        high: commissionHigh,
        basis: "Illustrative 5%–10% of the midpoint indicative empty-leg estimate. Actual broker referral terms vary and are not guaranteed by JetDrop.",
      },
      corridor: corridor
        ? { matched: true, label: corridor.label, route: corridor.origin + " ↔ " + corridor.destination, note: "This pair is one of JetDrop's high-demand repositioning corridors." }
        : { matched: false, note: "Not one of the named high-demand corridors, but the route can still be submitted as a match request." },
      by_aircraft_class: byClass,
      pricing_basis: "Great-circle nautical miles, class cruise speed, plus 0.35h taxi/climb/descent allowance, times indicative hourly charter bands. Figures are rounded estimates.",
    },
  };
}

export function listCorridors(passengers = 4) {
  return CORRIDORS.map((c) => {
    const est = estimateRoute({ origin: c.origin, destination: c.destination, passengers, aircraft_class: "light" });
    const r = est.response;
    return {
      label: c.label,
      route: c.origin + " ↔ " + c.destination,
      origin: c.origin,
      destination: c.destination,
      bidirectional: true,
      distance_nm: r.distance_nm,
      flight_time_light_jet: r.flight_time,
      indicative_standard_charter_usd: r.indicative_standard_charter_usd,
      indicative_empty_leg_usd: r.indicative_empty_leg_usd,
      estimate_basis: "Indicative light-jet market estimate, not live inventory.",
    };
  });
}

export function listAirports() {
  return AIRPORTS.map(publicAirport);
}
