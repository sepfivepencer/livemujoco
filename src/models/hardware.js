// A pan-tilt "sensor turret" driven by two hobby servos, for the virtual hardware lab.
// It carries a distance sensor (MuJoCo rangefinder) and an IMU (accelerometer + gyro),
// with an LED on the base and some obstacles around it.
const DARK = '0.2 0.22 0.26 1', BLUE = '0.24 0.55 0.99 1', SUN = '1 0.82 0.25 1', CORAL = '1 0.35 0.31 1', LEAF = '0.12 0.71 0.48 1', VIOLET = '0.48 0.36 1 1';

export const HW_XML = `<mujoco model="pan-tilt turret">
  <option timestep="0.002"/>
  <default>
    <joint damping="0.05" armature="0.002"/>
    <position kp="8" dampratio="1"/>
  </default>
  <worldbody>
    <geom name="floor" type="plane" size="3 3 0.1"/>
    <!-- the board's box with its LED -->
    <geom name="box" type="box" pos="0 0 0.03" size="0.09 0.07 0.03" rgba="0.06 0.42 0.48 1"/>
    <geom name="led" type="sphere" pos="0.06 -0.05 0.065" size="0.012" rgba="0.35 0.1 0.1 1"/>
    <body name="pan" pos="0 0 0.07">
      <joint name="pan" type="hinge" axis="0 0 1" range="-90 90"/>
      <geom type="cylinder" pos="0 0 0.015" size="0.045 0.015" rgba="${SUN}"/>
      <geom type="box" pos="0 0 0.05" size="0.02 0.03 0.03" rgba="${BLUE}"/>
      <body name="tilt" pos="0 0 0.07">
        <joint name="tilt" type="hinge" axis="0 -1 0" range="-60 60"/>
        <geom type="cylinder" fromto="0 -0.035 0 0 0.035 0" size="0.018" rgba="${DARK}"/>
        <geom type="box" pos="0.05 0 0" size="0.05 0.012 0.012" rgba="${BLUE}"/>
        <geom name="head" type="box" pos="0.11 0 0" size="0.015 0.035 0.018" rgba="${LEAF}"/>
        <geom type="cylinder" pos="0.127 -0.016 0" euler="0 90 0" size="0.011 0.004" rgba="0.92 0.92 0.92 1"/>
        <geom type="cylinder" pos="0.127 0.016 0" euler="0 90 0" size="0.011 0.004" rgba="0.92 0.92 0.92 1"/>
        <site name="eye" pos="0.13 0 0" euler="0 90 0" size="0.005"/>
        <site name="imu" pos="0.1 0 0" size="0.005"/>
      </body>
    </body>
    <!-- obstacles for the distance sensor -->
    <geom name="wall" type="box" pos="0.6 0 0.25" size="0.03 0.35 0.25" rgba="${CORAL}"/>
    <geom type="box" pos="0.2 0.75 0.15" euler="0 0 20" size="0.12 0.08 0.15" rgba="${VIOLET}"/>
    <geom type="cylinder" pos="-0.1 -0.45 0.2" size="0.08 0.2" rgba="${SUN}"/>
    <geom type="box" pos="0.35 -0.5 0.1" size="0.08 0.08 0.1" rgba="${LEAF}"/>
  </worldbody>
  <actuator>
    <position name="servo1" joint="pan" ctrlrange="-1.5708 1.5708"/>
    <position name="servo2" joint="tilt" ctrlrange="-1.0472 1.0472"/>
  </actuator>
  <sensor>
    <rangefinder name="distance" site="eye"/>
    <accelerometer name="accel" site="imu"/>
    <gyro name="gyro" site="imu"/>
  </sensor>
</mujoco>`;
