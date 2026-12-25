// All settings come from environment variables:
//   on your laptop -> docker-compose.yml (or .env)
//   on EKS         -> ConfigMap "eshop-config" + Secret "eshop-db"
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export function databaseConfig() {
  return {
    host: required('DB_HOST'),
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? 'eshop',
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    // Path to the Amazon RDS certificates. Set on AWS: the connection is then encrypted
    // and the server's identity is checked. Not set on your laptop.
    caPath: process.env.DB_CA_PATH,
  };
}

export const port = Number(process.env.PORT ?? 3000);
