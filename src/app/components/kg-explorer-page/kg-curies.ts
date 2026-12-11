/** Namespaces shortened to CURIE prefixes in links, e.g. `UBERON:0002113` for `http://purl.obolibrary.org/obo/UBERON_0002113` */
export const KG_CURIE_PREFIXES: Record<string, string> = {
  UBERON: 'http://purl.obolibrary.org/obo/UBERON_',
  CL: 'http://purl.obolibrary.org/obo/CL_',
  'ASCTB-TEMP': 'https://purl.org/ccf/ASCTB-TEMP_',
};

/**
 * Shortens an IRI to a CURIE using {@link KG_CURIE_PREFIXES}
 *
 * @param iri Full IRI
 * @returns The CURIE, or `undefined` when no prefix covers the IRI
 */
export function compactIri(iri: string): string | undefined {
  for (const [prefix, namespace] of Object.entries(KG_CURIE_PREFIXES)) {
    if (iri.startsWith(namespace) && iri.length > namespace.length) {
      return `${prefix}:${iri.slice(namespace.length)}`;
    }
  }

  return undefined;
}
