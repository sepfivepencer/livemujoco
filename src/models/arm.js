// A 3-joint arm (base yaw, shoulder, elbow) with servo-like position actuators,
// plus a pink "mocap" ball the learner can drag around as the IK target.
const DARK = '0.2 0.22 0.26 1', BLUE = '0.24 0.55 0.99 1', SUN = '1 0.82 0.25 1', PINK = '1 0.36 0.6 1';

export const ARM_XML = `<mujoco model="3-joint arm">
  <option timestep="0.002"/>
  <default>
    <joint damping="0.15" armature="0.01"/>
    <position kp="150" dampratio="1"/>
    <geom contype="0" conaffinity="0" density="400"/>
  </default>
  <worldbody>
    <geom name="floor" type="plane" size="2 2 0.1" contype="1" conaffinity="1"/>
    <geom name="base" type="cylinder" pos="0 0 0.04" size="0.12 0.04" rgba="${DARK}"/>
    <body name="turntable" pos="0 0 0.08">
      <joint name="yaw" type="hinge" axis="0 0 1" range="-170 170"/>
      <geom type="cylinder" pos="0 0 0.04" size="0.08 0.04" rgba="${SUN}"/>
      <body name="upper" pos="0 0 0.12">
        <joint name="shoulder" type="hinge" axis="0 1 0" range="-100 100"/>
        <geom type="cylinder" fromto="0 -0.05 0 0 0.05 0" size="0.05" rgba="${DARK}"/>
        <geom type="capsule" fromto="0 0 0 0 0 0.35" size="0.035" rgba="${BLUE}"/>
        <body name="fore" pos="0 0 0.35">
          <joint name="elbow" type="hinge" axis="0 1 0" range="-150 150"/>
          <geom type="cylinder" fromto="0 -0.045 0 0 0.045 0" size="0.045" rgba="${DARK}"/>
          <geom type="capsule" fromto="0 0 0 0 0 0.3" size="0.03" rgba="${BLUE}"/>
          <geom type="sphere" pos="0 0 0.31" size="0.035" rgba="${SUN}"/>
          <site name="hand" pos="0 0 0.31" size="0.01"/>
        </body>
      </body>
    </body>
    <body name="target" mocap="true" pos="0.35 0.15 0.35">
      <geom type="sphere" size="0.04" rgba="${PINK}"/>
    </body>
  </worldbody>
  <actuator>
    <position name="yaw" joint="yaw" ctrlrange="-2.97 2.97"/>
    <position name="shoulder" joint="shoulder" ctrlrange="-1.75 1.75"/>
    <position name="elbow" joint="elbow" ctrlrange="-2.62 2.62"/>
  </actuator>
</mujoco>`;
