export type Replacement = {
  id: string;
  path: string;
  hint: string;
};

export class ReplacementsParser {
  private static TXN_HINT_SEPARATOR = ';';
  private static ID_SEPARATOR = ':';
  private static LIST_SEPARATOR = ',';

  public static parse(str: string | undefined) {
    if (!str) {
      return [];
    }

    const [txReplaceStr, hintsStr] = str.split(
      ReplacementsParser.TXN_HINT_SEPARATOR
    );
    const hintParts = hintsStr.split(ReplacementsParser.LIST_SEPARATOR);
    const hintsMap = new Map<string, string>();
    hintParts
      .map(part => part.split(ReplacementsParser.ID_SEPARATOR))
      .forEach(([id, hint]) => hintsMap.set(id, hint));

    const txReplacmentParts = txReplaceStr.split(
      ReplacementsParser.LIST_SEPARATOR
    );
    const replacements = txReplacmentParts
      .map(part => part.split(ReplacementsParser.ID_SEPARATOR))
      .map(([path, id]) => ({ id, path, hint: hintsMap.get(id)! }));

    return replacements;
  }

  public static parseStrict(value: string | null): Replacement[] {
    if (value === null) {
      return [];
    }

    const sections = value.split(this.TXN_HINT_SEPARATOR);
    if (sections.length !== 2) {
      throw new Error('Invalid SEP-7 replacement list');
    }

    const hints = new Map<string, string>();
    for (const entry of sections[1].split(this.LIST_SEPARATOR)) {
      const separator = entry.indexOf(this.ID_SEPARATOR);
      const id = entry.slice(0, separator);
      if (separator <= 0 || !id.trim() || hints.has(id)) {
        throw new Error('Invalid SEP-7 replacement hint');
      }
      hints.set(id, entry.slice(separator + 1));
    }

    const fieldPath = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*|\[(?:0|[1-9][0-9]*)\])*$/;
    const paths = new Map<string, string>();
    const usedIds = new Set<string>();
    const replacements: Replacement[] = [];
    for (const entry of sections[0].split(this.LIST_SEPARATOR)) {
      const [path, id, extra] = entry.split(this.ID_SEPARATOR);
      if (
        !fieldPath.test(path) ||
        path.split('.').pop() === 'len' ||
        !hints.has(id) ||
        extra !== undefined
      ) {
        throw new Error('Invalid SEP-7 replacement target');
      }
      const existing = paths.get(path);
      if (existing !== undefined && existing !== id) {
        throw new Error('Conflicting SEP-7 replacement target');
      }
      if (existing === undefined) {
        paths.set(path, id);
        usedIds.add(id);
        replacements.push({ id, path, hint: hints.get(id)! });
      }
    }

    if (usedIds.size !== hints.size) {
      throw new Error('Unused SEP-7 replacement hint');
    }
    return replacements;
  }

  public static toString(replacements: Replacement[]) {
    if (!replacements || replacements.length === 0) {
      return '';
    }

    const txns = replacements
      .map(r => `${r.path}${ReplacementsParser.ID_SEPARATOR}${r.id}`)
      .join(ReplacementsParser.LIST_SEPARATOR);

    const hintMap = new Map<string, string>();
    for (const r of replacements) {
      hintMap.set(r.id, r.hint);
    }

    const hints = Array.from(hintMap.entries())
      .map(([id, hint]) => `${id}${ReplacementsParser.ID_SEPARATOR}${hint}`)
      .join(ReplacementsParser.LIST_SEPARATOR);

    return `${txns}${ReplacementsParser.TXN_HINT_SEPARATOR}${hints}`;
  }
}
