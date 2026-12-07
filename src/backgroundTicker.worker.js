// A worker can wake the simulation while requestAnimationFrame is suspended.
// Elapsed time is measured by the main thread, so delayed ticks lose no progress.
let timer;
self.onmessage = ({ data }) => {
    clearInterval(timer);
    timer = setInterval(() => self.postMessage('tick'), data.interval);
};
