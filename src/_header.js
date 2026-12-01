'use strict';
/*
 * Simple DB: a small relational database, schema and data together, in one YAML file in your vault, with SQL-like
 * queries shown in notes as tables, lists, cards or templates. By Kevin Mulholland + Claude.
 * Built from src/ by tools/build.mjs; each part starts with a "@src" line.
 *
 * Everything runs locally. The only network use is fetching images from https URLs in image fields, which a
 * setting can block. No telemetry, no eval, no shell access.
 */
