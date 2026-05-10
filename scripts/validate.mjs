import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

let Ajv, addFormats;
try {
  Ajv = (await import('ajv/dist/2020.js')).default;
  addFormats = (await import('ajv-formats')).default;
} catch {
  console.error('Missing dependencies. Run: npm install ajv ajv-formats');
  process.exit(1);
}

const root = path.resolve(__dirname, '..');
const schema = JSON.parse(readFileSync(path.join(root, 'data/schema.json'), 'utf8'));
const cards = JSON.parse(readFileSync(path.join(root, 'data/cards.json'), 'utf8'));
const topics = JSON.parse(readFileSync(path.join(root, 'data/topics.json'), 'utf8'));

const topicIds = new Set(topics.map(t => t.id));

const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
const validate = ajv.compile(schema);

let hasErrors = false;
const seenIds = new Map();
const errors = [];

for (const card of cards) {
  const cardId = card.id ?? '(missing id)';

  // Check for duplicate IDs
  if (seenIds.has(cardId)) {
    errors.push(`DUPLICATE ID: "${cardId}" appears more than once (first at index ${seenIds.get(cardId)})`);
    hasErrors = true;
  } else {
    seenIds.set(cardId, cards.indexOf(card));
  }

  // Check topic exists in topics.json
  if (card.topic && !topicIds.has(card.topic)) {
    errors.push(`[${cardId}] topic "${card.topic}" not found in topics.json (valid: ${[...topicIds].join(', ')})`);
    hasErrors = true;
  }

  // Validate against JSON Schema
  const valid = validate(card);
  if (!valid) {
    hasErrors = true;
    const schemaErrors = validate.errors.map(e => {
      const field = e.instancePath || e.schemaPath;
      return `  ${field}: ${e.message}`;
    }).join('\n');
    errors.push(`[${cardId}] Schema validation failed:\n${schemaErrors}`);
    console.error(`✗ ${cardId}`);
  } else {
    console.log(`✓ ${cardId}`);
  }
}

if (errors.length > 0) {
  console.error('\n--- ERRORS ---');
  for (const err of errors) {
    console.error(err);
  }
}

if (hasErrors) {
  console.error(`\n✗ Validation failed with ${errors.length} error(s).`);
  process.exit(1);
} else {
  console.log(`\n✓ ${cards.length} cards valid`);
}
