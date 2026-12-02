// Builds the Chinook samples (sample vault/Databases/store.yaml, music.yaml, LICENSE-chinook.md) from the pinned
// release's ChinookData.json (DESIGN §14.2). Run: node tools/chinook/convert.mjs
// The conversion itself (sdbChinookConvert) is pure and tested on a small extract in test/chinook.test.mjs.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from '../../test/load.mjs';
import { CHINOOK_TABLES, CHINOOK_COUNTS, CHINOOK_SOURCE } from './mapping.mjs';

const P = load(['YAML', 'sdbLoadDatabase', 'sdbSerialize', 'sdbProblemText']);

const MAX_TRACKS = 500;
const MAX_ARTISTS = 25;

/** Artists by id, skipping those with no tracks; one is kept while the running track count stays under 500. */
function trim(data) {
  const albumsOf = new Map();
  for (const a of data.Album) albumsOf.set(a.ArtistId, (albumsOf.get(a.ArtistId) || []).concat(a));
  const tracksOf = new Map();
  for (const t of data.Track) tracksOf.set(t.AlbumId, (tracksOf.get(t.AlbumId) || []).concat(t));
  const artists = [];
  let tracks = 0;
  for (const artist of [...data.Artist].sort((a, b) => a.ArtistId - b.ArtistId)) {
    if (artists.length >= MAX_ARTISTS) break;
    const n = (albumsOf.get(artist.ArtistId) || []).reduce((s, al) => s + (tracksOf.get(al.AlbumId) || []).length, 0);
    if (n === 0 || tracks + n >= MAX_TRACKS) continue;
    artists.push(artist);
    tracks += n;
  }
  const keep = new Set(artists.map((a) => a.ArtistId));
  const albums = data.Album.filter((a) => keep.has(a.ArtistId));
  const albumIds = new Set(albums.map((a) => a.AlbumId));
  return { ...data, Artist: artists, Album: albums, Track: data.Track.filter((t) => albumIds.has(t.AlbumId)) };
}

const byKey = (key) => (a, b) => a[key] - b[key];
const dateOnly = (v) => (typeof v === 'string' ? v.slice(0, 10) : v);
const distinct = (values) => [...new Set(values.filter((v) => v !== null && v !== undefined && v !== ''))];

/** One Simple DB table as a plain object, ready for YAML. */
function buildTable(spec, data, extra) {
  const source = [...data[spec.from]].sort(byKey(spec.key));
  const fields = { id: { type: 'autoindex' } };
  for (const [name, from, def] of spec.fields) {
    const { from: kind, ...field } = def;
    if (field.options === 'distinct') field.options = distinct(source.flatMap((r) => (from ? [r[from]] : extra[name](r))));
    if (field.options === 'media types') field.options = [...data.MediaType].sort(byKey('MediaTypeId')).map((m) => m.Name);
    fields[name] = field;
  }
  const mediaName = new Map(data.MediaType.map((m) => [m.MediaTypeId, m.Name]));
  const rows = source.map((r) => {
    const row = { id: r[spec.key] };
    for (const [name, from, def] of spec.fields) {
      let v = from ? r[from] : extra[name](r);
      if (def.from === 'date') v = dateOnly(v);
      if (from === 'MediaTypeId') v = mediaName.get(v);
      if (def.type === 'tags' && from) v = [v];
      if (v === null || v === undefined || v === '' || (Array.isArray(v) && (v.length === 0 || v[0] === null))) continue;
      row[name] = v;
    }
    return row;
  });
  return { next_id: Math.max(0, ...rows.map((r) => r.id)) + 1, fields, rows };
}

