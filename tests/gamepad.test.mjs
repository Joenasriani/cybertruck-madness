import assert from 'node:assert/strict';
import test from 'node:test';
import { readGamepad } from '../gamepad.mjs';

function standardPad() {
    return {
        connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false }))
    };
}

function browser(...pads) {
    return {
        navigator: { getGamepads: () => pads },
        document: { hidden: false, hasFocus: () => true }
    };
}

test('stick and trigger noise is neutral, and travel scales up to full lock', () => {
    const pad = standardPad();
    const page = browser(pad);
    pad.axes[0] = -0.15;
    pad.buttons[7].value = 0.05;
    assert.equal(readGamepad(page), null);

    pad.axes[0] = 0.575;
    pad.buttons[7].value = 0.525;
    const input = readGamepad(page);
    assert.ok(Math.abs(input.steering + 0.5) < 1e-6);
    assert.ok(Math.abs(input.throttle - 0.5) < 1e-6);

    pad.axes[0] = -1;
    pad.buttons[7].value = 0;
    pad.buttons[6].value = 1;
    assert.deepEqual(readGamepad(page), { steering: 1, throttle: -1, brake: false });
});

test('face buttons mirror triggers and brake independently of throttle', () => {
    const pad = standardPad();
    const page = browser(pad);
    pad.buttons[0].pressed = true;
    pad.buttons[7].value = 1;
    pad.buttons[1].pressed = true;
    assert.deepEqual(readGamepad(page), { steering: 0, throttle: 1, brake: true });
    pad.buttons[0].pressed = pad.buttons[1].pressed = false;
    pad.buttons[2].pressed = true;
    assert.equal(readGamepad(page), null);
    pad.buttons[7].value = 0;
    assert.equal(readGamepad(page).throttle, -1);
});

test('poll fresh slots on hotplug and release brake on disconnect', () => {
    const pad = standardPad();
    pad.buttons[5].pressed = true;
    const other = { ...pad, mapping: '' };
    const slots = [other, null, { ...pad, buttons: [] }, standardPad()];
    const page = browser(...slots);
    assert.equal(readGamepad(page), null);
    page.navigator.getGamepads = () => [null, pad];
    assert.deepEqual(readGamepad(page), { steering: 0, throttle: 0, brake: true });
    pad.connected = false;
    assert.equal(readGamepad(page), null);
    page.navigator.getGamepads = () => [null, null];
    assert.equal(readGamepad(page), null);
});

test('ignore background input and tolerate unavailable or blocked access', () => {
    const pad = standardPad();
    pad.buttons[7].value = 1;
    const page = browser(pad);
    page.document.hasFocus = () => false;
    assert.equal(readGamepad(page), null);
    page.document.hasFocus = () => true;
    page.document.hidden = true;
    assert.equal(readGamepad(page), null);
    page.document.hidden = false;
    assert.equal(readGamepad(page).throttle, 1);
    page.navigator.getGamepads = () => { throw new DOMException('Blocked', 'SecurityError'); };
    assert.equal(readGamepad(page), null);
    delete page.navigator.getGamepads;
    assert.equal(readGamepad(page), null);
});
