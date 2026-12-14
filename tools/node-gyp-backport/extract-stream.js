'use strict';

const { finished } = require('node:stream/promises');
const tar = require('tar');

// Candidate final pipeline stage after node-gyp's ShaSum, following 13.2.0.
// Keep the existing filter, strip, cwd and onwarn from install.js.
module.exports = async function extractStream(source, options) {
  await tar.extract({ ...options, input: source.iterator({ destroyOnReturn: false }) });
  // Tar EOF can precede download EOF. ShaSum must see the whole response.
  await finished(source.resume());
};