const QUERIES = {
  store: {
    invoices_by_country: {
      description: 'Invoices billed to one country, newest first',
      sql: 'SELECT i.invoice_date, c.last_name AS customer, i.billing_city, i.total FROM invoices AS i JOIN customers AS c ON i.customer_id = c.id WHERE i.billing_country = :country ORDER BY i.invoice_date DESC',
      view: 'table',
    },
    customers_and_reps: {
      description: 'Each customer with their support rep',
      sql: 'SELECT c.first_name, c.last_name, c.country, e.last_name AS rep FROM customers AS c JOIN employees AS e ON c.support_rep_id = e.id ORDER BY c.last_name',
      view: 'table',
    },
  },
  music: {
    tracks_by_artist: {
      description: 'Tracks by one artist, passed in as a parameter',
      sql: 'SELECT t.name, al.title AS album, t.milliseconds FROM tracks AS t JOIN albums AS al ON t.album_id = al.id JOIN artists AS ar ON al.artist_id = ar.id WHERE ar.name = :artist ORDER BY al.title, t.id',
      view: 'table',
    },
    albums_with_artists: {
      description: 'Every album with its artist',
      sql: 'SELECT al.title, ar.name AS artist FROM albums AS al JOIN artists AS ar ON al.artist_id = ar.id ORDER BY ar.name, al.title',
      view: 'list',
    },
  },
};

/** The database text in Simple DB's written form; throws naming the first problem. */
function writeDatabase(name, tables) {
  const text = P.YAML.stringify({ version: 1, tables, queries: QUERIES[name] }, { aliasDuplicateObjects: false });
  const db = P.sdbLoadDatabase(text, name, `Databases/${name}.yaml`);
  if (db.problems.length) throw new Error(`${name}.yaml: ${P.sdbProblemText(db.problems[0])}`);
  return P.sdbSerialize(db);
}

/** Convert parsed ChinookData.json into { store, music, counts }. Pure; throws on any value that fails its field. */
export function sdbChinookConvert(data) {
  const d = trim(data);
  const playlistName = new Map(d.Playlist.map((p) => [p.PlaylistId, p.Name]));
  const onPlaylists = new Map();
  for (const pt of [...d.PlaylistTrack].sort(byKey('PlaylistId'))) {
    onPlaylists.set(pt.TrackId, distinct((onPlaylists.get(pt.TrackId) || []).concat(playlistName.get(pt.PlaylistId))));
  }
  const extra = { playlists: (t) => onPlaylists.get(t.TrackId) || [] };
  const out = {};
  const counts = {};
  for (const [dbName, tables] of Object.entries(CHINOOK_TABLES)) {
    const built = {};
    for (const [tableName, spec] of Object.entries(tables)) {
      built[tableName] = buildTable(spec, d, extra);
      counts[tableName] = built[tableName].rows.length;
    }
    out[dbName] = writeDatabase(dbName, built);
  }
  return { store: out.store, music: out.music, counts };
}

async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, '../..');
  const source = path.join(here, 'source', 'ChinookData.json');
  if (!fs.existsSync(source)) {
    fs.mkdirSync(path.dirname(source), { recursive: true });
    console.log(`Downloading ${CHINOOK_SOURCE.json}`);
    const res = await fetch(CHINOOK_SOURCE.json);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    fs.writeFileSync(source, Buffer.from(await res.arrayBuffer()));
  }
  const bytes = fs.readFileSync(source);
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');
  if (hash !== CHINOOK_SOURCE.sha256) throw new Error(`${source} has SHA-256 ${hash}, expected ${CHINOOK_SOURCE.sha256}`);
  const r = sdbChinookConvert(JSON.parse(bytes.toString('utf8')));
  const wrong = Object.entries(CHINOOK_COUNTS).filter(([t, n]) => r.counts[t] !== n).map(([t, n]) => `${t}: ${r.counts[t]}, expected ${n}`);
  if (wrong.length) throw new Error(`Counts differ from SPEC §12:\n${wrong.join('\n')}`);
  const res = await fetch(CHINOOK_SOURCE.licence);
  if (!res.ok) throw new Error(`Licence download failed: ${res.status}`);
  const licence = await res.text();
  const out = path.join(root, 'sample vault', 'Databases');
  fs.writeFileSync(path.join(out, 'store.yaml'), r.store);
  fs.writeFileSync(path.join(out, 'music.yaml'), r.music);
  fs.writeFileSync(path.join(out, 'LICENSE-chinook.md'), `# Chinook licence\n\n\`store.yaml\` and \`music.yaml\` are converted from the Chinook sample database, release ${CHINOOK_SOURCE.tag} of https://github.com/lerocha/chinook-database, trimmed as described in \`tools/chinook/README.md\`. Its licence:\n\n${licence.trim()}\n`);
  console.log(Object.entries(r.counts).map(([t, n]) => `${t}: ${n}`).join('\n'));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
