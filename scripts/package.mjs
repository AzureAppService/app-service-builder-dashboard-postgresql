import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

await cp('.next/static', '.next/standalone/.next/static', { recursive: true });

if (process.env.DESTINATION_DIR) {
  const destination = resolve(process.env.DESTINATION_DIR);
  await mkdir(destination, { recursive: true });
  await cp('.next/standalone', destination, { recursive: true, verbatimSymlinks: true });
}
