import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, retrieve } from '../api/_lib/retrieval.js';
import { knowledge } from '../api/_data/knowledge.js';

describe('Carmelina retrieval', () => {
  it('normalizza accenti ed elimina stopword', () => {
    assert.deepEqual(tokenize('Quali attività nella città?'), ['attivita','citta']);
  });
  it('trova la fonte INPS per una domanda sulla Legge 104', () => {
    const docs = retrieve('Dove posso leggere la legge 104 e i permessi INPS?', knowledge);
    assert.equal(docs[0]?.id, 'inps-diritti');
  });
  it('non inventa risultati per documenti estranei', () => {
    assert.deepEqual(retrieve('ricetta gelato cioccolato', knowledge), []);
  });
  it('rispetta il limite di documenti', () => {
    assert.ok(retrieve('servizi caregiver assistenza', knowledge, 1).length <= 1);
  });
});
