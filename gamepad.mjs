// Keep full travel and a smooth response just outside the dead zone.
function deadzone(value, threshold) {
    if (Math.abs(value) <= threshold) return 0;
    return Math.sign(value) * (Math.abs(value) - threshold) / (1 - threshold);
}

export function readGamepad({ navigator, document }) {
    if (!navigator.getGamepads || document.hidden || !document.hasFocus()) return null;

    let pads;
    try {
        pads = navigator.getGamepads();
    } catch {
        // An embedding page can block the Gamepad API via Permissions Policy.
        return null;
    }

    for (const pad of pads) {
        if (!pad?.connected || pad.mapping !== 'standard') continue;

        // Standard layout. The game's positive steering direction is left.
        const { axes, buttons } = pad;
        if (!axes.length || buttons.length < 8) continue;

        const steering = deadzone(-axes[0], 0.15);
        const forward = buttons[0].pressed ? 1 : deadzone(buttons[7].value, 0.05);
        const reverse = buttons[2].pressed ? 1 : deadzone(buttons[6].value, 0.05);
        const throttle = forward - reverse;
        const brake = buttons[5].pressed || buttons[1].pressed;
        if (steering || throttle || brake) return { steering, throttle, brake };
    }
    return null;
}
