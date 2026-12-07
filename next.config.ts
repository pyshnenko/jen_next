import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    if (process.env.NODE_ENV !== 'development') return [];

    const api = process.env.LOCAL_API_URL || 'http://127.0.0.1:4001';
    return [
      { source: '/upload', destination: `${api}/upload` },
      { source: '/project/:path*', destination: `${api}/project/:path*` },
    ];
  },
  // Добавляем конфигурацию Webpack для Sequelize и драйверов, чтобы не бандлить их в серверный билд
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push({
        'pg-hstore': 'pg-hstore',
        'sqlite3': 'sqlite3',
        'tedious': 'tedious',
        'pg': 'pg',
        'mysql2': 'mysql2',
        'mariadb': 'mariadb'
      });
    }
    return config;
  },
};

export default nextConfig;
