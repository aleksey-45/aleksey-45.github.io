export interface LogoItem {
  alt: string;
  src: string;
  href?: string;
  label?: string;
  scale?: number;
}

export const githubRow: LogoItem[] = [
  { alt: 'GitHub', src: '/logos/github.svg', href: 'https://github.com/aleksey-45', label: '@aleksey-45' },
  { alt: '知乎', src: '/logos/zhihu.svg', href: 'https://www.zhihu.com/people/a-lie-ke-xie-da-45', label: '@RoFtaCD' },
];

export const stackGroups: LogoItem[][] = [
  [
    { alt: 'C', src: '/logos/c.svg' },
    { alt: 'C++', src: '/logos/cplusplus.svg' },
    { alt: 'JavaScript', src: '/logos/javascript.svg' },
  ],
  [
    { alt: 'a_little_Python', src: '/logos/python.svg' },
    { alt: 'a_little_Go', src: '/logos/go.svg', scale: 1.55 },
    { alt: 'a_little_Godot', src: '/logos/godot.webp', scale: 1.25 },
    { alt: 'a_little_TypeScript', src: '/logos/typescript.svg' },
    { alt: 'a_little_React', src: '/logos/react.svg' },
  ],
];

export const aiRow: LogoItem[] = [
  { alt: 'DeepSeek', src: '/logos/deepseek.svg', scale: 1.35 },
  { alt: 'MiniMax', src: '/logos/minimax.svg', scale: 1.05 },
  { alt: 'Oh My Pi', src: '/logos/omp.svg', scale: 1.2 },
];

export const schoolGroups: LogoItem[][] = [
  [
    { alt: '华中科技大学', src: '/logos/hust-mask.webp', scale: 0.95 },
    { alt: '华中科技大学计算机学院', src: '/logos/hust-cs-mask.webp', scale: 0.95 },
    { alt: '福州一中', src: '/logos/fzyz-mask.webp', scale: 1.15 },
  ],
  [
    { alt: '冰岩作坊', src: '/logos/bingyan-mask.webp', scale: 1.35 },
    { alt: '区区5', src: '/logos/ququ5-mask.webp', scale: 1.35 },
  ],
];
