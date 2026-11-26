/**
 * GitHub OAuth 代理（Cloudflare Worker）
 * ------------------------------------------------------------
 * 作用：Decap CMS 是纯静态页面，没法安全地保存 GitHub 的 client_secret，
 *       所以需要一个极小的服务端来换取 token。就是这一份。
 *
 * 部署步骤见 README「编辑后台」一节。需要的两个环境变量：
 *   GITHUB_CLIENT_ID
 *   GITHUB_CLIENT_SECRET
 */

const PROTOCOL = 'https';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1) 前端点「用 GitHub 登录」→ 跳到 GitHub 授权页
    if (path === '/auth') {
      const redirect = `${PROTOCOL}://${url.host}/callback`;
      const authorize = new URL('https://github.com/login/oauth/authorize');
      authorize.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
      authorize.searchParams.set('redirect_uri', redirect);
      authorize.searchParams.set('scope', 'repo,user');
      authorize.searchParams.set('state', crypto.randomUUID());
      return Response.redirect(authorize.toString(), 302);
    }

    // 2) GitHub 回调 → 用 code 换 access_token → 回传给打开它的窗口
    if (path === '/callback') {
      const code = url.searchParams.get('code');
      if (!code) return new Response('缺少 code', { status: 400 });

      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
        }),
      });
      const data = await tokenRes.json();

      if (!data.access_token) {
        return new Response('授权失败：' + JSON.stringify(data), { status: 400 });
      }

      const payload = JSON.stringify({ token: data.access_token, provider: 'github' });
      const html = `<!doctype html><html><body><script>
        (function(){
          function receiveMessage(e){
            window.opener.postMessage('authorization:github:success:${payload}', e.origin);
            window.removeEventListener('message', receiveMessage, false);
          }
          window.addEventListener('message', receiveMessage, false);
          window.opener.postMessage('authorizing:github', '*');
        })();
      </script></body></html>`;

      return new Response(html, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }

    return new Response('GitHub OAuth proxy is running. 用 /auth 开始授权。', {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  },
};
