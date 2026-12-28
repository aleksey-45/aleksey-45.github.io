import { Link } from 'react-router-dom';
import WreathScene from '../components/WreathScene';
import { projects } from '../data/projects';

export default function Home() {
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
      </section>

      <section className="section" id="projects">
        <div className="wrap">
          <div className="section__head">
            <div>
              <p className="eyebrow">PROJECTS</p>
              <h2>做过的东西</h2>
            </div>
            <span className="section__count">
              {String(projects.length).padStart(2, '0')} ENTRIES
            </span>
          </div>

          <ol className="rows">
            {projects.map((p) => (
              <li className="row" key={p.no}>
                <div className="row__inner">
                  <span className="row__no">NO. {p.no}</span>
                  <span>
                    <h3 className="row__title">{p.title}</h3>
                    <p className="row__desc">{p.desc}</p>
                  </span>
                  <span className="row__meta">
                    <span className="tag">{p.tag}</span>
                    <span>{p.year}</span>
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section about" id="about">
        <div className="wrap">
          <div className="about__grid">
            <div>
              <p className="eyebrow" style={{ marginBottom: 18 }}>
                ABOUT
              </p>
              <p>
                <strong>我是 RoFtaCD。</strong>
                写代码，也写东西。平时折腾系统与工具、游戏、量化实验，以及一些说不清为什么但就是想做出来的小项目。
              </p>
              <p>
                这个主页只有黑白灰。顶上的山樱花环由 64 朵五瓣花组成，沿一条横向的立体 8
                字轨道运行，每一朵都转回镜头一侧，只靠透明度分层。点进去是博客，文章也按同一套规则排。
              </p>
            </div>
            <dl className="about__facts">
              <div>
                <dt>NAME</dt>
                <dd>RoFtaCD</dd>
              </div>
              <div>
                <dt>GITHUB</dt>
                <dd>aleksey-45</dd>
              </div>
              <div>
                <dt>STACK</dt>
                <dd>C++ · Rust · Go</dd>
              </div>
              <div>
                <dt>ALSO</dt>
                <dd>Python · React</dd>
              </div>
              <div>
                <dt>PLAY</dt>
                <dd>Godot</dd>
              </div>
              <div>
                <dt>PALETTE</dt>
                <dd>Black · White · Gray</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
