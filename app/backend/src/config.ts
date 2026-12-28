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

export type LoginConfig =
  | { mode: 'cognito'; userPoolId: string; clientId: string; domain: string }
  | { mode: 'demo' };

// How do customers log in?
//   Cognito values are set -> real login (AWS, Phase 12)
//   DEMO_LOGIN=true        -> a pretend login without passwords, only for your laptop
//   nothing                -> no login, so nobody can order (AWS, before Phase 12)
export function loginConfig(env: NodeJS.ProcessEnv = process.env): LoginConfig | null {
  const values = [env.COGNITO_USER_POOL_ID, env.COGNITO_CLIENT_ID, env.COGNITO_DOMAIN];
  const [userPoolId, clientId, domain] = values;
  if (userPoolId && clientId && domain) return { mode: 'cognito', userPoolId, clientId, domain };
  if (values.some(Boolean)) throw new Error('Set all three COGNITO_ variables, or none');

  if (env.DEMO_LOGIN !== 'true') return null;
  // Kubernetes sets this variable in every pod. Without this check, one wrong setting on AWS
  // would let anybody in.
  if (env.KUBERNETES_SERVICE_HOST) throw new Error('DEMO_LOGIN is not allowed on Kubernetes');
  return { mode: 'demo' };
}

export const port = Number(process.env.PORT ?? 3000);
