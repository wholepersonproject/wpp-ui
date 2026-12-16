import { describe, expect, it } from 'vitest';
import { compactIri } from './kg-curies';

describe('compactIri', () => {
  it.each([
    ['http://purl.obolibrary.org/obo/UBERON_0002113', 'UBERON:0002113'],
    ['http://purl.obolibrary.org/obo/CL_0000653', 'CL:0000653'],
    ['https://purl.org/ccf/ASCTB-TEMP_cd69', 'ASCTB-TEMP:cd69'],
  ])('shortens %s to %s', (iri, curie) => {
    expect(compactIri(iri)).toBe(curie);
  });

  it.each(['http://identifiers.org/hgnc/7908', 'http://purl.obolibrary.org/obo/UBERON_'])(
    'leaves %s without a CURIE',
    (iri) => {
      expect(compactIri(iri)).toBeUndefined();
    },
  );
});
