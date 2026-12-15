// Two copies of the lesson-4 cart-pole for lesson 6: back = perfect computer, front = virtual board.
function cartpole(prefix, y, cartRgba, poleRgba) {
  return `
    <body name="${prefix}cart" pos="0 ${y} 0.06">
      <joint name="${prefix}slider" type="slide" axis="1 0 0" range="-2.4 2.4" limited="true" damping="0.2"/>
      <geom type="box" size="0.18 0.1 0.06" mass="1" rgba="${cartRgba}"/>
      <body name="${prefix}pole" pos="0 0 0.06">
        <joint name="${prefix}hinge" type="hinge" axis="0 1 0" damping="0.002"/>
        <geom type="capsule" fromto="0 0 0 0 0 0.6" size="0.022" mass="0.2" rgba="${poleRgba}"/>
        <geom type="sphere" pos="0 0 0.6" size="0.045" mass="0.05" rgba="1 0.82 0.25 1"/>
      </body>
    </body>`;
}

export const TWIN_XML = `<mujoco model="sim vs board">
  <option timestep="0.002"/>
  <default><geom contype="0" conaffinity="0"/></default>
  <worldbody>
    <geom name="floor" type="plane" size="4 3 0.1" pos="0 0 -0.12"/>
    <geom type="box" pos="0 0.7 -0.02" size="2.6 0.03 0.02" rgba="0.2 0.22 0.26 1"/>
    <geom type="box" pos="0 0 -0.02" size="2.6 0.03 0.02" rgba="0.2 0.22 0.26 1"/>
    ${cartpole('ideal_', 0.7, '0.62 0.66 0.72 1', '0.62 0.66 0.72 1')}
    ${cartpole('board_', 0, '0.06 0.42 0.48 1', '1 0.35 0.31 1')}
  </worldbody>
  <actuator>
    <motor joint="ideal_slider" gear="15" ctrlrange="-1 1" ctrllimited="true"/>
    <motor joint="board_slider" gear="15" ctrlrange="-1 1" ctrllimited="true"/>
  </actuator>
</mujoco>`;
