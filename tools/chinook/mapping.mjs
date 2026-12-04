// How Chinook's tables become Simple DB tables (DESIGN §14.2, M10 design). One entry per output table: the Chinook
// table, its key column, and per output field the source column, name, type and options. Built by convert.mjs.

/** Row counts the converted sample must have (SPEC §12). convert.mjs fails if they differ. */
export const CHINOOK_COUNTS = { employees: 8, customers: 59, invoices: 412, genres: 25, artists: 25, albums: 40, tracks: 498 };

/** The release the sample is built from, and the SHA-256 of its JSON asset. */
export const CHINOOK_SOURCE = {
  tag: 'v1.4.5',
  json: 'https://github.com/lerocha/chinook-database/releases/download/v1.4.5/ChinookData.json',
  sha256: '2998161de437518e3447e779c7ce7418f081895e388081bff315f3c258752d8c',
  licence: 'https://raw.githubusercontent.com/lerocha/chinook-database/v1.4.5/LICENSE.md',
};

const ref = (table, display) => ({ type: 'ref', table, display, on_delete: 'restrict' });
// Chinook phone numbers and postcodes come in many national formats, so the patterns are permissive.
const PHONE = { type: 'text', max_length: 30, patterns: [{ regex: "\\+?[0-9 ().\\-/]+", message: 'Digits, spaces, brackets, dots, hyphens and a leading +' }] };
const POSTCODE = { type: 'text', max_length: 12, ignore_case: true, patterns: [{ regex: '[A-Z0-9][A-Z0-9 \\-]*', message: 'Letters, digits, spaces and hyphens' }] };
const EMAIL = { type: 'text', max_length: 80, patterns: ['email'] };
const text = (max, extra = {}) => ({ type: 'text', max_length: max, ...extra });
const date = { type: 'date', from: 'date' }; // trimmed from Chinook's 1962-02-18T00:00:00

/** [output name, source column, field definition]; definitions with from: 'date' are trimmed to YYYY-MM-DD. */
export const CHINOOK_TABLES = {
  store: {
    employees: {
      from: 'Employee', key: 'EmployeeId', display: 'last_name',
      fields: [
        ['last_name', 'LastName', text(40, { required: true })],
        ['first_name', 'FirstName', text(40, { required: true })],
        ['title', 'Title', { type: 'choice', options: 'distinct' }],
        ['reports_to', 'ReportsTo', ref('employees', 'last_name')],
        ['birth_date', 'BirthDate', date],
        ['hire_date', 'HireDate', date],
        ['address', 'Address', text(70)],
        ['city', 'City', text(40)],
        ['state', 'State', text(40)],
        ['country', 'Country', text(40)],
        ['postal_code', 'PostalCode', POSTCODE],
        ['phone', 'Phone', PHONE],
        ['email', 'Email', EMAIL],
      ],
    },
    customers: {
      from: 'Customer', key: 'CustomerId', display: 'last_name',
      fields: [
        ['first_name', 'FirstName', text(40, { required: true })],
        ['last_name', 'LastName', text(40, { required: true })],
        ['company', 'Company', text(80)],
        ['address', 'Address', text(70)],
        ['city', 'City', text(40)],
        ['state', 'State', text(40)],
        ['country', 'Country', { type: 'tags', options: 'distinct' }],
        ['postal_code', 'PostalCode', POSTCODE],
        ['phone', 'Phone', PHONE],
        ['fax', 'Fax', PHONE],
        ['email', 'Email', { ...EMAIL, required: true }],
        ['support_rep_id', 'SupportRepId', ref('employees', 'last_name')],
      ],
    },
    invoices: {
      from: 'Invoice', key: 'InvoiceId',
      fields: [
        ['customer_id', 'CustomerId', { ...ref('customers', 'last_name'), required: true }],
        ['invoice_date', 'InvoiceDate', { ...date, required: true }],
        ['billing_address', 'BillingAddress', text(70)],
        ['billing_city', 'BillingCity', text(40)],
        ['billing_state', 'BillingState', text(40)],
        ['billing_country', 'BillingCountry', text(40)],
        ['billing_postal_code', 'BillingPostalCode', POSTCODE],
        ['total', 'Total', { type: 'float', min: 0, decimals: 2, required: true }],
      ],
    },
  },
  music: {
    genres: { from: 'Genre', key: 'GenreId', fields: [['name', 'Name', text(120, { required: true })]] },
    artists: { from: 'Artist', key: 'ArtistId', fields: [['name', 'Name', text(120, { required: true })]] },
    albums: {
      from: 'Album', key: 'AlbumId',
      fields: [
        ['title', 'Title', text(160, { required: true })],
        ['artist_id', 'ArtistId', { ...ref('artists', 'name'), required: true }],
      ],
    },
    tracks: {
      from: 'Track', key: 'TrackId',
      fields: [
        ['name', 'Name', text(200, { required: true })],
        ['album_id', 'AlbumId', { ...ref('albums', 'title'), required: true }],
        ['media_type', 'MediaTypeId', { type: 'choice', options: 'media types' }],
        ['genre_id', 'GenreId', ref('genres', 'name')],
        ['composer', 'Composer', text(220)],
        ['milliseconds', 'Milliseconds', { type: 'number', min: 0, required: true }],
        ['bytes', 'Bytes', { type: 'number', min: 0 }],
        ['unit_price', 'UnitPrice', { type: 'float', min: 0, decimals: 2, required: true }],
        ['playlists', null, { type: 'tags', options: 'distinct' }],
      ],
    },
  },
};
