const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH

module.exports = {
  reactStrictMode: true,
  output: 'export',
  // Keep the existing GitHub Pages path by default. Cloudflare DEV builds
  // set NEXT_PUBLIC_BASE_PATH="" so the app is hosted at the domain root.
  basePath: configuredBasePath !== undefined
    ? configuredBasePath
    : (process.env.NODE_ENV === 'production' ? '/C-finder' : ''),
  trailingSlash: true,
  images: {
    unoptimized: true
  }
}
