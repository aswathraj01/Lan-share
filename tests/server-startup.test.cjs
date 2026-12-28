const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');

test('initializes the server using the installed get-port ESM default', async (t) => {
  // Simulated port availability; never bind sockets in the test.
  t.mock.method(os, 'networkInterfaces', () => ({}));
  t.mock.method(net, 'createServer', () => {
    let port;
    return { unref() {}, on() {}, listen(options, cb) { port = options.port; cb(); }, address() { return { port }; }, close(cb) { cb(); } };
  });
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lanshare-test-'));
  const originalLoad = Module._load;
  let listener;
  let ipc;
  // Stub the desktop host and network listeners so no real file transfer or
  // discovery is started. The installed get-port module remains real.
  Module._load = function (name, ...args) {
    if (name === 'electron') return { app: { getPath: () => temp }, ipcMain: { handle: (...a) => { ipc = a; } } };
    if (name === 'multicast-dns') return () => ({});
    if (name === 'express') return () => ({ use() {}, post() {}, listen: (...a) => { listener = a; } });
    return originalLoad.call(this, name, ...args);
  };
  try {
    const { initServer } = require('../electron/server.cjs');
    await initServer({ webContents: { send() {} } });
    assert.equal(typeof listener[0], 'number');
    assert.equal(listener[1], '0.0.0.0');
    assert.equal(ipc[0], 'send-file');
    assert.ok(fs.existsSync(path.join(temp, 'LanShare')));
  } finally {
    Module._load = originalLoad;
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
