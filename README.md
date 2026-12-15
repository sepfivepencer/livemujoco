# LiveMuJoCo 🤖

**Learn robots by playing with them.** Friendly, interactive lessons on robot simulation, control, AI and hardware, all running in your browser with the official [MuJoCo](https://mujoco.org) physics engine (WebAssembly). English and 中文.

**边玩边学机器人。** 在浏览器里用官方 MuJoCo 物理引擎学习机器人仿真、控制、AI 和硬件。支持英文和中文。

## Learning path / 学习路线

| # | Lesson | 课程 | Status |
|---|--------|------|--------|
| 1 | Playground: bodies, joints, MJCF, gravity, contacts | 物理游乐场 | ✅ |
| 2 | PID control: hold an arm against gravity | PID 控制 | ✅ |
| 3 | Robot arm: forward and inverse kinematics, the Jacobian | 机械臂 | ✅ |
| 4 | AI balance: train a cart-pole policy in the browser (ARS, Web Worker) | AI 平衡 | ✅ |
| 5 | Hardware lab: virtual board, servos, knob, distance sensor, IMU, LED; write Arduino-style programs | 硬件实验室 | ✅ |
| 6 | AI on hardware: loop rate, encoder resolution, compute time, motor lag, int8 | AI 上硬件 | ✅ |
| 7 | Next steps: links, a real-hardware starter kit, MuJoCo in Python | 下一步 | ✅ |

## Run locally / 本地运行

```sh
npm install
npm run dev      # open the printed http://localhost:5173 URL
npm test         # compiles every model, checks IK and that the AI can learn
npm run build    # static site in dist/
```

Needs Node 20+ and a modern desktop browser (Chrome, Edge, Firefox or Safari).

## How it is built

- [`@mujoco/mujoco`](https://www.npmjs.com/package/@mujoco/mujoco): official MuJoCo WebAssembly bindings from Google DeepMind.
- [three.js](https://threejs.org) for 3D. `src/sim.js` turns MuJoCo geoms into meshes, steps physics in real time and lets you drag bodies with the mouse.
- Plain JavaScript + [Vite](https://vite.dev). No server: the site deploys to GitHub Pages via `.github/workflows/deploy.yml`.

```
src/
  main.js        router, top bar, language switch
  sim.js         MuJoCo + three.js viewer
  i18n.js        English / 中文 helper
  frame.js       shared lesson layout
  lessons/       one file per lesson
  models/        MJCF robot files
```

### Adding a lesson

Create `src/lessons/<id>.js` exporting `{ mount(main, { mj }), tasks }`, then add `load: () => import('./lessons/<id>.js')` to its entry in `src/lessons.js`. Keep every text as `{ en, zh }`.
