/** Tidies a typed or saved name, so that "The The Wonder Show" loses a "The". */
export function cleanName(name: string): string {
  return name
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b(the|a|an|doctor|doc|professor|colonel|madame)\.?( \1\b\.?)+/gi, '$1');
}
