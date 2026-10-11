const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');

function setup() {
  let page;
  const requests = [], storage = new Map();
  const wx = {
    getSystemInfoSync: () => ({ windowWidth: 390 }),
    request: options => requests.push(options),
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
  };
  const source = fs.readFileSync('miniprogram/pages/sign/sign.ts', 'utf8');
  const code = stripTypeScriptTypes(source.slice(source.indexOf('const width')));
  vm.runInNewContext(code, {
    wx, console, dayjs: require('dayjs'), endpoint: (_, path) => path,
    Toast: () => {}, hideToast: () => {}, Page: options => { page = options; },
  });
  page.setData = values => Object.assign(page.data, values);
  page.handleToast = () => {};
  page.toast = () => {};
  return { page, requests, storage };
}
function query(page, requests, jfh = 'A') {
  page.setInputData({ target: { dataset: { inputfield: 'jfh' } }, detail: { value: jfh } });
  page.searchInfo();
  requests.at(-1).success({ statusCode: 200, data: { infoId: jfh + '-id', jfh, mc: '测试用户', cbh: jfh, status: 0 } });
}
test('changing account invalidates identity and signature', () => {
  const { page, requests } = setup(); query(page, requests);
  page.setData({ ysrBase64: 'signature' });
  page.setInputData({ target: { dataset: { inputfield: 'jfh' } }, detail: { value: 'B' } });
  page.submitJob();
  assert.equal(page.data.infoId, ''); assert.equal(page.data.ysrBase64, null);
  assert.equal(requests.length, 1);
});
test('late query cannot restore another customer', () => {
  const { page, requests } = setup();
  page.data.jfh = 'A'; page.searchInfo(); const old = requests[0];
  query(page, requests, 'B');
  old.success({ statusCode: 200, data: { infoId: 'A-id', jfh: 'A' } });
  assert.equal(page.data.infoId, 'B-id');
});
test('empty result clears earlier identity', () => {
  const { page, requests } = setup(); query(page, requests);
  page.searchInfo(); requests.at(-1).success({ statusCode: 200, data: '' });
  assert.equal(page.data.searchOk, false); assert.equal(page.data.infoId, '');
});
test('failed update retains draft and blocks double submission', () => {
  const { page, requests, storage } = setup(); query(page, requests);
  page.setData({ lxdh: '13800000000', ysrBase64: 'signature' });
  page.submitJob(); page.submitJob();
  assert.equal(requests.length, 2);
  const request = requests.at(-1);
  assert.equal(request.data.sfzh, undefined);
  request.success({ statusCode: 500, data: 1 });
  assert.equal(page.data.ysrBase64, 'signature');
  assert.equal(page.data.submitting, false); assert.equal(storage.size, 1);
});
test('log retry uses frozen customer without updating customer again', () => {
  const { page, requests } = setup(); query(page, requests);
  page.setData({ lxdh: '13800000000', ysrBase64: 'signature' });
  page.submitJob(); requests.at(-1).success({ statusCode: 200, data: 1 });
  const log = requests.at(-1);
  log.fail(); log.complete(); page.retryLog();
  assert.equal(requests.at(-1).data.logJfh, 'A');
  assert.equal(requests.filter(r => r.url.endsWith('/updateInfo')).length, 1);
  assert.equal(page.data.ysrBase64, 'signature');
});
