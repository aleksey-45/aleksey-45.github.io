export interface Project {
  no: string;
  title: string;
  desc: string;
  href: string;
  logo: string;
}

export const projects: Project[] = [
  {
    no: '01',
    title: 'AIAOMR',
    desc: '人工智能与自动化光学乐谱识别。把乐谱图片转换成可编辑的 Guitar Pro 7/8 与 MusicXML 4.0 文件。',
    href: 'https://github.com/aleksey-45/AIAOMR',
    logo: '/logos/aiaomr-mask.webp',
  },
  {
    no: '02',
    title: 'Hustorbit',
    desc: '面向华中科技大学的选课与规则引擎平台，把排课约束做成可验证、可回放的规则。',
    href: 'https://github.com/Terrified-of-Logic/hustorbit',
    logo: '/logos/hustorbit-mask.webp',
  },
  {
    no: '03',
    title: 'The Cyancular Ruins',
    desc: '像素风 2D 横版平台动作射击游戏。以 Godot 实现环面无缝世界、可破坏地形、地图编辑器与 1v1 / 团队 / 大乱斗联机对战。',
    href: 'https://github.com/aleksey-45/the-cyancular-ruins',
    logo: '/logos/cyancular-mask.webp',
  },
  {
    no: '04',
    title: 'Kingslayer',
    desc: '独立卡牌 Roguelike 游戏。围绕基础值、倍率与修正组织战斗，核心逻辑用 C++ 手写。',
    href: 'https://github.com/aleksey-45/old_kingslayer',
    logo: '/logos/kingslayer-mask.webp',
  },
  {
    no: '05',
    title: 'Twilight Tomb',
    desc: '华中科技大学 MoBius 48 小时 Game Jam 参赛作品，团队获得最佳人气奖和最佳新人奖。',
    href: 'https://github.com/Bipilian/GameJam',
    logo: '/logos/twilight-tomb-mask.webp',
  },
];
