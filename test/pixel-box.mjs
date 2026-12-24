// Splits the drawings among the processor's cores: painting them one by one took ten minutes.
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';

export async function measureFighters(jobs) {
    const count = Math.max(1, Math.min(jobs.length, availableParallelism()));
    const shares = Array.from({length:count}, (_, w) => jobs.filter((_job, i) => i % count === w));
    const parts = await Promise.all(shares.map(share => new Promise((done, fail) => {
        const worker = new Worker(new URL('./pixel-box-worker.mjs', import.meta.url), {workerData:share});
        worker.once('message', done); worker.once('error', fail);
    })));
    return parts.flat();
}
