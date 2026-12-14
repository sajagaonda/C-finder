module.exports = {
  reactStrictMode: true,
  output: 'export',
  basePath: process.env.NODE_ENV === 'production'
    ? '/C-finder'
    : '',
  trailingSlash: true,
  images: {
    unoptimized: true
  }
}