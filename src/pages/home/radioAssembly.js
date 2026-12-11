import { MathUtils } from "three";

export function poseRadioAssembly(parts, progress, compact) {
  const travel = compact ? .53 : 1;
  for (const { group, center, offset, turn, start, end, arc } of parts) {
    const eased = MathUtils.smootherstep(progress, start, end);
    const remaining = 1 - eased;
    const lift = Math.sin(eased * Math.PI) * arc * travel;
    group.position.set(
      center[0] + offset[0] * remaining * travel,
      center[1] + offset[1] * remaining * travel + lift,
      center[2] + offset[2] * remaining * travel + Math.abs(lift) * .44,
    );
    group.rotation.set(turn[0] * remaining * travel, turn[1] * remaining * travel, turn[2] * remaining * travel);
    group.scale.setScalar(1 - remaining * (compact ? .07 : .12));
  }
}
