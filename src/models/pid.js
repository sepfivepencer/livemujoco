// A one-joint arm driven by a torque motor, used in the PID lesson.
export const PID_ARM_XML = `<mujoco model="pid arm">
  <option timestep="0.002"/>
  <worldbody>
    <geom name="floor" type="plane" size="2 2 0.1"/>
    <geom name="stand" type="box" pos="0 0.13 0.35" size="0.06 0.06 0.35" rgba="0.2 0.22 0.26 1"/>
    <geom name="motor" type="cylinder" fromto="0 0.18 0.7 0 -0.04 0.7" size="0.05" rgba="0.2 0.22 0.26 1"/>
    <body name="arm" pos="0 0 0.7">
      <joint name="shoulder" type="hinge" axis="0 -1 0" damping="0.02"/>
      <geom type="capsule" fromto="0 0 0 0.5 0 0" size="0.03" mass="0.4" rgba="0.24 0.55 0.99 1"/>
      <body name="payload" pos="0.5 0 0">
        <geom type="sphere" size="0.06" mass="0.2" rgba="1 0.35 0.31 1"/>
      </body>
    </body>
  </worldbody>
  <actuator>
    <motor name="motor" joint="shoulder" ctrlrange="-6 6" ctrllimited="true"/>
  </actuator>
</mujoco>`;
