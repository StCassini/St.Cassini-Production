# St.Cassini Production

个人网站。单页长滚动，背景色随滚动在六个色块之间连续过渡。
纯静态，无框架、无构建步骤、无外部依赖（字体已本地化）。

---

## 一、目录结构

```
index.html          页面骨架（不含任何文案）
css/site.css        设计系统：配色、字号、动效
js/site.js          渲染 + 动效 + Unix 时间戳
content/site.json   ← 全站所有文字都在这里
fonts/              5 个 woff2（GT Standard / Inter / Geist Mono / JetBrains Mono）
admin/              编辑后台（Decap CMS）
  index.html
  config.yml
  oauth-worker.js   GitHub OAuth 代理，部署到 Cloudflare Workers
_headers            Cloudflare 缓存与安全头
```

**改文字只需要动 `content/site.json` 一个文件。**

---

## 二、本地预览

因为 `js/site.js` 要 `fetch('content/site.json')`，**直接双击 index.html 会白屏**
（浏览器禁止 `file://` 跨域读取）。用任意静态服务器都行：

```powershell
# 方法 A：Python
python -m http.server 8000

# 方法 B：VS Code 装 Live Server 插件，右键 index.html → Open with Live Server
```

然后打开 <http://127.0.0.1:8000>。

---

## 三、部署到 Cloudflare Pages

### 1. 推文件到 GitHub

新建一个空仓库（建议 `st-cassini-production`）。

> ⚠️ **拖拽时拖「这个文件夹里的内容」，不要拖整个文件夹本身。**
> 如果拖了整个文件夹，仓库根目录会多出一层 `St.Cassini Production/`，网站就打不开了。

拖进 GitHub 网页上传框后，仓库根目录应当**直接**是：

```
index.html
css/  js/  fonts/  content/  admin/
_headers
```

上传有 100 个文件 / 单个 25MB 的限制，这套文件远低于上限（约 20 个文件、350KB）。

### 2. 建 Cloudflare Pages 项目

Workers & Pages → Create → Pages → Connect to Git → 选这个仓库，然后：

| 设置项 | 填什么 |
|---|---|
| Framework preset | **None** |
| Build command | **留空** |
| Build output directory | **留空**（或填 `/`） |
| Production branch | **main** |

> 第三项填错成 `dist` 这种目录会得到一个「部署成功但全站 404」的站，
> 因为你的文件根本不在那个目录里。这就是上一次踩的坑。

保存后等 1 分钟，访问 `https://st-cassini-production.pages.dev`。

### 3. 绑定自己的域名（可选）

Pages 项目 → Custom domains → 添加域名 → 按提示在域名商加一条 CNAME。
绑定后，把域名写进仓库根目录一个名为 `CNAME` 的文件（只有一行，不要 http 前缀）。

---

## 四、编辑后台（只有授权人员能改）

### 权限模型

**谁能改 = GitHub 仓库的 Collaborators 名单。**
GitHub 仓库 → Settings → Collaborators → Add people。
只有名单里的账号能登录 CMS、能提交 commit；你随时可以移除。

这不是「网页上放个密码」那种假锁——鉴权发生在 GitHub 服务器，
前端拿不到任何可以伪造的凭据。

### 一次性配置（三步，约 10 分钟）

**① 建 GitHub OAuth App**

GitHub → Settings → Developer settings → OAuth Apps → New OAuth App：

| 字段 | 值 |
|---|---|
| Application name | St.Cassini CMS |
| Homepage URL | `https://st-cassini-production.pages.dev` |
| Authorization callback URL | `https://<你的worker>.workers.dev/callback` |

记下 **Client ID**，再生成一个 **Client Secret**。

**② 部署 OAuth 代理**

Cloudflare → Workers & Pages → Create → Worker，把 `admin/oauth-worker.js`
的内容整个粘贴进去替换默认代码，然后在 Settings → Variables 里加两个**加密变量**：

```
GITHUB_CLIENT_ID     = 上一步的 Client ID
GITHUB_CLIENT_SECRET = 上一步的 Client Secret
```

部署后得到类似 `https://stcassini-oauth.xxx.workers.dev` 的地址。
回去把 OAuth App 的 callback URL 改成 `https://<这个地址>/callback`。

**③ 改 config.yml**

打开 `admin/config.yml`，改两行：

```yaml
repo: StCassini/st-cassini-production        # 你的仓库
base_url: https://stcassini-oauth.xxx.workers.dev   # 刚部署的 Worker
```

提交。之后访问 `https://st-cassini-production.pages.dev/admin/` 即可登录编辑。

### 没配好之前怎么改文字

直接在 GitHub 网页上点开 `content/site.json` → 右上角铅笔 → 改 → Commit。
一样会触发自动部署，只是没有可视化表单。

---

## 五、改文字会立刻生效吗

会。CMS 或 GitHub 上的任何提交都会触发 Cloudflare Pages 重新部署，
通常 30～60 秒后线上更新。`_headers` 里已把 `content/*` 设为不缓存。

---

## 六、设计说明

- 配色取自 Shopify Editions · Fall '26 的品牌色板：
  `#051daa` 蓝 → `#7000a9` 紫 → `#b2005b` 品红 → `#00632e` 绿 → `#b03400` 橙 → `#0f0f0f` 石墨
- 标题字体 GT Standard，正文 Inter，编号/日期/时间戳 Geist Mono
- 背景色不是切换而是**连续插值**：以视口中线为采样点，在章节交界处做平滑过渡
- 底部是实时 Unix 时间戳，每秒 +1，带一次轻微跳动
- 全部动效都尊重 `prefers-reduced-motion`

### 字体授权提醒

GT Standard 是从 Shopify 官网抓取的商用字体。个人展示没问题；
若要正式商用／接客户项目，建议把 `css/site.css` 里 `--font-display`
换成本地的 `"Inter"`（免费开源，观感接近）。
