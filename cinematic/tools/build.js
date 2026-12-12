import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';

const { outputFiles } = await build({
  entryPoints: ['main.js'],
  outfile: 'cinematic.bundle.js',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'linked',
  write: false
});
for (const file of outputFiles) {
  // Three.js embeds GLSL templates with trailing whitespace.
  await writeFile(file.path, file.text.replace(/[ \t]+$/gm, ''));
}
