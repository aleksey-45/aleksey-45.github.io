export interface Project {
  no: string;
  title: string;
  desc: string;
  tag: string;
  year: string;
}

export const projects: Project[] = [
  {
    no: '01',
    title: 'AIAOMR',
    desc: '人工智能与自动化光学乐谱识别。把乐谱图片转换成可编辑的 Guitar Pro 7/8 文件，同时输出 MusicXML 4.0；C++20 实现，以几何分析与模板匹配完成识别，不确定的结果明确标记为 Abstain。',
    tag: 'C++20',
    year: '2026',
  },
  {
    no: '02',
    title: 'Hustorbit',
    desc: '选课与规则引擎平台。React 前端 + 独立规则引擎包 + 后端服务 + 数据仓，把复杂的排课约束变成可验证、可回放的规则。',
    tag: 'React',
    year: '2026',
  },
  {
    no: '03',
    title: 'Hyacinthus · 雅辛托斯',
    desc: '只被赋予「生活」唯一指令的 AI 智慧生命。它没有身体，有看、读、写、想、说；在控制台里读书、写字、发呆，自己弄清楚生活是什么。',
    tag: 'AI · Python',
    year: '2026',
  },
  {
    no: '04',
    title: 'MajSpirit · 雀灵麻将',
    desc: '在线立直麻将平台服务端，Go 实现；完整规则判定、牌山与和牌验证。缘起是朋友连吃四破防后的一句「这个游戏一定有问题」。',
    tag: 'Go',
    year: '2026',
  },
  {
    no: '05',
    title: 'RoF_Stock',
    desc: 'A 股策略实验台与复盘分析：本地数据仓 + 回测内核 + 页面，覆盖数据、选股、回测、复盘、实验五个面；日常操作全部在页面上完成。',
    tag: '量化 · Python',
    year: '2026',
  },
  {
    no: '06',
    title: '华科课程助手',
    desc: 'Rust 核心库 + CLI + Tauri 2 桌面 GUI，读取「学在华科大」、知到与优学院的课程列表、章节目录、任务点与测验数据。',
    tag: 'Rust · Tauri',
    year: '2026',
  },
  {
    no: '07',
    title: 'Kingslayer',
    desc: '独立卡牌 Roguelike 游戏。围绕基础值、倍率与修正三类数值组织 J / Q / K / BOSS 的战斗；C++ 手写游戏核心与卡牌逻辑。',
    tag: 'C++ · 游戏',
    year: '2026',
  },
  {
    no: '08',
    title: 'OceanBase 数据库大赛',
    desc: '2026 年第六届 OceanBase 数据库大赛参赛工作区：25 天、30 题、620 分；PowerContext、seekdb AI 列与 AI 生态方向的答题记录与代码实验。',
    tag: '数据库 · 竞赛',
    year: '2026',
  },
  {
    no: '09',
    title: 'GameJam / LooPooL',
    desc: '华中科技大学 MoBius 48h Game Jam 参赛作品与 Godot 实验；48 小时内从一个念头变成一个能玩的东西。',
    tag: 'Godot · 游戏',
    year: '2026',
  },
];
