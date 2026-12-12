// The playground page runs content.js directly, so it can call chaos without messaging.
document.getElementById('chaos').addEventListener('click', () => globalThis.__oopsyChaos?.());
document.getElementById('toss').addEventListener('click', () => globalThis.__oopsyToss?.());
