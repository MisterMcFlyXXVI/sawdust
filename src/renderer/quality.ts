/** Watches the frame time and trims effects when the phone falls behind. */
export class Quality {
  /** 2 = everything, 1 = fewer particles, 0 = lightest. */
  level: 0 | 1 | 2 = 2;
  private average = 1000 / 60;
  private slow = 0;
  private fast = 0;
  private settle = 3;

  /** Share of each particle pool to keep alive. */
  get density(): number {
    return [0.35, 0.6, 1][this.level]!;
  }

  sample(deltaMs: number): void {
    const seconds = deltaMs / 1000;
    // Start-up stalls and returning from the background say nothing about the phone.
    if (deltaMs > 250 || this.settle > 0) {
      this.settle -= seconds;
      return;
    }
    this.average += (deltaMs - this.average) * 0.05;
    this.slow = this.average > 20 ? this.slow + seconds : 0;
    this.fast = this.average < 17.5 ? this.fast + seconds : 0;
    if (this.slow > 2 && this.level > 0) this.step(-1);
    else if (this.fast > 10 && this.level < 2) this.step(1);
  }

  private step(by: 1 | -1): void {
    this.level = (this.level + by) as 0 | 1 | 2;
    this.slow = 0;
    this.fast = 0;
  }
}

/** Frame times since the readout last looked. */
export const perf = { frames: 0, total: 0, worst: 0, level: 2, resolution: 1 };
