// Regex presets for text fields. The plugin anchors every pattern itself: ^(?:regex)$.

const SDB_PATTERN_PRESETS = {
  email: { regex: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+', message: 'Enter an email address, such as name@example.com' },
  url: { regex: 'https?://[^\\s]+', message: 'Enter a web address starting with http:// or https://' },
  phone_international: {
    regex: '\\+[1-9][0-9]{6,14}',
    message: 'Enter an international number starting with +, such as +447700900123',
  },
  uk_postcode: { regex: '[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2}', message: 'Enter a UK postcode, such as SW1A 1AA' },
  us_zip: { regex: '[0-9]{5}(?:-[0-9]{4})?', message: 'Enter a US ZIP code, such as 12345 or 12345-6789' },
  uk_phone: { regex: '(?:0|\\+44 ?)[1-9](?: ?[0-9]){8,9}', message: 'Enter a UK phone number, such as 07700 900123' },
};

/** Compile a preset name or { regex, message }. Returns { re, message } or { error }. */
function sdbCompilePattern(entry, ignoreCase) {
  let regex;
  let message = null;
  if (typeof entry === 'string') {
    if (!Object.prototype.hasOwnProperty.call(SDB_PATTERN_PRESETS, entry)) {
      const names = Object.keys(SDB_PATTERN_PRESETS);
      // A name that is the start of a preset (uk_post) counts as close, as well as a typo.
      const near = names.find((n) => entry.length >= 3 && n.startsWith(entry)) || sdbClosest(entry, names);
      return { error: `Unknown pattern preset '${entry}'` + (near ? `; did you mean '${near}'?` : '') };
    }
    regex = SDB_PATTERN_PRESETS[entry].regex;
    message = SDB_PATTERN_PRESETS[entry].message;
  } else if (entry && typeof entry === 'object' && typeof entry.regex === 'string') {
    regex = entry.regex;
    message = typeof entry.message === 'string' ? entry.message : null;
  } else {
    return { error: 'is not a preset name or a regex' };
  }
  try {
    return { re: new RegExp(`^(?:${regex})$`, ignoreCase ? 'i' : ''), message };
  } catch (e) {
    return { error: `isn't a valid regular expression: ${e.message}` };
  }
}
