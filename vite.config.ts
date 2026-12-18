import { dirname, relative, resolve } from 'path'
import type { ConfigEnv, UserConfig } from 'vite'
import { loadEnv, normalizePath } from 'vite'
import { createVitePlugins } from './build/vite'
import { exclude, include } from './build/vite/optimize'
// 当前执行node命令时文件夹的地址(工作目录)
const root = process.cwd()

// 路径查找
function pathResolve(dir: string) {
  return resolve(root, '.', dir)
}

function getRelativeScssUsePath(filename: string, targetPath: string) {
  const cleanFilename = filename.split('?')[0]
  const relativePath = normalizePath(relative(dirname(cleanFilename), targetPath))
  return relativePath.startsWith('.') ? relativePath : `./${relativePath}`
}

// https://vitejs.dev/config/
export default ({ command, mode, isPreview }: ConfigEnv): UserConfig => {
  const isBuild = command === 'build'
  // 统一使用 Vite 解析后的 mode，兼容 --mode=x、--host 在前等任意参数顺序
  const env = loadEnv(mode, root) as any
  // 生产构建不可依赖 NODE_ENV 判断是否为本地开发，也不能打包默认密码。
  if (isBuild && process.env.VITE_APP_DEFAULT_LOGIN_PASSWORD) {
    throw new Error('Default login passwords are not allowed in client builds')
  }
  // 遗留配置可能含演示账号、固定密钥或 HTTP 地址，不能注入浏览器（包括动态 env 访问）。
  const ignored = [
    'VITE_APP_DEFAULT_LOGIN_USERNAME',
    'VITE_APP_DEFAULT_LOGIN_PASSWORD',
    'VITE_APP_API_ENCRYPT_REQUEST_KEY',
    'VITE_APP_API_ENCRYPT_RESPONSE_KEY'
  ]
  for (const key of ignored) delete env[key]
  const hosted = isBuild && !['env.local', 'dev', 'development'].includes(mode)
  if (hosted) {
    // 托管版默认同源；跨域仅接受构建进程明确指定的 HTTPS 地址。
    env.VITE_BASE_URL = process.env.VITE_BASE_URL ?? ''
    const api = new URL(env.VITE_BASE_URL + env.VITE_API_URL, 'https://localhost')
    if (api.protocol !== 'https:' || api.username || api.password) {
      throw new Error('Admin API must use HTTPS')
    }
  }
  const localDev =
    command === 'serve' && !isPreview && ['env.local', 'dev', 'development'].includes(mode)
  const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
  const apiPrefix = String(env.VITE_API_URL ?? '')
  const localApiTarget = (() => {
    if (
      !localDev ||
      env.VITE_DEV_API_PROXY === 'false' ||
      (process.env.VITE_BASE_URL !== undefined && env.VITE_DEV_API_PROXY !== 'true') ||
      !/^\/[a-zA-Z0-9_/-]+$/.test(apiPrefix) ||
      apiPrefix.startsWith('//') ||
      apiPrefix.endsWith('/')
    ) {
      return undefined
    }
    try {
      const url = new URL(env.VITE_BASE_URL)
      if (
        !loopbackHosts.has(url.hostname) ||
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      ) {
        return undefined
      }
      return url.origin
    } catch {
      return undefined
    }
  })()
  const variablesScssPath = pathResolve('src/styles/variables.scss')
  // CSS 产物目标：VITE_CSS_TARGET 为逗号分隔的目标（如 chrome87,safari14），设置时用于 CSS 转换与压缩，
  // 避免 autoprefixer 加的前缀按默认现代目标被剔除；未设置保持 Vite 默认。只影响 CSS，不代表 JS 及依赖兼容这些浏览器；无效目标构建报错
  const cssTarget = String(env.VITE_CSS_TARGET || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return {
    base: env.VITE_BASE_PATH,
    define: {
      __AUTH_LOCAL_DEV__: localDev,
      __DEV_ADMIN_API_PROXY__: !!localApiTarget
    },
    // 服务端渲染
    server: {
      port: env.VITE_PORT, // 端口号
      // 默认只在回环监听代理；容器、远程调试可显式使用原有直连模式。
      host: localApiTarget ? 'localhost' : '0.0.0.0',
      open: env.VITE_OPEN === 'true',
      proxy: localApiTarget
        ? {
            // 后端直接处理该前缀；不剥离 /admin-api，不转发其它路由。
            [`^${apiPrefix}(?:/|\\?|$)`]: {
              target: localApiTarget,
              changeOrigin: true,
              bypass(req) {
                // 即使显式用 --host 开放 Vite 页面，也不能从局域网或跨站调用本机代理。
                const address = req.socket.remoteAddress
                if (
                  address !== '127.0.0.1' &&
                  address !== '::1' &&
                  address !== '::ffff:127.0.0.1'
                ) {
                  return false
                }
                try {
                  const scheme =
                    'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http'
                  const origin = new URL(`${scheme}://${req.headers.host ?? ''}`)
                  if (
                    !loopbackHosts.has(origin.hostname) ||
                    (req.headers.origin && req.headers.origin !== origin.origin)
                  ) {
                    return false
                  }
                } catch {
                  return false
                }
              },
              configure(proxy) {
                proxy.on('proxyRes', (upstream) => {
                  if (
                    (upstream.statusCode ?? 0) >= 300 &&
                    (upstream.statusCode ?? 0) < 400 &&
                    upstream.headers.location
                  ) {
                    // 防止浏览器自动跟随重定向，特别是 307/308 可携带原密码请求体。
                    upstream.statusCode = 502
                    upstream.statusMessage = 'Blocked upstream redirect'
                    delete upstream.headers.location
                  }
                })
              }
            }
          }
        : undefined
    },
    // 项目使用的vite插件。 单独提取到build/vite/plugin中管理
    plugins: [
      {
        name: 'admin-public-env',
        enforce: 'pre',
        configResolved(config) {
          for (const key of ignored) delete config.env[key]
          if (hosted) {
            config.env.VITE_BASE_URL = env.VITE_BASE_URL
          }
        }
      },
      ...createVitePlugins(isBuild, env)
    ],
    css: {
      lightningcss: {
        // Preserve legacy star-hack declarations by stripping invalid syntax during minification.
        errorRecovery: true
      },
      preprocessorOptions: {
        scss: {
          additionalData: (source: string, filename: string) => {
            const normalizedFilename = normalizePath(filename)
            // Windows 下更容易触发重复注入：定义或显式转导变量的文件，不能再次注入同一个
            // `@use ... as *`，否则 Sass 会报 duplicate global variables。
            if (
              normalizedFilename.endsWith('/src/styles/variables.scss') ||
              normalizedFilename.endsWith('/src/styles/global.module.scss')
            ) {
              return source
            }
            return `@use "${getRelativeScssUsePath(filename, variablesScssPath)}" as *;\n${source}`
          },
          api: 'modern-compiler'
        }
      }
    },
    // 使用 Vite 默认的 resolve.extensions；样式文件导入需带扩展名
    resolve: {
      alias: [
        {
          find: /@\//,
          replacement: `${pathResolve('src')}/`
        }
      ]
    },
    build: {
      chunkSizeWarningLimit: 2000,
      minify: 'oxc',
      outDir: env.VITE_OUT_DIR || 'dist',
      reportCompressedSize: false,
      // 开启时生成独立的 .map 文件
      sourcemap: env.VITE_SOURCEMAP === 'true',
      // CSS 分包开关：未配置时保持现有按 chunk 拆分 CSS，仅 VITE_USE_CSS_SPLIT=false 时合并为单个 CSS 文件
      cssCodeSplit: env.VITE_USE_CSS_SPLIT !== 'false',
      ...(cssTarget.length ? { cssTarget } : {}),
      // Vite 8 中 rollupOptions 是 rolldownOptions 的弃用别名
      rolldownOptions: {
        output: {
          minify: {
            compress: {
              dropDebugger: env.VITE_DROP_DEBUGGER === 'true',
              dropConsole: env.VITE_DROP_CONSOLE === 'true'
            }
          },
          codeSplitting: {
            // 目标：ECharts、表单渲染/设计器等重库随使用它们的页面加载，避免阻塞不使用它们的页面；
            // vendor-initial 只减少入口已静态依赖的第三方包的请求碎片，并不是把异步重库合进入口
            groups: [
              // ECharts 及其渲染引擎 zrender 各自独立成 chunk。priority 高于 vendor-initial，避免被其兜底规则吞掉；
              // includeDependenciesRecursively 只对这两组关闭，防止 echarts 组把依赖 zrender 一并收入，vendor-initial 仍保持默认行为
              {
                name: 'zrender',
                test: /node_modules[\\/]zrender[\\/]/,
                priority: 10,
                includeDependenciesRecursively: false
              },
              {
                name: 'echarts',
                test: /node_modules[\\/]echarts[\\/]/,
                priority: 10,
                includeDependenciesRecursively: false
              },
              { name: 'vendor-initial', test: /node_modules[\\/]/, tags: ['$initial'] } // 仅合并入口静态依赖链上的第三方模块，避免 Element Plus 等被拆成大量小文件；路由异步依赖不受影响
            ]
          }
        }
      }
    },
    optimizeDeps: { include, exclude }
  }
}
