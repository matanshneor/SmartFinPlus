import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createOpenReporter, OPEN_QUIET_MS } from './opens.ts';

function setup() {
  let clock = 1_000_000;
  const sent: number[] = [];
  const logged: string[] = [];
  let fail: Error | null = null;
  const reporter = createOpenReporter(
    () => {
      sent.push(clock);
      return fail ? Promise.reject(fail) : Promise.resolve(null);
    },
    () => clock,
    (message) => logged.push(message),
  );
  return {
    reporter,
    sent,
    logged,
    advance(ms: number) {
      clock += ms;
    },
    failWith(e: Error | null) {
      fail = e;
    },
  };
}

test('the first open is reported', () => {
  const s = setup();
  s.reporter.report();
  assert.equal(s.sent.length, 1);
});

test('a second open within 5 minutes is not sent again', () => {
  const s = setup();
  s.reporter.report();
  s.advance(60_000);
  s.reporter.report();
  s.advance(OPEN_QUIET_MS - 60_001);
  s.reporter.report();
  assert.equal(s.sent.length, 1);
});

test('after 5 minutes the next open is sent', () => {
  const s = setup();
  s.reporter.report();
  s.advance(OPEN_QUIET_MS);
  s.reporter.report();
  assert.equal(s.sent.length, 2);
});

test('a clock that went back does not block reporting', () => {
  const s = setup();
  s.reporter.report();
  s.advance(-10_000);
  s.reporter.report();
  assert.equal(s.sent.length, 2);
});

test('reset lets the next open go out at once', () => {
  const s = setup();
  s.reporter.report();
  s.reporter.reset();
  s.reporter.report();
  assert.equal(s.sent.length, 2);
});

test('a failed request is only logged, never thrown', async () => {
  const s = setup();
  s.failWith(new Error('network'));
  assert.doesNotThrow(() => s.reporter.report());
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(s.logged, ['app-open: network']);
});

test('a sender that throws at once is caught too', () => {
  const logged: string[] = [];
  const reporter = createOpenReporter(
    () => {
      throw new Error('boom');
    },
    () => 0,
    (message) => logged.push(message),
  );
  assert.doesNotThrow(() => reporter.report());
  assert.deepEqual(logged, ['app-open: boom']);
});
