// Inverse kinematics on a MuJoCo model, used by the robot-arm lesson.
//
// We keep a separate "planning" MjData whose joints are set to the desired
// angles q. Each step: run forward kinematics on it, read the hand position
// and its Jacobian J (3 x nv), and nudge q so the hand moves toward the target.

/** Solve the 3x3 system A x = b (Gaussian elimination, partial pivoting). */
export function solve3(A, b) {
  const M = [[A[0], A[1], A[2], b[0]], [A[3], A[4], A[5], b[1]], [A[6], A[7], A[8], b[2]]];
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) return null; // singular
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k];
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

export class ArmIK {
  constructor(mj, model, siteName) {
    this.mj = mj;
    this.m = model;
    this.d = new mj.MjData(model);
    this.site = mj.mj_name2id(model, mj.mjtObj.mjOBJ_SITE.value, siteName);
    this.nv = model.nv;
    this.jacp = new mj.DoubleBuffer(3 * model.nv);
    this.jacr = new mj.DoubleBuffer(3 * model.nv);
    this.J = new Float64Array(3 * model.nv);
    this.hand = new Float64Array(3);
  }

  /** Forward kinematics: hand position + Jacobian for joint angles q. */
  fk(q) {
    const { mj, m, d } = this;
    d.qpos.set(q);
    mj.mj_kinematics(m, d);
    mj.mj_comPos(m, d);
    mj.mj_jacSite(m, d, this.jacp, this.jacr, this.site);
    this.J.set(this.jacp.GetView());
    this.hand.set(d.site_xpos.subarray(3 * this.site, 3 * this.site + 3));
    return this.hand;
  }

  /**
   * One IK update. Returns the change dq (does not modify q).
   * method: 'dls' (damped least squares), 'pinv' (pseudo-inverse, λ=0) or 'transpose'.
   */
  step(q, target, { method = 'dls', lambda = 0.05, gain = 1 } = {}) {
    const p = this.fk(q), J = this.J, n = this.nv;
    const e = [target[0] - p[0], target[1] - p[1], target[2] - p[2]];
    const dq = new Float64Array(n);
    if (method === 'transpose') {
      for (let j = 0; j < n; j++) dq[j] = gain * 4 * (J[j] * e[0] + J[n + j] * e[1] + J[2 * n + j] * e[2]);
    } else {
      // A = J J^T + λ² I  (3x3);  dq = J^T A^-1 e
      const l2 = method === 'pinv' ? 1e-9 : lambda * lambda;
      const A = new Float64Array(9);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let j = 0; j < n; j++) s += J[r * n + j] * J[c * n + j];
        A[r * 3 + c] = s + (r === c ? l2 : 0);
      }
      const y = solve3(A, e) || [0, 0, 0];
      for (let j = 0; j < n; j++) dq[j] = gain * (J[j] * y[0] + J[n + j] * y[1] + J[2 * n + j] * y[2]);
    }
    return { dq, error: Math.hypot(...e), hand: p };
  }

  destroy() {
    this.jacp.delete(); this.jacr.delete(); this.d.delete();
  }
}
