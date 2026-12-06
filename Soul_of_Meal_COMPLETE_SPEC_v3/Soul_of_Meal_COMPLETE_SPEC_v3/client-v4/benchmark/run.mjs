import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const output = resolve(process.env.SOM_BENCH_OUTPUT ?? 'test-results/benchmark');
const warmup = Number(process.env.SOM_BENCH_WARMUP_MS ?? 30_000);
const sample = Number(process.env.SOM_BENCH_SAMPLE_MS ?? 60_000);
const repeats = Number(process.env.SOM_BENCH_REPEATS ?? 3);
if (![warmup, sample, repeats].every(Number.isSafeInteger) || warmup < 0 || sample < 500 || repeats < 1) {
  throw new Error('Invalid benchmark timing');
}
const stress = process.env.SOM_BENCH_STRESS === '1';
const server = await createServer({ logLevel: 'warn', server: { host: '127.0.0.1', port: 4175, strictPort: true } });
await server.listen();
let browser;

function percentile(values, percent) {
  const sorted = [...values].sort((a, b) => a - b);
  const value = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * percent) - 1)];
  return value === undefined ? null : Number(value.toFixed(2));
}

try {
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  await mkdir(output, { recursive: true });
  const results = [];
  for (const engine of ['canvas', 'phaser', 'pixi']) {
    for (let run = 1; run <= repeats; run++) {
      const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
      try {
        await page.goto(`http://127.0.0.1:4175/benchmark/?engine=${engine}&stress=${Number(stress)}`);
        await page.waitForFunction(() => window.runBenchmark || window.benchmarkError, undefined, { timeout: 15_000 });
        const blocked = await page.evaluate(() => window.benchmarkError);
        if (blocked) throw new Error(blocked);
        const resultPromise = page.evaluate(([warmupMs, sampleMs]) => window.runBenchmark(warmupMs, sampleMs), [warmup, sample]);
        const pointer = page.locator('#stage canvas').click({ position: { x: 260, y: 180 } });
        const [raw] = await Promise.all([resultPromise, pointer]);
        const { frameMs, submitMs, ...metadata } = raw;
        const result = {
          engine, run, ...metadata, frames: frameMs.length,
          medianFps: Number((1000 / percentile(frameMs, .5)).toFixed(2)),
          p50FrameMs: percentile(frameMs, .5), p95FrameMs: percentile(frameMs, .95),
          p50SubmitMs: percentile(submitMs, .5), p95SubmitMs: percentile(submitMs, .95),
        };
        if (run === 1) await page.screenshot({ path: resolve(output, `${engine}.png`) });
        results.push(result);
        console.log(JSON.stringify(result));
      } catch (error) {
        const reason = String(error);
        results.push({ engine, run, blocked: reason });
        console.error(engine, reason);
      } finally {
        await page.close();
      }
    }
  }
  const report = { browser: browser.version(), environment: 'headless Chromium / software WebGL (SwiftShader)',
    logicalResolution: [480, 270], stress, warmup, sample, repeats, results };
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  if (results.some(result => result.blocked)) process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
