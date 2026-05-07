/* ============================================================
   MDT INTAKE — flow, state, validatie, PDF & mailto
   ============================================================ */

const STORAGE_KEY = 'mdt_intake_state_v1';

const SCHEMA = [
    {
        key: 'deel1',
        title: '👤 Deel 1 — Jouw gegevens',
        screen: 'deel-1',
        fields: [
            { name: 'voornaam', label: 'Voornaam' },
            { name: 'voorletters', label: 'Voorletters' },
            { name: 'achternaam', label: 'Achternaam' },
            { name: 'geboortedatum', label: 'Geboortedatum' },
            { name: 'email', label: 'E-mailadres' },
            { name: 'leeftijd', label: 'Leeftijd' },
            { name: 'geslacht', label: 'Geslacht / Gender' }
        ]
    },
    {
        key: 'deel2',
        title: '💡 Deel 2 — Wie ben jij?',
        screen: 'deel-2',
        fields: [
            { name: 'hobbies', label: "Wat zijn jouw hobby's en interesses?" },
            { name: 'vereniging', label: 'Ben je lid van een vereniging of club?' }
        ]
    },
    {
        key: 'deel3',
        title: '⭐ Deel 3 — Jouw talenten en doelen',
        screen: 'deel-3',
        fields: [
            { name: 'goed_in', label: 'Waar ben jij in het dagelijks leven goed in?' },
            { name: 'eigenschappen', label: '4 positieve eigenschappen van jezelf' },
            { name: 'beter_in', label: 'Waar zou je nog beter in willen worden?' }
        ]
    },
    {
        key: 'deel4',
        title: '🎯 Deel 4 — Jouw MDT-Traject',
        screen: 'deel-4',
        fields: [
            { name: 'motivatie', label: 'Belangrijkste motivatie om mee te doen' },
            { name: 'verwachting', label: 'Wat verwacht je te leren tijdens het traject?' },
            { name: 'wensen', label: 'Specifieke wensen of ideeën voor je MDT' },
            { name: 'begeleiding', label: 'Wat verwacht je van de begeleiding en het programma?' },
            { name: 'doel', label: 'Persoonlijke doel voor dit traject' },
            { name: 'tijd', label: 'Tijd per week voor jouw MDT-traject' }
        ]
    },
    {
        key: 'deel5',
        title: '🔒 Deel 5 — Afsluiting',
        screen: 'deel-5',
        fields: [
            { name: 'extra', label: 'Iets toevoegen of dat we moeten weten?' },
            { name: 'akkoord', label: 'Akkoord gegeven voor verdere ontwikkeling MDT-traject', isCheckbox: true }
        ]
    }
];

/* ===== STATE ===== */
let state = loadState();

function emptyState() {
    const s = {};
    for (const part of SCHEMA) {
        s[part.key] = {};
        for (const f of part.fields) s[part.key][f.name] = f.isCheckbox ? false : '';
    }
    return s;
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return emptyState();
        const parsed = JSON.parse(raw);
        const base = emptyState();
        for (const k of Object.keys(base)) {
            base[k] = { ...base[k], ...(parsed[k] || {}) };
        }
        return base;
    } catch {
        return emptyState();
    }
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ===== HYDRATEER FORMULIEREN ===== */
function hydrateForms() {
    document.querySelectorAll('form[data-form]').forEach(form => {
        const key = form.dataset.form;
        const data = state[key] || {};
        for (const el of form.elements) {
            if (!el.name) continue;
            if (el.type === 'checkbox') el.checked = !!data[el.name];
            else el.value = data[el.name] ?? '';
        }
    });
}

function bindFormChanges() {
    document.querySelectorAll('form[data-form]').forEach(form => {
        const key = form.dataset.form;
        form.addEventListener('input', e => {
            const el = e.target;
            if (!el.name) return;
            if (el.type === 'checkbox') state[key][el.name] = el.checked;
            else state[key][el.name] = el.value;
            saveState();
            // verwijder invalid markering bij typen
            const field = el.closest('.field');
            if (field) field.classList.remove('invalid');
            if (el.name === 'akkoord') {
                const errEl = document.getElementById('akkoord-error');
                if (errEl) errEl.style.display = el.checked ? 'none' : '';
            }
        });
        form.addEventListener('change', e => {
            const el = e.target;
            if (!el.name) return;
            if (el.type === 'checkbox') {
                state[key][el.name] = el.checked;
                saveState();
            }
        });
    });
}

