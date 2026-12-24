import { useEffect, useState } from 'react';
import { costumeFile, type Costume } from '../rigs/costume';
import type { RigDefinition } from '../rigs/types';

const BASE = `${import.meta.env.BASE_URL}assets/generated`;

/** The Ringmaster as he will appear: the rig's layers stacked in draw order. */
export function CostumePreview({ costume }: { costume: Costume }) {
  const [rig, setRig] = useState<{ definition: RigDefinition; wardrobe: boolean } | null>(null);

  useEffect(() => {
    let live = true;
    void Promise.all([`${BASE}/rigs/ringmaster/rig.json`, `${BASE}/index.json`].map((url) => fetch(url).then((r) => r.json())))
      .then(([definition, index]) => live && setRig({ definition, wardrobe: index.wardrobe === true }))
      .catch((error: unknown) => console.warn('No costume preview:', error));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="preview" role="img" aria-label="Your Ringmaster in costume">
      {rig?.definition.parts.map((part) => (
        <img key={part.name} alt="" src={`${BASE}/rigs/ringmaster/${rig.wardrobe ? costumeFile(part.name, part.file, costume) : part.file}`} />
      ))}
    </div>
  );
}
