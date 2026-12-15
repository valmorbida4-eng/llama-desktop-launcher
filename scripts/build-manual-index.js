'use strict';
// Gera build/app/manual-index.json a partir de docs/{MANUAL,INTEGRATION,DIAGNOSTICS,TUNING}-{pt-BR,en}.md.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function buildManualIndex(output = path.join(root, 'build', 'app')) {
  const { splitSections } = require(path.join(output, 'assistant_knowledge.js'));
  const sections = [];
  for (const doc of ['MANUAL', 'INTEGRATION', 'DIAGNOSTICS', 'TUNING']) {
    for (const lang of ['pt-BR', 'en']) {
      const markdown = fs.readFileSync(path.join(root, 'docs', `${doc}-${lang}.md`), 'utf8');
      sections.push(...splitSections(markdown, doc, lang));
    }
  }
  const file = path.join(output, 'manual-index.json');
  fs.writeFileSync(file, JSON.stringify(sections));
  return file;
}

module.exports = { buildManualIndex };
if (require.main === module) console.log(`manual-index.json: ${require(buildManualIndex()).length} seções`);
