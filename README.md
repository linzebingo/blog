# 剑与魔法

牧羊的个人博客。Astro 静态站，正式地址：https://linzebingo.github.io/blog/ 。

## 本地

Node.js 24 LTS。先运行 npm ci，再运行 npm run dev，打开 http://localhost:4321/blog/ 。
npm test 构建站点并检查旧文章路径、站内链接、SEO、RSS 和首页体积预算。
生产预览：npm run build，然后 npm run preview。

## 发文章

在 src/content/posts/<slug>/ 创建 index.md，文件头写 title、date，以及建议添加的 description。
可以写 tags（列表）和 sources（数组，每项含 name 和 HTTPS url；name 为小红书或抖音）。
正文用 Markdown，有图就放在文章目录并用相对路径引用。首页不会要求文章封面。
仅把确认要公开的材料提交到这个仓库，不要把个人工作台或未发表草稿链接到构建上。

## 切换 GitHub Pages

当前迁移不会变更线上站。合并后，在仓库 Settings → Pages 选择 GitHub Actions，
再从 master 手动运行 Blog checks and Pages。普通 push 或 PR 只验证构建。
发布后抽查 /blog/、旧文章、/blog/rss.xml 和 /blog/sitemap.xml；如有需要可在搜索引擎控制台提交 Sitemap。
GitHub Pages 的项目地址一直使用 /blog/。如临时回退，可把 Pages 来源恢复为旧 gh-pages 分支（该分支未改动）。

## 迁移记录

保留三个源码中的旧文章、关于页和原路径。jquery-ts-declaration 的源码不在旧 master，
正文及日期从 origin/gh-pages 的 rss.xml 恢复，原文代码高亮标签转换为 Markdown。
旧 Gatsby 注册的 sw.js 是退役入口，不向新页面注册 worker。
