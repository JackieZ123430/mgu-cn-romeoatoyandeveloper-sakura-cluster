'use strict';
/**
 * Drive Mode: the instrument cluster shows the drive mode picked with the car's buttons, big and in its colour
 * (SPORT red, ECO PRO green, COMFORT blue; ADAPTIVE, SPORT INDIVIDUAL by the car's own name), the speed and gear
 * under it. One layout, hud/layouts/drivemode.json, drawn by the engine Cluster Themes uses (shared/hud.js) on the
 * 1920x720 "panel" target through cluster-render.
 *
 * The center screen is a small page: the mode now, whether it shows on the cluster (setting "hudLayout": the
 * layout or "off"), and a note while Cluster Themes draws on the cluster too (its screen file, shared/screen.js).
 * Plain Node 8 (the car's 8.16.2).
 */
const fs = require('fs');
const mgu = require('./kit/mgu');
const G = require('./kit/gauges');
const HudApp = require('./hud');

const W = 1600, H = 520, X0 = 40;
const C = { bg: '#05070a', text: '#f2f4f8', dim: '#8d97a8', border: '#ffffff40', ink: '#05070a', amber: '#f2b33d' };
const MODE_COLOR = { sport: '#ff3a2c', eco: '#46de8c', comfort: '#60a8ff' };
const B = { font: 'bold', literal: true };
const L = { font: 'label', literal: true };
// Cluster Themes says here whether it draws a theme now (shared/screen.js)
const CLUSTER_THEMES = '/dev/shm/bimmer-lab/cluster.json';

class Page {
    constructor(ctx, hud) { this.ctx = ctx; this.hud = hud; this.status = ''; }

    start() {
        this.loop = this.ctx.loop('MAIN', 4, () => this.render());
        this.hud.onStatus((s) => { this.status = s; this.kick(); });
        this.ctx.onTap(() => this.kick());
    }
    kick() { if (this.loop && this.loop.kick) this.loop.kick(); }
    on() { return this.ctx.settings.get('hudLayout') !== 'off'; }

    /** Cluster Themes is drawing on the cluster now (its file fresh and "on") */
    otherOn() {
        try {
            const f = JSON.parse(fs.readFileSync(CLUSTER_THEMES, 'utf8'));
            return f.on === true && Date.now() - f.at < 7000;
        } catch (e) { return false; }
    }

    render() {
        const cv = this.ctx.canvas(W, H);
        cv.clear(C.bg);
        G.frame(cv, this.ctx.theme(), [], -1, []);
        const mode = this.hud.driveMode ? this.hud._token('modeName') : '';
        cv.text('Drive mode now', X0, 110, 18, C.dim, B);
        cv.text(mode || 'Not seen yet: press a drive mode button', X0, 190, mode ? 64 : 26, mode ? MODE_COLOR[this.hud.driveMode] || C.text : C.dim, B);
        const on = this.on();
        cv.text(on ? 'On the cluster: the drive mode, with your speed and gear under it.' : 'Off: BMW\'s own cluster shows.', X0, 260, 18, C.text, L);
        pill(cv, X0, 290, 300, 52, on ? 'Turn off' : 'Show on the cluster', on ? 'outline' : 'primary',
            () => { this.ctx.settings.set('hudLayout', on ? 'off' : 'drivemode'); this.kick(); }, 'onoff');
        if (on && this.otherOn()) {
            cv.text('Cluster Themes is drawing on the cluster too. In Cluster Themes, pick Off (BMW\'s own cluster)', X0, 390, 17, C.amber, L);
            cv.text('for its theme and for each drive mode, so only this one shows.', X0, 414, 17, C.amber, L);
        }
        if (this.status) cv.text(this.status.slice(0, 150), X0, H - 24, 14, C.dim, L);
        return this.ctx.ui.image('MAIN_GFX', cv);
    }
}

function pill(cv, x, y, w, h, text, kind, run, key) {
    let fg = C.text;
    if (kind === 'primary') { cv.roundRect(x, y, w, h, h / 2, C.text); fg = C.ink; }
    else cv.strokeRoundRect(x, y, w, h, h / 2, 1, C.border);
    cv.text(text, x + w / 2, y + h / 2 + 6, 17, fg, { font: 'bold', literal: true, align: 'center' });
    cv.target(x, y, w, h, run, key, h / 2);
}

mgu.run({
    start(ctx) {
        let hud;
        try {
            hud = new HudApp(ctx);
        } catch (e) {
            // nothing drawn, but stay up: an exit here would count as a crash on the car
            ctx.log.error('Drive Mode failed to start: ' + (e && e.stack || e));
            return;
        }
        hud.start();
        new Page(ctx, hud).start();
        process.on('exit', () => { try { hud.stop(); } catch (e) { /* exiting anyway */ } });
    },
});
