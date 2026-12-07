{
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const year = document.getElementById('year');
    if (year) year.textContent = String(new Date().getFullYear());

    /* ---------- Network plan: the visitor's cursor is a packet ---------- */
    const plan = document.getElementById('plan');
    const svg = plan ? plan.querySelector('svg') : null;
    const packet = document.getElementById('packet');
    const log = document.getElementById('fwlog');
    const tally = document.getElementById('tally');

    const ZONE_NAMES = { inet: 'Internet', dmz: 'DMZ', lan: 'User LAN', sec: 'Device VLAN' };
    // [allowed?, what FW-01 says] for a packet moving from one zone to another
    const RULES = {
        'inet>dmz': [true, 'HTTPS to WEB-01 allowed (rule 10). Nothing else gets in.'],
        'inet>lan': [false, 'Internet to user LAN: no rule matches. Default deny.'],
        'inet>sec': [false, 'Internet to device VLAN: default deny. Those devices are never exposed.'],
        'dmz>inet': [true, 'WEB-01 replying to the internet.'],
        'dmz>lan': [false, 'The DMZ can’t open connections into the LAN. If WEB-01 is hacked, it stops there.'],
        'dmz>sec': [false, 'DMZ to device VLAN: denied.'],
        'lan>inet': [true, 'Outbound web from the LAN, inspected.'],
        'lan>dmz': [true, 'LAN to WEB-01 on 443.'],
        'lan>sec': [false, 'Users can’t reach the cameras or door controller directly.'],
        'sec>inet': [false, 'Device VLAN has no internet access. No phoning home.'],
        'sec>lan': [false, 'Devices can’t start connections to users.'],
        'sec>dmz': [false, 'Device VLAN to DMZ: denied.']
    };

    let lastZone = null;
    let allowed = 0;
    let blocked = 0;

    const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

    const addLog = (ok, text) => {
        if (!log) return;
        const li = document.createElement('li');
        li.className = ok === null ? 'info' : ok ? 'allow' : 'block';
        const t = document.createElement('time');
        t.textContent = stamp();
        const tag = document.createElement('b');
        tag.textContent = ok === null ? 'INFO' : ok ? 'ALLOW' : 'BLOCK';
        const msg = document.createElement('span');
        msg.textContent = text;
        li.append(t, tag, msg);
        log.prepend(li);
        while (log.children.length > 4) log.lastElementChild.remove();
    };

    const zoneAt = (p) => {
        if (p.x >= 20 && p.x < 144) return 'inet';
        if (p.x >= 144 && p.x < 176) return 'fw';
        if (p.x >= 176 && p.x <= 600 && p.y >= 20 && p.y <= 440) {
            if (p.y < 147) return 'dmz';
            if (p.y < 299) return 'lan';
            return 'sec';
        }
        return null;
    };

    const flash = (zone, cls) => {
        const r = svg.querySelector(`.zone[data-zone="${zone}"]`);
        if (!r) return;
        r.classList.remove('allow', 'block');
        void r.getBoundingClientRect();
        r.classList.add(cls);
    };

    // origin = where the packet legitimately is; here = where the cursor is
    let here = null;
    const movePacket = (p) => {
        packet.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
        const z = zoneAt(p);
        svg.querySelectorAll('.zone').forEach((r) => r.classList.toggle('here', r.dataset.zone === z));
        if (!z || z === 'fw' || z === here) return;
        here = z;
        if (!lastZone) { lastZone = z; return; }
        if (z === lastZone) { packet.classList.remove('dead'); return; }
        const rule = RULES[`${lastZone}>${z}`];
        if (!rule) return;
        const [ok, text] = rule;
        if (ok) allowed += 1; else blocked += 1;
        addLog(ok, `${ZONE_NAMES[lastZone]} \u2192 ${ZONE_NAMES[z]}. ${text}`);
        packet.classList.toggle('dead', !ok);
        flash(z, ok ? 'allow' : 'block');
        if (ok) lastZone = z;   // a blocked packet never arrives
        if (tally) tally.textContent = `${allowed} allowed, ${blocked} blocked`;
    };

    if (svg && packet) {
        const toPlan = (evt) => {
            const pt = svg.createSVGPoint();
            pt.x = evt.clientX; pt.y = evt.clientY;
            const m = svg.getScreenCTM();
            return m ? pt.matrixTransform(m.inverse()) : null;
        };
        const onMove = (evt) => { const p = toPlan(evt); if (p) movePacket(p); };
        svg.addEventListener('pointermove', onMove);
        svg.addEventListener('pointerdown', onMove);
        svg.addEventListener('pointerleave', () => {
            svg.querySelectorAll('.zone').forEach((r) => r.classList.remove('here'));
        });
        addLog(null, 'FW-01 up. Default deny. Waiting for traffic.');

        const io = new IntersectionObserver(([e]) => {
            if (e.isIntersecting) { plan.classList.add('drawn'); io.disconnect(); }
        }, { threshold: 0.3 });
        io.observe(plan);
    }

    /* ---------- Nav state and sheet indicator ---------- */
    const nav = document.getElementById('nav');
    const links = Array.from(document.querySelectorAll('.nav-links a'));
    const sheets = Array.from(document.querySelectorAll('[data-sheet]'));
    const indicator = document.getElementById('sheet-indicator');

    const onScroll = () => {
        let current = null;
        sheets.forEach((s) => { if (s.getBoundingClientRect().top < 160) current = s; });
        links.forEach((a) => a.classList.toggle('active', current && a.getAttribute('href') === `#${current.id}`));
        if (indicator) indicator.textContent = current ? current.dataset.sheet : 'N-101 Overview';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* ---------- "/" jump to sheet ---------- */
    const palette = document.getElementById('palette');
    const input = document.getElementById('palette-input');
    const list = document.getElementById('palette-list');
    const targets = [['top', 'N-101', 'Overview'], ...sheets.map((s) => {
        const [code, ...rest] = s.dataset.sheet.split(' ');
        return [s.id, code, rest.join(' ')];
    })];
    let matches = targets;
    let sel = 0;

    const go = (id) => {
        close();
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    };
    const render = () => {
        list.innerHTML = '';
        matches.forEach(([id, code, name], i) => {
            const li = document.createElement('li');
            const b = document.createElement('button');
            b.type = 'button';
            if (i === sel) b.className = 'sel';
            const tag = document.createElement('b');
            tag.textContent = code;
            b.appendChild(tag);
            b.appendChild(document.createTextNode(name));
            b.addEventListener('click', () => go(id));
            li.appendChild(b);
            list.appendChild(li);
        });
    };
    function open() {
        palette.classList.add('open');
        palette.setAttribute('aria-hidden', 'false');
        input.value = '';
        matches = targets; sel = 0; render();
        setTimeout(() => input.focus(), 10);
    }
    function close() {
        palette.classList.remove('open');
        palette.setAttribute('aria-hidden', 'true');
    }

    if (palette && input && list) {
        document.getElementById('open-palette')?.addEventListener('click', open);
        document.addEventListener('keydown', (e) => {
            const typing = /input|textarea/i.test(e.target.tagName) || e.target.isContentEditable;
            if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); open(); }
            else if (e.key === 'Escape' && palette.classList.contains('open')) close();
        });
        input.addEventListener('input', () => {
            const q = input.value.trim().toLowerCase();
            matches = targets.filter(([id, code, name]) =>
                name.toLowerCase().includes(q) || code.toLowerCase().includes(q) || id.includes(q));
            sel = 0; render();
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, matches.length - 1); render(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
            else if (e.key === 'Enter' && matches[sel]) { e.preventDefault(); go(matches[sel][0]); }
        });
        palette.addEventListener('click', (e) => { if (e.target === palette) close(); });
    }
}
