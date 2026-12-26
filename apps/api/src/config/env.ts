import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const ROOT_ENV = fileURLToPath(new URL('../../../../.env', import.meta.url));

const schema = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    PAYMENT_PROVIDER: z.enum(['mock', 'stripe']).default('mock'),
    STRIPE_SECRET_KEY: z.string().default(''),
    API_PORT: z.coerce.number().int().positive().default(4000),
    WEB_ORIGIN: z.string().default('http://localhost:3000'),
    READER_URL: z.url().default('http://127.0.0.1:8000'),
  })
  .superRefine((env, context) => {
    // This tool only reads, but a live key in a local file is still a risk nobody needs.
    if (env.PAYMENT_PROVIDER === 'stripe' && !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY)) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_SECRET_KEY'],
        message: 'must be a Stripe test key that starts with sk_test_ or rk_test_',
      });
    }
  });

export type Env = z.infer<typeof schema>;
export const ENV = Symbol('ENV');

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Check your .env file:\n${problems.join('\n')}`);
}

export function loadEnv(): Env {
  // Real environment variables win over the file, which is what hosting services expect.
  if (existsSync(ROOT_ENV)) process.loadEnvFile(ROOT_ENV);
  return readEnv();
}
