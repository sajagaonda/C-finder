const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH
const isCloudflareBuild = process.env.CFINDER_CLOUDFLARE_BUILD === 'true'

module.exports = {
  reactStrictMode: true,
  output: 'export',

  // Cloudflare Workers는 도메인 루트에서 서비스하므로 basePath를 사용하지 않습니다.
  // GitHub Pages 배포 설정은 기존 동작(/C-finder)을 유지합니다.
  basePath: isCloudflareBuild
    ? ''
    : configuredBasePath !== undefined
      ? configuredBasePath
      : (process.env.NODE_ENV === 'production' ? '/C-finder' : ''),

  trailingSlash: true,
  images: {
    unoptimized: true
  }
}