/* ===== NAVIGATIE ===== */
function showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.querySelector(`[data-screen="${name}"]`);
    if (!target) return;
    target.classList.add('active');
    updateProgress(name);
    if (name === 'review') buildReview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateProgress(name) {
    const progress = document.getElementById('progress');
    const target = document.querySelector(`[data-screen="${name}"]`);
    const step = target ? parseInt(target.dataset.step || '0', 10) : 0;
    if (step >= 1 && step <= 5) {
        progress.hidden = false;
        progress.querySelectorAll('.progress-step').forEach(s => {
            const i = parseInt(s.dataset.step, 10);
            s.classList.toggle('done', i < step);
            s.classList.toggle('current', i === step);
        });
    } else {
        progress.hidden = true;
    }
}

/* ===== VALIDATIE ===== */
function validateScreen(name) {
    const screen = document.querySelector(`[data-screen="${name}"]`);
    if (!screen) return true;
    const form = screen.querySelector('form[data-form]');
    if (!form) return true;

    let firstInvalid = null;

    // tekstvelden / textareas
    form.querySelectorAll('input[required], textarea[required]').forEach(el => {
        const field = el.closest('.field');
        let invalid = !el.value.trim();
        if (!invalid && el.type === 'email') {
            invalid = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim());
        }
        if (!invalid && el.pattern) {
            try {
                invalid = !new RegExp('^' + el.pattern + '$').test(el.value.trim());
            } catch {}
        }
        if (field) field.classList.toggle('invalid', invalid);
        if (invalid && !firstInvalid) firstInvalid = el;
    });

    // akkoord-checkbox
    const akkoord = form.querySelector('input[name="akkoord"]');
    if (akkoord && akkoord.required && !akkoord.checked) {
        const errEl = document.getElementById('akkoord-error');
        if (errEl) errEl.style.display = '';
        if (!firstInvalid) firstInvalid = akkoord;
    }

    if (firstInvalid) {
        firstInvalid.focus({ preventScroll: false });
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
    }
    return true;
}

/* ===== KNOPPEN BINDEN ===== */
function bindNav() {
    document.body.addEventListener('click', e => {
        const next = e.target.closest('[data-next]');
        const back = e.target.closest('[data-back]');
        if (next) {
            const currentScreen = next.closest('.screen').dataset.screen;
            if (currentScreen && currentScreen.startsWith('deel-')) {
                if (!validateScreen(currentScreen)) return;
            }
            showScreen(next.dataset.next);
        } else if (back) {
            showScreen(back.dataset.back);
        }
    });
}

/* ===== REVIEW BOUWEN ===== */
function valueOrEmpty(v) {
    if (v === true) return 'Ja';
    if (v === false) return 'Nee';
    if (v === undefined || v === null || String(v).trim() === '') return '';
    return String(v);
}

function buildReview() {
    const list = document.getElementById('review-list');
    list.innerHTML = '';
    for (const part of SCHEMA) {
        const sec = document.createElement('div');
        sec.className = 'review-section';
        const heading = document.createElement('h3');
        heading.innerHTML = `<span>${part.title}</span>`;
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'edit-link';
        editBtn.textContent = 'Aanpassen';
        editBtn.addEventListener('click', () => showScreen(part.screen));
        heading.appendChild(editBtn);
        sec.appendChild(heading);

        for (const f of part.fields) {
            const row = document.createElement('div');
            row.className = 'review-row';
            const q = document.createElement('span');
            q.className = 'q';
            q.textContent = f.label;
            const a = document.createElement('span');
            a.className = 'a';
            const val = valueOrEmpty(state[part.key][f.name]);
            if (val) a.textContent = val;
            else { a.textContent = '— niet ingevuld —'; a.classList.add('empty'); }
            row.appendChild(q);
            row.appendChild(a);
            sec.appendChild(row);
        }
        list.appendChild(sec);
    }
}

/* ===== PDF BOUWEN =====
   Volledig inline-styled zodat het ook werkt bij lokaal openen (file://),
   waar externe stylesheets en afbeeldingen html2canvas kunnen laten falen. */
