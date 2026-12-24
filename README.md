# 剑与星光

剑与星光，个人博客。Astro 静态站，正式地址：https://linzebingo.github.io/blog/ 。

## 本地

Node.js 24 LTS。先运行 npm ci，再运行 npm run dev，打开 http://localhost:4321/blog/ 。
npm test 构建站点并检查旧文章路径、站内链接、SEO、RSS 和首页体积预算。
生产预览：npm run build，然后 npm run preview。

## 阅读界面

首次打开会跟随系统明暗偏好，右上角可切换并记住选择。首页营地和页面过渡遵循系统的「减少动态效果」设置。
静态 HTML 不依赖前端框架运行时或远程字体。主题切换、首页动效和文章阅读辅助使用少量内联脚本。

站名、首页文案或固定页标题改动时，可以更新像素字体子集：先运行 `npm run build`，再用装有
`fonttools[woff]==4.60.2` 的 Python 运行 `python3 scripts/subset-display-font.py`。输出文件是
`public/fonts/fusion-pixel/display.woff2`；现有原字体仍能提供新字形，日常发文章不必重新生成。

## 发文章

在 src/content/posts/<slug>/ 创建 index.md，文件头写 title、date，以及建议添加的 description。
可以写 tags（列表）和 sources（数组，每项含 name 和 HTTPS url；name 为小红书或抖音）。
正文用 Markdown，有图就放在文章目录并用相对路径引用。首页不会要求文章封面。
仅把确认要公开的材料提交到这个仓库，不要把个人工作台或未发表草稿链接到构建上。

## 发布到 GitHub Pages

确认文章可以公开后，推送或合并到 `master`。GitHub Actions 会自动构建、检查并发布；
检查失败时不会部署，线上仍是上一次成功的版本。PR 只跑检查，不发布。
在 [Blog checks and Pages](https://github.com/linzebingo/blog/actions/workflows/pages.yml) 查看进度；
需要手动重发时，可在同一页面点 Run workflow，选择 `master`。不必提交 `dist/`，也不必推送 `gh-pages`。

发布成功后访问 [博客首页](https://linzebingo.github.io/blog/) 或 `/blog/<slug>/`。
需要撤下最近一次改动时，在 `master` 上回退对应提交，推送后会重新构建和发布。

## 迁移记录

保留三个源码中的旧文章、关于页和原路径。jquery-ts-declaration 的源码不在旧 master，
正文及日期从 origin/gh-pages 的 rss.xml 恢复，原文代码高亮标签转换为 Markdown。
旧 Gatsby 注册的 sw.js 是退役入口，不向新页面注册 worker。旧 `/blog/archive/` 与标签地址会跳到新的文章列表。
