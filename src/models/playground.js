// MJCF presets for the playground. Colours follow the site palette.
const BLUE = '0.24 0.55 0.99 1', CORAL = '1 0.35 0.31 1', SUN = '1 0.82 0.25 1', LEAF = '0.12 0.71 0.48 1', VIOLET = '0.48 0.36 1 1', DARK = '0.2 0.22 0.26 1';

const pendulum = `<mujoco model="pendulum">
  <!-- A pendulum and two boxes. Try changing the length (fromto) or the ball size. -->
  <option timestep="0.002" gravity="0 0 -9.81"/>
  <worldbody>
    <geom name="floor" type="plane" size="3 3 0.1"/>
    <geom name="post" type="cylinder" fromto="0 0.2 0 0 0.2 1.15" size="0.04" rgba="${DARK}"/>
    <geom name="axle" type="cylinder" fromto="0 0.2 1.1 0 -0.03 1.1" size="0.02" rgba="${DARK}"/>
    <body name="pendulum" pos="0 0 1.1" euler="0 60 0">
      <joint name="swing" type="hinge" axis="0 1 0" damping="0.005"/>
      <geom name="rod" type="capsule" fromto="0 0 0 0 0 -0.8" size="0.02" rgba="${DARK}"/>
      <geom name="bob" type="sphere" pos="0 0 -0.8" size="0.1" rgba="${BLUE}"/>
    </body>
    <body name="box1" pos="0.9 0.5 0.15">
      <freejoint/>
      <geom type="box" size="0.15 0.15 0.15" rgba="${CORAL}"/>
    </body>
    <body name="box2" pos="-0.8 0.6 0.12">
      <freejoint/>
      <geom type="box" size="0.12 0.12 0.12" rgba="${SUN}"/>
    </body>
  </worldbody>
</mujoco>
`;

const doublePendulum = `<mujoco model="double pendulum">
  <!-- Two links, no friction. Tiny changes in the start lead to totally different motion (chaos). -->
  <option timestep="0.001" integrator="RK4"/>
  <default><geom contype="0" conaffinity="0"/></default>
  <worldbody>
    <geom name="floor" type="plane" size="3 3 0.1" contype="1" conaffinity="1"/>
    <geom type="box" pos="0 0.08 1.4" size="0.6 0.02 0.04" rgba="${DARK}"/>
    <body name="link1" pos="0 0 1.4" euler="0 130 0">
      <joint name="j1" type="hinge" axis="0 1 0"/>
      <geom type="capsule" fromto="0 0 0 0 0 -0.5" size="0.03" rgba="${BLUE}"/>
      <body name="link2" pos="0 0 -0.5" euler="0 20 0">
        <joint name="j2" type="hinge" axis="0 1 0"/>
        <geom type="capsule" fromto="0 0 0 0 0 -0.5" size="0.03" rgba="${CORAL}"/>
        <geom type="sphere" pos="0 0 -0.5" size="0.06" rgba="${SUN}"/>
      </body>
    </body>
  </worldbody>
</mujoco>
`;

const boxes = `<mujoco model="falling things">
  <!-- Contacts and friction: a tower, a ramp and some balls. Drag the bottom box out! -->
  <option timestep="0.002"/>
  <default><geom friction="0.8 0.01 0.001"/></default>
  <worldbody>
    <geom name="floor" type="plane" size="4 4 0.1"/>
    <geom name="ramp" type="box" pos="-1 0 0.35" euler="0 25 0" size="0.6 0.4 0.03" rgba="${DARK}"/>
    <body pos="0.6 0 0.1"><freejoint/><geom type="box" size="0.1 0.1 0.1" rgba="${CORAL}"/></body>
    <body pos="0.6 0 0.31"><freejoint/><geom type="box" size="0.1 0.1 0.1" rgba="${SUN}"/></body>
    <body pos="0.6 0 0.52"><freejoint/><geom type="box" size="0.1 0.1 0.1" rgba="${LEAF}"/></body>
    <body pos="0.6 0 0.73"><freejoint/><geom type="box" size="0.1 0.1 0.1" rgba="${BLUE}"/></body>
    <body pos="-1.3 0 1.2"><freejoint/><geom type="sphere" size="0.08" rgba="${VIOLET}"/></body>
    <body pos="-1.2 0.2 1.6"><freejoint/><geom type="sphere" size="0.06" rgba="${BLUE}"/></body>
    <body pos="-1.4 -0.2 2.0"><freejoint/><geom type="cylinder" size="0.07 0.05" rgba="${SUN}"/></body>
    <body pos="0 0.8 0.6"><freejoint/><geom type="capsule" size="0.05 0.2" euler="30 60 0" rgba="${LEAF}"/></body>
  </worldbody>
</mujoco>
`;

function chain(n) {
  let open = '', close = '';
  for (let i = 0; i < n; i++) {
    const color = i % 2 ? BLUE : SUN;
    open += `${'  '.repeat(i + 3)}<body name="link${i}" pos="0 0 ${i ? -0.12 : 0}">\n` +
      `${'  '.repeat(i + 4)}<joint type="ball" damping="0.002"/>\n` +
      `${'  '.repeat(i + 4)}<geom type="capsule" fromto="0 0 0 0 0 -0.12" size="0.025" rgba="${color}"/>\n`;
    close = `${'  '.repeat(i + 3)}</body>\n` + close;
  }
  return open + close;
}

const rope = `<mujoco model="rope">
  <!-- A chain of ${12} links joined by ball joints. Grab the end and swing it. -->
  <option timestep="0.002"/>
  <worldbody>
    <geom name="floor" type="plane" size="3 3 0.1"/>
    <geom type="sphere" pos="0 0 1.65" size="0.04" rgba="${DARK}"/>
    <body pos="0 0 1.6">
${chain(12)}    </body>
    <body pos="0.5 0.3 0.2"><freejoint/><geom type="box" size="0.2 0.2 0.2" rgba="${CORAL}"/></body>
  </worldbody>
</mujoco>
`;

export const PRESETS = [
  { id: 'pendulum', name: { en: 'Pendulum + boxes', zh: '摆锤 + 方块' }, xml: pendulum, camera: { pos: [1.2, -3.2, 1.3], target: [0, 0, 0.55] } },
  { id: 'double', name: { en: 'Double pendulum (chaos)', zh: '双摆（混沌）' }, xml: doublePendulum, camera: { pos: [0, -3.6, 1.2], target: [0, 0, 0.9] } },
  { id: 'boxes', name: { en: 'Falling things', zh: '掉落的物体' }, xml: boxes, camera: { pos: [1.8, -3, 1.6], target: [-0.2, 0, 0.4] } },
  { id: 'rope', name: { en: 'Rope', zh: '绳子' }, xml: rope, camera: { pos: [1.6, -2.8, 1.4], target: [0, 0, 0.9] } },
];
