/** A large view of one rig with its joints marked, for checking art on a phone. */
import { Container, Graphics, Text } from 'pixi.js';
import type { Inspect } from '../engine/store';
import type { Costume } from '../rigs/costume';
import type { SkeletalRig } from '../rigs/SkeletalRig';
import { loadRig } from './assetLoader';
import { PALETTE } from './palette';

export class RigInspector extends Container {
  private readonly backdrop = new Graphics();
  private readonly guides = new Graphics();
  private readonly labels = new Container();
  private readonly rigs = new Map<string, SkeletalRig | null>();
  private seconds = 0;

  constructor() {
    super();
    this.visible = false;
    this.addChild(this.backdrop, this.guides, this.labels);
  }

  update(inspect: Inspect | null, dt: number, width: number, height: number, costume: Costume): void {
    this.visible = inspect !== null;
    if (!inspect) return;
    this.seconds += dt;
    // The Ringmaster is cached per costume, so a rebrand shows here too.
    const key = inspect.role === 'ringmaster' ? `${inspect.role}:${costume.hat}:${costume.coat}:${costume.mask}` : inspect.role;
    for (const [id, rig] of this.rigs) if (rig) rig.visible = id === key;
    this.backdrop.clear().rect(0, 0, width, height).fill(PALETTE.cream);
    this.guides.clear();
    this.labels.visible = inspect.guides;

    if (!this.rigs.has(key)) {
      this.rigs.set(key, null);
      void loadRig(inspect.role, costume).then((rig) => {
        if (!rig || this.destroyed) return;
        this.addChildAt(rig, 1);
        this.rigs.set(key, rig);
      });
    }
    const rig = this.rigs.get(key);
    if (!rig) return;

    // Space kept for the controls: the chips wrap onto more rows on a narrow screen.
    const room = height - (width < 600 ? 190 : 105);
    const scale = Math.min((room - 40) / rig.canvasSize, width / (rig.canvasSize * 0.8));
    const x = width / 2;
    const ground = 20 + (room - 40 - rig.canvasSize * scale) / 2 + rig.canvasSize * scale * (480 / 512);
    rig.position.set(x, ground);
    rig.face(inspect.facing, scale);
    rig.animation = inspect.anim;
    rig.tick(this.seconds);
    if (!inspect.guides) return;

    this.guides.moveTo(0, ground).lineTo(width, ground).stroke({ width: 2, color: PALETTE.teal });
    const joints = rig.joints().map((j) => ({ name: j.name, x: x + j.x * scale * inspect.facing, y: ground + j.y * scale }));
    // Names sit in two columns, so they never cover each other or the figure.
    const columns = [joints.filter((j) => j.x <= x), joints.filter((j) => j.x > x)];
    let used = 0;
    for (const [side, column] of columns.entries()) {
      column.sort((a, b) => a.y - b.y);
      let last = 0;
      for (const joint of column) {
        const y = Math.max(joint.y, last + 20);
        last = y;
        const label = this.nameTag(used++);
        label.text = joint.name;
        label.anchor.set(side, 0.5);
        label.position.set(side ? width - 8 : 8, y);
        const edge = side ? width - 14 - label.width : 14 + label.width;
        this.guides.moveTo(edge, y).lineTo(joint.x, joint.y).stroke({ width: 1, color: PALETTE.ink, alpha: 0.6 });
        this.guides.circle(joint.x, joint.y, 5).fill(PALETTE.vermilion).stroke({ width: 2, color: PALETTE.cream });
      }
    }
    this.labels.children.forEach((label, i) => (label.visible = i < used));
  }

  private nameTag(i: number): Text {
    const existing = this.labels.children[i] as Text | undefined;
    if (existing) return existing;
    const label = new Text({ text: '', style: { fontFamily: 'Lora, serif', fontSize: 13, fill: PALETTE.ink } });
    this.labels.addChild(label);
    return label;
  }
}
