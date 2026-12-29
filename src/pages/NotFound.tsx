import { Link } from 'react-router-dom';
import '../styles/blog.css';

export default function NotFound() {
  return (
    <main className="not-found">
      <p className="not-found__code" aria-hidden="true">404</p>
      <h1>页面不存在</h1>
      <p>根本没有这样的页面</p>
      <div className="not-found__links">
        <Link to="/">回到首页</Link>
        <Link to="/blog">浏览文章</Link>
      </div>
    </main>
  );
}
