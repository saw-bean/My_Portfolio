/*
  ==============================================================
  YOUR APPS
  To add a new app, copy the Camera Finder entry below, change
  the fields, and save. It gets the next port on the panel.

  status:  'released'  green light
           'beta'      amber light
           'planned'   no light, shows "coming soon"
  section: id of a section on this page with more about the app
           (leave '' if it only has external links)
  ==============================================================
*/
const APPS = [
    {
        name: 'Camera Finder',
        summary: 'Asset discovery for Windows. Finds every IP device on the cable, any brand, any subnet.',
        platform: 'Windows 10/11',
        version: '0.6.1',
        status: 'released',
        download: 'https://github.com/saw-bean/camera-finder/releases/latest/download/CameraFinder-Setup.exe',
        source: 'https://github.com/saw-bean/camera-finder',
        section: 'camera-finder'
    }
    // , { name: 'Next app', summary: '...', platform: '...', version: '', status: 'planned', download: '', source: '', section: '' }
];

const PANEL_PORTS = 12;

(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    };

    /* ---------- Patch panel ---------- */
    const panel = document.getElementById('app-panel');
    if (panel) {
        const face = el('div', 'panel-face');
        const labels = el('div', 'panel-labels');
        for (let i = 0; i < PANEL_PORTS; i += 1) {
            const app = APPS[i];
            const port = el(app ? 'a' : 'div', `port ${app ? `port-${app.status}` : 'port-spare'}`);
            port.appendChild(el('span', 'port-no', String(i + 1).padStart(2, '0')));
            port.appendChild(el('span', 'jack'));
            port.appendChild(el('span', 'led'));
            if (app) {
                port.href = app.section ? `#${app.section}` : (app.download || app.source || '#');
                port.setAttribute('aria-label', `${app.name}, ${app.status}`);
                const tag = el('span', 'port-cable');
                port.appendChild(tag);
            } else {
                port.setAttribute('aria-hidden', 'true');
            }
            face.appendChild(port);
        }
        panel.appendChild(face);

        APPS.forEach((app, i) => {
            const card = el('div', `panel-card status-${app.status}`);
            const head = el('div', 'pc-head');
            head.appendChild(el('span', 'pc-port', `Port ${String(i + 1).padStart(2, '0')}`));
            head.appendChild(el('span', 'pc-status', app.status === 'released' ? 'Released' : app.status === 'beta' ? 'Beta' : 'Coming soon'));
            card.appendChild(head);
            card.appendChild(el('h3', '', app.name));
            card.appendChild(el('p', '', app.summary));
            card.appendChild(el('p', 'pc-meta', [app.platform, app.version && `v${app.version}`].filter(Boolean).join(', ')));
            const links = el('div', 'pc-links');
            if (app.download) { const a = el('a', 'btn btn-ink btn-sm', 'Download'); a.href = app.download; links.appendChild(a); }
            if (app.section) { const a = el('a', 'btn btn-line btn-sm', 'Try the demo'); a.href = `#${app.section}`; links.appendChild(a); }
            if (app.source) { const a = el('a', 'btn btn-quiet btn-sm', 'Source'); a.href = app.source; a.target = '_blank'; a.rel = 'noopener'; links.appendChild(a); }
            card.appendChild(links);
            labels.appendChild(card);
        });
        const spare = el('div', 'panel-card panel-spare');
        spare.appendChild(el('span', 'hand', `${PANEL_PORTS - APPS.length} spare ports, more apps on the way`));
        labels.appendChild(spare);
        panel.appendChild(labels);

        const cf = APPS.find((a) => a.section === 'camera-finder');
        const sub = document.getElementById('cf-sub');
        if (cf && sub && cf.version) sub.textContent = `Network asset discovery for Windows. Version ${cf.version}.`;
    }

    /* ---------- Camera Finder simulator ---------- */
    const sim = document.getElementById('sim');
    if (!sim) return;

    const $ = (id) => document.getElementById(id);
    const DEVICES = [
        { ip: '192.168.1.64', type: 'Camera', maker: 'Avigilon', state: 'ok',
          say: 'Online. Confirmed: it answers as a camera over ONVIF.', todo: 'Nothing to do. Open its page to set it up.', ms: 1 },
        { ip: '192.168.1.65', type: 'Camera', maker: 'Panasonic', state: 'warn',
          say: "Online, but its clock is 6 minutes off.", todo: 'Set the clock, or recordings will have the wrong time.', ms: 2 },
        { ip: '192.168.1.10', type: 'Recorder (NVR)', maker: 'Avigilon', state: 'ok',
          say: 'Online. Recording server ports are open.', todo: 'Nothing to do.', ms: 1 },
        { ip: '10.0.0.20', type: 'Door controller', maker: 'Kantech', state: 'ok',
          say: 'Online. It is on 10.0.0.x, so isolated mode added an address there.', todo: 'Open its page to check the door settings.', ms: 3 },
        { ip: '192.168.0.2', type: 'Possibly a switch', maker: 'Unknown', state: 'unknown',
          say: 'Still finding out what this is. Only a few clues so far.', todo: 'Right-click, View details, to see the evidence.', ms: 1 }
    ];
    const RANGES = ['192.168.1.x', '10.0.0.x', '192.168.0.x'];
    const PHASES = [
        [12, 'Reading the laptop’s ARP cache'],
        [30, 'Listening on the cable. Heard 3 ranges.'],
        [45, 'Isolated mode: adding temporary addresses to Ethernet only'],
        [65, 'Asking ONVIF, UPnP, mDNS and makers’ finder tools'],
        [85, 'Sweeping each range with ARP'],
        [100, 'Done']
    ];
    const sleep = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));

    let scanning = false;
    let isolated = false;
    let selected = null;
    const openTabs = [];

    const setView = (name) => {
        sim.querySelectorAll('.sim-nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
        sim.querySelectorAll('.sim-view').forEach((v) => v.classList.toggle('on', v.dataset.view === name));
    };
    sim.querySelectorAll('.sim-nav button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

    const setIsolated = (on) => {
        isolated = on;
        $('net-iso').textContent = on ? 'On. Ethernet has temporary addresses.' : 'Off';
        const list = $('net-addrs');
        list.innerHTML = '';
        if (on) {
            RANGES.forEach((r) => list.appendChild(el('li', '', `${r.replace('x', '250')} on Ethernet (temporary)`)));
        } else {
            list.appendChild(el('li', 'muted', 'None. Scan adds them when it hears other ranges.'));
        }
        $('sim-restore').disabled = !on;
    };

    const select = (d, row) => {
        selected = d;
        $('sim-list').querySelectorAll('.sim-row').forEach((r) => r.classList.toggle('sel', r === row));
        $('sim-panel').hidden = false;
        $('sp-dot').className = `sim-dot ${d.state}`;
        $('sp-name').textContent = `${d.type}, ${d.ip}`;
        $('sp-say').textContent = d.say;
        $('sp-todo').textContent = d.todo;
        $('sp-ping-out').textContent = '';
    };

    const openPage = (d) => {
        if (!openTabs.includes(d.ip)) openTabs.push(d.ip);
        const tabs = $('sim-tabs');
        tabs.innerHTML = '';
        openTabs.forEach((ip) => {
            const t = el('button', `sim-tab${ip === d.ip ? ' on' : ''}`, ip);
            t.type = 'button';
            t.addEventListener('click', () => openPage(DEVICES.find((x) => x.ip === ip)));
            tabs.appendChild(t);
        });
        $('sim-url').textContent = `http://${d.ip}/`;
        $('fake-title').textContent = `${d.type} web interface`;
        $('fake-note').textContent = '';
        setView('browser');
    };

    $('sp-open').addEventListener('click', () => { if (selected) openPage(selected); });
    $('fake-sign').addEventListener('click', () => {
        $('fake-note').textContent = 'In the real app, this is the device’s own page, and you sign in with its own login.';
    });
    $('sp-ping').addEventListener('click', async () => {
        if (!selected) return;
        const out = $('sp-ping-out');
        out.textContent = `Pinging ${selected.ip}`;
        const lines = [];
        for (let i = 0; i < 4; i += 1) {
            await sleep(260);
            lines.push(`reply ${selected.ms + (i % 2)} ms`);
            out.textContent = `${selected.ip}: ${lines.join(', ')}`;
        }
        out.textContent += '. 4 of 4 replies.';
    });

    $('sim-restore').addEventListener('click', () => {
        setIsolated(false);
        $('sim-status').textContent = 'Restored. Ethernet is back on DHCP, matching the saved settings.';
    });

    $('sim-scan').addEventListener('click', async () => {
        if (scanning) return;
        scanning = true;
        const btn = $('sim-scan');
        btn.disabled = true;
        btn.textContent = 'Scanning';
        setView('discovery');
        $('sim-list').innerHTML = '';
        $('sim-panel').hidden = true;
        selected = null;

        let shown = 0;
        for (const [pct, text] of PHASES) {
            $('sim-phase').textContent = text;
            $('sim-bar').style.width = `${pct}%`;
            if (pct === 45) {
                setIsolated(true);
                $('sim-status').textContent = 'Ethernet: isolated mode on. Wi-Fi not touched.';
            }
            if (pct >= 65) {
                const upto = pct === 65 ? 2 : pct === 85 ? 4 : DEVICES.length;
                while (shown < upto) {
                    await sleep(260);
                    addRow(DEVICES[shown]);
                    shown += 1;
                }
            }
            await sleep(520);
        }
        $('sim-phase').textContent = `Found ${DEVICES.length} devices in ${RANGES.length} ranges. Click one.`;
        $('sim-status').textContent = `Ethernet: isolated mode on, ${DEVICES.length} devices reachable`;
        btn.disabled = false;
        btn.textContent = 'Scan again';
        scanning = false;
    });

    function addRow(d) {
        const row = el('button', 'sim-row new');
        row.type = 'button';
        row.setAttribute('role', 'row');
        const ip = el('span', '', d.ip);
        ip.setAttribute('role', 'cell');
        const type = el('span', '');
        type.setAttribute('role', 'cell');
        type.appendChild(el('i', `sim-dot ${d.state}`));
        type.appendChild(document.createTextNode(d.type));
        const maker = el('span', '', d.maker);
        maker.setAttribute('role', 'cell');
        row.append(ip, type, maker);
        row.addEventListener('click', () => select(d, row));
        row.addEventListener('dblclick', () => { select(d, row); openPage(d); });
        $('sim-list').appendChild(row);
    }
})();
