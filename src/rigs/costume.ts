/** Which layer file the Ringmaster wears. The files are built by scripts/disguise.mjs. */
export interface Costume {
  hat: string;
  coat: string;
  mask: boolean;
}

export function costumeFile(part: string, file: string, { hat, coat, mask }: Costume): string {
  if (part === 'head') return hat === 'topper' && !mask ? file : `head-${hat}${mask ? '-mask' : ''}.png`;
  return coat === 'crimson' ? file : file.replace(/\.png$/, `-${coat}.png`);
}
