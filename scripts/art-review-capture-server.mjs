// Local development-only receiver for the review page's own PNG exports.
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
const directory = new URL('../artwork/core-dice/reviews/', import.meta.url);
await mkdir(directory, { recursive: true });
const allowed = new Set(['battlefield', 'bottom-bar', 'gallery']);
createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (origin !== 'http://localhost:8080' && origin !== 'http://127.0.0.1:8080') {
        response.writeHead(403).end(); return;
    }
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (request.method === 'OPTIONS') { response.writeHead(204).end(); return; }
    const name = request.url.slice(1);
    if (request.method !== 'POST' || !allowed.has(name)) { response.writeHead(404).end(); return; }
    try {
        const chunks = []; let size = 0;
        for await (const chunk of request) {
            size += chunk.length;
            if (size > 16 * 1024 * 1024) throw new Error('PNG too large');
            chunks.push(chunk);
        }
        const png = Buffer.concat(chunks);
        if (png.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') throw new Error('Expected PNG');
        await writeFile(new URL(`v7-${name}.png`, directory), png);
        console.log(`Saved ${name}: ${png.length} bytes`);
        response.writeHead(200).end('Saved');
    } catch(error) { console.error(error.message); response.writeHead(400).end(); }
}).listen(8127, '127.0.0.1', () => console.log('Review PNG receiver: 127.0.0.1:8127'));
