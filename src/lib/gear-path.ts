/**
 * Gear outlines as SVG path data, centred at (0, 0). Shared by the Kog dial and the blog's
 * per-post gears, so every gear on the site is drawn from the same tooth maths.
 *
 * Tooth #0's crest sits at angle 0 (3 o'clock); valley #0 at 180/teeth degrees.
 */

const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;

/**
 * Stylized, fluid gear: continuous quadratic curves give soft sculptural lobes instead of
 * machined teeth, while keeping shared-module pitch-circle clearance so two gears mesh cleanly.
 */
export function fluidGearPath(teeth: number, modulePx: number): string {
  const rPitch = (modulePx * teeth) / 2;
  const rOuter = rPitch + 0.56 * modulePx;
  const rRoot = rPitch - 0.72 * modulePx;
  const pitchAngle = (Math.PI * 2) / teeth;
  const parts: string[] = [];

  for (let i = 0; i < teeth; i++) {
    const c = i * pitchAngle;
    if (i === 0) parts.push(`M ${pt(rRoot, c - pitchAngle * 0.5)}`);
    parts.push(`Q ${pt(rRoot, c - pitchAngle * 0.27)} ${pt(rPitch, c - pitchAngle * 0.2)}`);
    parts.push(`Q ${pt(rOuter, c - pitchAngle * 0.13)} ${pt(rOuter, c)}`);
    parts.push(`Q ${pt(rOuter, c + pitchAngle * 0.13)} ${pt(rPitch, c + pitchAngle * 0.2)}`);
    parts.push(`Q ${pt(rRoot, c + pitchAngle * 0.27)} ${pt(rRoot, c + pitchAngle * 0.5)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Drafted, technical gear (the hero diagram's profile): flat filleted crests, angled flanks,
 * small root fillets.
 */
export function technicalGearPath(teeth: number, rOuter: number, rRoot: number): string {
  const pitchAngle = (Math.PI * 2) / teeth;
  const parts: string[] = [];
  for (let k = 0; k < teeth; k++) {
    const c = k * pitchAngle;
    if (k === 0) parts.push(`M ${pt(rRoot, c - pitchAngle * 0.5)}`);
    parts.push(`L ${pt(rRoot, c - pitchAngle * 0.34)}`);
    parts.push(`Q ${pt(rRoot, c - pitchAngle * 0.29)} ${pt(rRoot + 3.2, c - pitchAngle * 0.25)}`);
    parts.push(`L ${pt(rOuter - 2.6, c - pitchAngle * 0.165)}`);
    parts.push(`Q ${pt(rOuter, c - pitchAngle * 0.145)} ${pt(rOuter, c - pitchAngle * 0.115)}`);
    parts.push(`L ${pt(rOuter, c + pitchAngle * 0.115)}`);
    parts.push(`Q ${pt(rOuter, c + pitchAngle * 0.145)} ${pt(rOuter - 2.6, c + pitchAngle * 0.165)}`);
    parts.push(`L ${pt(rRoot + 3.2, c + pitchAngle * 0.25)}`);
    parts.push(`Q ${pt(rRoot, c + pitchAngle * 0.29)} ${pt(rRoot, c + pitchAngle * 0.34)}`);
    parts.push(`L ${pt(rRoot, c + pitchAngle * 0.5)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

/** Closed annular sector between two radii and two angles (radians): a spoke window. */
export function annularSectorPath(rIn: number, rOut: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${pt(rOut, a0)}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${pt(rOut, a1)}`,
    `L ${pt(rIn, a1)}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${pt(rIn, a0)}`,
    'Z',
  ].join(' ');
}
