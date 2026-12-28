---
title: 花环：一条会呼吸的 8 字
description: 把勒姆尼斯卡特曲线放进透视相机，让 64 朵花共享同一相位，再把正弦调进速度曲线。
date: 2026-12-28
tags: [生成, 几何]
---

主页顶上的花环其实只有三样东西：一条三维曲线、一台透视相机、64 朵五瓣花。

## 曲线

轨道是三维的勒姆尼斯卡特曲线：

$$x = A\cos\theta,\quad y = B\sin 2\theta,\quad z = -D_z\sin\theta$$

负的 $z$ 项让左环靠近镜头、右环退远，透视自然做出“左大右小”。$B$ 与 $D_z$ 压小、俯仰压到 0.18 rad，整个 8 字就横向铺开、显得扁平。

## 相机

- 焦距 = 相机距离 = 760，投影比例 $s = \frac{CAM}{CAM - z'}$
- 偏航 0.34 rad 让镜头略偏向左侧
- 鼠标视差只贡献很小的 yaw / pitch 偏移

## 速度

所有花共享同一个相位，沿轨道等距推进，但速度曲线不是线性的：

```js
const SPEED_AMP = 0.3;
function uAtProgress(frac) {
  const w = TAU;
  return frac - (SPEED_AMP / w) * (Math.cos(w * frac) - 1);
}
```

速度在 0.70 到 1.30 倍之间做一次完整正弦呼吸，一个周期 37.3 秒。既不是匀速转动，也不会让花聚成一团。

## 渲染

- 64 朵花全部用 SVG polygon + circle，白色填充，无描边
- 每帧按深度对花朵排序，花内再按部件深度排序
- `IntersectionObserver` 在 hero 滚出视口时停掉 rAF，滚回来再续上
- `prefers-reduced-motion` 时给出一个静止帧
