'use strict';

async function prepareOffline() {
    const indicator = document.getElementById('offline');
    indicator.textContent = 'Preparing offline…';
    try {
        const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
        const worker = registration.installing || registration.waiting || registration.active;
        function update() {
            if (registration.active?.state === 'activated') {
                indicator.textContent = 'Ready offline';
            } else if (worker.state === 'redundant') {
                indicator.textContent = 'Offline setup failed · reload online';
            }
        }
        worker.addEventListener('statechange', update);
        update();
    } catch {
        indicator.textContent = 'Offline launch unavailable';
    }
}
prepareOffline();
