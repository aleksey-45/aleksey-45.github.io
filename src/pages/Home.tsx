import { useLayoutEffect } from 'react';
import { Link } from 'react-router-dom';
import LogoRow from '../components/LogoRow';
import Typewriter from '../components/Typewriter';
import WreathScene from '../components/WreathScene';
import { aiRow, githubRow, schoolGroups, stackGroups } from '../data/about';
import { projects } from '../data/projects';

export default function Home() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add('hero-reveal');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.reveal-section'));
    if (reduce) {
      sections.forEach((s) => s.classList.add('is-revealed'));
      return () => root.classList.remove('hero-reveal');
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
    );
    sections.forEach((s) => observer.observe(s));
    return () => {
      observer.disconnect();
      root.classList.remove('hero-reveal');
    };
  }, []);
  return (
    <main id="top">
      <section className="hero" aria-label="RoFtaCD">
        <WreathScene />
        <div className="wrap hero__copy">
          <h1 className="hero__title">RoFtaCD</h1>
          <Link className="hero__enter" to="/blog">
            进入博客<span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="wrap hero__footer">
          <Typewriter text={'羿弯弓属矢，那不中足，\n令久不得奔，\n讵教晨光夕昏。'} />
        </div>
      </section>

      <section className="section reveal-section" id="projects">
        <div className="wrap">
          <div className="section__head">
            <h2 className="section__title">PROJECTS</h2>
          </div>

          <ol className="rows">
            {projects.map((p) => (
              <li className="row reveal-item" key={p.no}>
                <a
                  className="row__inner link row__inner--project"
                  href={p.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="row__no">NO. {p.no}</span>
                  <span>
                    <h3 className="row__title">{p.title}</h3>
                    <p className="row__desc">{p.desc}</p>
                  </span>
                  <span className="row__logo">
                    <img src={p.logo} alt={p.title} loading="lazy" />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section about reveal-section" id="about">
        <div className="wrap">
          <div className="section__head">
            <h2 className="section__title">ABOUT</h2>
          </div>
          <div className="about__grid">
            <div>
              <p>
                <strong>RoFtaCD / 罗甫文</strong>
              </p>
              <ul className="about__roles">
                <li>程序员</li>
                <li>现代诗诗人</li>
                <li>乐队贝斯手</li>
                <li>华中科技大学大一学生</li>
                <li>冰岩作坊成员</li>
              </ul>
            </div>
            <div className="about__logos">
              <LogoRow groups={[githubRow]} />
              <LogoRow groups={stackGroups} />
              <LogoRow groups={[aiRow]} />
              <LogoRow groups={schoolGroups} />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
