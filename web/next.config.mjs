/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.mycart.pk' },
      { protocol: 'https', hostname: 'www.mycart.pk' },
      { protocol: 'https', hostname: 'media.naheed.pk' },
      { protocol: 'https', hostname: 'www.naheed.pk' },
      { protocol: 'https', hostname: '**' }
    ],
  },
};

export default nextConfig;
