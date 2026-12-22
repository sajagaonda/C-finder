const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH
const isCloudflareBuild = process.env.CFINDER_CLOUDFLARE_BUILD === 'true'

const basePath = isCloudflareBuild
  ? ''
  : configuredBasePath !== undefined
    ? configuredBasePath
    : (process.env.NODE_ENV === 'production' ? '/C-finder' : '')

module.exports = {
  reactStrictMode: true,
  output: 'export',

  // Next.js 페이지 경로와 PDF 폰트 URL이 동일한 배포 경로를 사용하도록
  // basePath 값을 클라이언트 번들에도 명시적으로 전달합니다.
  // Cloudflare Workers: ''
  // GitHub Pages: '/C-finder'
  basePath,
  env: {
    CFINDER_PUBLIC_BASE_PATH: basePath,
  },

  trailingSlash: true,
  images: {
    unoptimized: true
  }
}