function buildPrintHTML() {
    const naam = `${state.deel1.voornaam || ''} ${state.deel1.achternaam || ''}`.trim() || 'Leerling';
    const datum = new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });

    const S = {
        wrap: 'width:794px;background:#FFFFFF;color:#1A1A2E;font-family:Montserrat,Arial,sans-serif;padding:40px 44px;box-sizing:border-box;',
        header: 'border-bottom:3px solid #E91E8C;padding-bottom:14px;margin-bottom:22px;',
        brand: "font-family:Poppins,Arial,sans-serif;font-weight:800;font-size:0.95rem;letter-spacing:2px;text-transform:uppercase;color:#FF6B35;margin-bottom:6px;",
        title: "font-family:Poppins,Arial,sans-serif;font-weight:800;font-size:1.9rem;line-height:1.1;color:#7B2FBE;margin:0 0 4px 0;",
        sub: "font-family:Poppins,Arial,sans-serif;font-weight:600;font-size:0.95rem;color:#555568;",
        section: 'margin-top:22px;page-break-inside:avoid;',
        h2: 'font-family:Poppins,Arial,sans-serif;font-weight:700;font-size:1.1rem;color:#1A1A2E;padding:8px 12px;border-radius:8px;background:#F4ECF8;border-left:4px solid #E91E8C;margin:0 0 10px 0;',
        row: 'padding:8px 4px;border-bottom:1px solid #ECECEF;',
        q: 'font-family:Poppins,Arial,sans-serif;font-weight:600;font-size:0.85rem;color:#7B2FBE;margin-bottom:2px;',
        a: 'font-size:0.95rem;color:#1A1A2E;white-space:pre-wrap;line-height:1.5;',
        aEmpty: 'font-size:0.95rem;color:#999;font-style:italic;line-height:1.5;',
        footer: 'margin-top:28px;padding-top:12px;border-top:1px solid #ECECEF;font-size:0.78rem;color:#888;text-align:center;'
    };

    let html = `<div style="${S.wrap}">`;
    html += `<div style="${S.header}">
        <div style="${S.brand}">MDT Intake</div>
        <div style="${S.title}">${escapeHtml(naam)}</div>
        <div style="${S.sub}">Ingevuld op ${escapeHtml(datum)}</div>
    </div>`;

    for (const part of SCHEMA) {
        html += `<div style="${S.section}"><h2 style="${S.h2}">${escapeHtml(part.title)}</h2>`;
        for (const f of part.fields) {
            const val = valueOrEmpty(state[part.key][f.name]);
            const aStyle = val ? S.a : S.aEmpty;
            const aText = val ? escapeHtml(val).replace(/\n/g,'<br>') : '— niet ingevuld —';
            html += `<div style="${S.row}">
                <div style="${S.q}">${escapeHtml(f.label)}</div>
                <div style="${aStyle}">${aText}</div>
            </div>`;
        }
        html += `</div>`;
    }

    html += `<div style="${S.footer}">MDT Intake · gegenereerd op ${escapeHtml(datum)}</div>`;
    html += `</div>`;
    return html;
}

function escapeHtml(s) {
    return String(s)
        .replace(/&/g,'&amp;')
        .replace(/</g,'&lt;')
        .replace(/>/g,'&gt;')
        .replace(/"/g,'&quot;')
        .replace(/'/g,'&#39;');
}

async function downloadPDF() {
    // Bouw een verse render-container, voeg toe aan body en verwijder na afloop.
    // Positie: linksboven met opacity 0 — html2canvas leest dimensies betrouwbaar.
    const wrap = document.createElement('div');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText = 'position:absolute;left:0;top:0;opacity:0;pointer-events:none;z-index:-1;';
    wrap.innerHTML = buildPrintHTML();
    document.body.appendChild(wrap);

    if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch {}
    }

    const naam = (state.deel1.voornaam || 'leerling').replace(/[^\w\-]+/g,'_');
    const achter = (state.deel1.achternaam || '').replace(/[^\w\-]+/g,'_');
    const filename = `MDT-Intake-${naam}${achter ? '-' + achter : ''}.pdf`;

    const opts = {
        margin: [10, 10, 10, 10],
        filename,
        image: { type: 'jpeg', quality: 0.97 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF', logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };

    try {
        // .from(wrap.firstElementChild) — pak de echte print-container, niet de wrapper
        await html2pdf().set(opts).from(wrap.firstElementChild).save();
    } catch (err) {
        console.error('PDF generatie mislukt:', err);
        alert('Het PDF-bestand kon niet worden gemaakt. Probeer het opnieuw of gebruik de mail-optie.');
    } finally {
        wrap.remove();
    }
}

/* ===== INIT ===== */
function init() {
    hydrateForms();
    bindFormChanges();
    bindNav();
    document.getElementById('btn-pdf').addEventListener('click', downloadPDF);
}

document.addEventListener('DOMContentLoaded', init);
