import type { LogoItem } from '../data/about';

function LogoItemView({ item }: { item: LogoItem }) {
  const img = <img src={item.src} alt={item.alt} className="logo-img" loading="lazy" />;
  if (!item.href) return img;
  return (
    <a href={item.href} target="_blank" rel="noreferrer" aria-label={item.alt}>
      {img}
      {item.label && <span className="logo-label">{item.label}</span>}
    </a>
  );
}

export default function LogoRow({ groups }: { groups: LogoItem[][] }) {
  return (
    <div className="logo-row">
      {groups.map((group, gi) => (
        <ul className="logo-group" key={gi}>
          {group.map((item) => (
            <li key={item.alt}>
              <LogoItemView item={item} />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
