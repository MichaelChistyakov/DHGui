/** Post-build: load CSS first, then JS, with bust query so phones don't stick to stale assets. */
export function appLoaderPlugin({
  base = '/',
  js = 'assets/index.js',
  css = 'assets/index.css',
} = {}) {
  return {
    name: 'app-loader-bust',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        // Dev uses Vite HMR entry — leave as-is.
        if (ctx.server) return html

        const withoutAssets = html
          .replace(/<link\b[^>]*\bhref="[^"]*assets\/index\.css"[^>]*>\s*/gi, '')
          .replace(/<script\b[^>]*\bsrc="[^"]*assets\/index\.js"[^>]*>\s*<\/script>\s*/gi, '')

        const loader = `
    <script id="app-loader" data-base="${base}" data-js="${js}" data-css="${css}">
      (function () {
        var loader = document.currentScript;
        var bust = Date.now().toString(36) + Math.random().toString(36).slice(2);
        var base = loader.getAttribute('data-base') || '/';
        var js = loader.getAttribute('data-js');
        var css = loader.getAttribute('data-css');
        var jsStarted = false;

        function loadJs() {
          if (jsStarted || !js) return;
          jsStarted = true;
          var script = document.createElement('script');
          script.type = 'module';
          script.src = base + js + '?v=' + bust;
          document.body.appendChild(script);
        }

        if (css) {
          var link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = base + css + '?v=' + bust;
          link.addEventListener('load', loadJs, { once: true });
          link.addEventListener('error', loadJs, { once: true });
          document.head.appendChild(link);
          // Don't hang forever if load events never fire.
          window.setTimeout(loadJs, 8000);
        } else {
          loadJs();
        }

        loader.remove();
      })();
    </script>`

        if (/<\/body>/i.test(withoutAssets)) {
          return withoutAssets.replace(/<\/body>/i, `${loader}\n  </body>`)
        }
        return withoutAssets + loader
      },
    },
  }
}

