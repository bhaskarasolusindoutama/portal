// ===== BLOK: M17_AI (ANALISA & LAPORAN KEUANGAN AI - ADMIN ONLY) =====
let aiConfigState = {
    configured: false,
    maskedKey: '',
    model: 'auto',
    availableModels: []
};
let aiRiwayatChat = [];
let aiLastReport = null;

function escapeHtmlAI(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatInlineMarkdownAI(escapedLine) {
    return escapedLine
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function renderMarkdownAI(rawText) {
    const safe = escapeHtmlAI(rawText || '');
    const lines = safe.split(/\r?\n/);
    const out = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();

        if (!trimmed) {
            i++;
            continue;
        }

        // Horizontal rule
        if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
            out.push('<hr>');
            i++;
            continue;
        }

        // Headings
        const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (hMatch) {
            const lvl = hMatch[1].length;
            const tag = lvl === 1 ? 'h2' : (lvl === 2 ? 'h3' : 'h4');
            out.push(`<${tag}>${formatInlineMarkdownAI(hMatch[2])}</${tag}>`);
            i++;
            continue;
        }

        // Markdown Table (header |...| + separator |---|)
        if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|\s*[-:|\s]+\|$/.test(lines[i + 1].trim())) {
            const parseCells = rowStr => rowStr.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
            const headers = parseCells(trimmed);
            i += 2; // Lewati header & separator
            const bodyRows = [];
            while (i < lines.length && lines[i].trim().startsWith('|')) {
                bodyRows.push(parseCells(lines[i]));
                i++;
            }
            let tbl = '<div class="ai-table-wrap"><table class="ai-table"><thead><tr>';
            headers.forEach(h => {
                tbl += `<th>${formatInlineMarkdownAI(h)}</th>`;
            });
            tbl += '</tr></thead><tbody>';
            bodyRows.forEach(cols => {
                tbl += '<tr>';
                for (let c = 0; c < headers.length; c++) {
                    tbl += `<td>${formatInlineMarkdownAI(cols[c] || '')}</td>`;
                }
                tbl += '</tr>';
            });
            tbl += '</tbody></table></div>';
            out.push(tbl);
            continue;
        }

        // Unordered list
        if (/^[-*+]\s+/.test(trimmed)) {
            let ul = '<ul>';
            while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
                const itemText = lines[i].trim().replace(/^[-*+]\s+/, '');
                ul += `<li>${formatInlineMarkdownAI(itemText)}</li>`;
                i++;
            }
            ul += '</ul>';
            out.push(ul);
            continue;
        }

        // Ordered list
        if (/^\d+[.)]\s+/.test(trimmed)) {
            let ol = '<ol>';
            while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
                const itemText = lines[i].trim().replace(/^\d+[.)]\s+/, '');
                ol += `<li>${formatInlineMarkdownAI(itemText)}</li>`;
                i++;
            }
            ol += '</ol>';
            out.push(ol);
            continue;
        }

        // Blockquote
        if (trimmed.startsWith('&gt;')) {
            let bq = '<blockquote>';
            const bqLines = [];
            while (i < lines.length && lines[i].trim().startsWith('&gt;')) {
                bqLines.push(formatInlineMarkdownAI(lines[i].trim().replace(/^&gt;\s*/, '')));
                i++;
            }
            bq += bqLines.join('<br>') + '</blockquote>';
            out.push(bq);
            continue;
        }

        // Paragraph
        const pLines = [];
        while (i < lines.length) {
            const cur = lines[i].trim();
            if (!cur || /^(#{1,4})\s+/.test(cur) || /^(-{3,}|\*{3,})$/.test(cur) || /^[-*+]\s+/.test(cur) || /^\d+[.)]\s+/.test(cur) || cur.startsWith('&gt;') || (cur.startsWith('|') && i + 1 < lines.length && /^\|\s*[-:|\s]+\|$/.test(lines[i + 1].trim()))) {
                break;
            }
            pLines.push(formatInlineMarkdownAI(cur));
            i++;
        }
        if (pLines.length > 0) {
            out.push(`<p>${pLines.join('<br>')}</p>`);
        }
    }

    return out.join('\n');
}

function perbaruiBadgeStatusAI() {
    const badge = document.getElementById('ai-status-badge');
    const banner = document.getElementById('ai-belum-config-banner');
    if (badge) {
        if (aiConfigState.configured) {
            badge.className = 'badge badge-hijau';
            const jmlKey = aiConfigState.keyCount && aiConfigState.keyCount > 1 ? ` • ${aiConfigState.keyCount} API Key` : '';
            badge.textContent = `Aktif • ${aiConfigState.model}${jmlKey}`;
        } else {
            badge.className = 'badge badge-kuning';
            badge.textContent = 'API Key Belum Diatur';
        }
    }
    if (banner) {
        if (aiConfigState.configured) banner.classList.add('sembunyi');
        else banner.classList.remove('sembunyi');
    }
}

async function muatHalamanAI() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Fitur Analisa AI hanya untuk User Admin.', 'error');
        bukaMenu('m1-dashboard');
        return;
    }
    try {
        const res = await panggil('getStatusKonfigurasiAI', state.token);
        if (res) {
            aiConfigState = res;
            perbaruiBadgeStatusAI();
        }
    } catch (err) {
        console.error('Gagal cek status konfigurasi AI:', err);
    }
}

function pilihTabAI(tab) {
    const tabLap = document.getElementById('ai-tab-laporan');
    const tabChat = document.getElementById('ai-tab-chat');
    const panelLap = document.getElementById('ai-panel-laporan');
    const panelChat = document.getElementById('ai-panel-chat');

    if (tab === 'chat') {
        if (tabLap) tabLap.classList.remove('aktif');
        if (tabChat) tabChat.classList.add('aktif');
        if (panelLap) panelLap.classList.add('sembunyi');
        if (panelChat) panelChat.classList.remove('sembunyi');
        const box = document.getElementById('ai-chat-messages');
        if (box) box.scrollTop = box.scrollHeight;
    } else {
        if (tabChat) tabChat.classList.remove('aktif');
        if (tabLap) tabLap.classList.add('aktif');
        if (panelChat) panelChat.classList.add('sembunyi');
        if (panelLap) panelLap.classList.remove('sembunyi');
    }
}

function togglePeriodeCustomAI() {
    const sel = document.getElementById('ai-periode');
    const wrap = document.getElementById('ai-custom-tgl-wrap');
    if (!sel || !wrap) return;
    if (sel.value === 'custom') {
        wrap.classList.remove('sembunyi');
        wrap.style.display = 'contents';
    } else {
        wrap.classList.add('sembunyi');
        wrap.style.display = 'none';
    }
}

function isiOpsiModelAI_(selectEl, availableModels, selectedModel) {
    if (!selectEl) return;
    const list = Array.isArray(availableModels) ? availableModels : [];
    selectEl.innerHTML = '';

    const optAuto = document.createElement('option');
    optAuto.value = 'auto';
    optAuto.textContent = 'Otomatis Pilih Model Kompatibel Terbaik (Rekomendasi)';
    selectEl.appendChild(optAuto);

    list.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m + ' (Kompatibel & Aktif)';
        selectEl.appendChild(opt);
    });

    const target = selectedModel && (selectedModel === 'auto' || list.includes(selectedModel))
        ? selectedModel
        : 'auto';
    selectEl.value = target;
}

async function bukaModalConfigAI() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat mengatur Gemini API.', 'error');
        return;
    }
    const statusText = document.getElementById('ai-config-status-text');
    const inputKey = document.getElementById('ai-config-apikey');
    const selectModel = document.getElementById('ai-config-model');
    const btnHapus = document.getElementById('btn-hapus-apikey-ai');

    if (inputKey) {
        inputKey.value = '';
    }
    if (statusText) statusText.textContent = 'Memeriksa status...';
    bukaModal('modal-ai-config');

    try {
        const res = await panggil('getStatusKonfigurasiAI', state.token);
        if (res) {
            aiConfigState = res;
            perbaruiBadgeStatusAI();
            isiOpsiModelAI_(selectModel, res.availableModels, res.model);
            if (statusText) {
                if (res.configured) {
                    const infoJml = res.keyCount > 1 ? `<strong>${res.keyCount} API Key</strong>: ` : '';
                    statusText.innerHTML = `<span style="color: #059669;">● Terkonfigurasi</span> (${infoJml}${escapeHtmlAI(res.maskedKey)}) — Model: <strong>${escapeHtmlAI(res.model)}</strong>`;
                } else {
                    statusText.innerHTML = `<span style="color: #D97706;">○ Belum Diatur</span> — Silakan masukkan 1 atau beberapa Gemini API Key.`;
                }
            }
            if (btnHapus) {
                if (res.configured) btnHapus.classList.remove('sembunyi');
                else btnHapus.classList.add('sembunyi');
            }
        }
    } catch (err) {
        if (statusText) statusText.textContent = 'Gagal memuat status API.';
    }
}

function toggleLihatApiKeyAI(btn) {
    const inp = document.getElementById('ai-config-apikey');
    if (!inp) return;
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    if (btn) {
        const useEl = btn.querySelector('use');
        if (useEl) useEl.setAttribute('href', isPass ? '#icon-eye-off' : '#icon-eye');
    }
}

async function simpanConfigAI(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const btn = document.getElementById('btn-simpan-config-ai');
    const apiKeyVal = (document.getElementById('ai-config-apikey').value || '').trim();
    const modelVal = document.getElementById('ai-config-model').value || 'auto';

    if (!aiConfigState.configured && !apiKeyVal) {
        tampilToast('Masukkan Gemini API Key terlebih dahulu.', 'error');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
    }
    try {
        const res = await panggil('simpanKonfigurasiAI', state.token, {
            apiKey: apiKeyVal,
            model: modelVal
        });
        aiConfigState = res;
        perbaruiBadgeStatusAI();
        tutupModal('modal-ai-config');
        tampilToast('Konfigurasi Gemini API berhasil disimpan!', 'sukses');
    } catch (err) {
        // toast sudah ditangani oleh panggil()
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Simpan Konfigurasi';
        }
    }
}

async function hapusConfigKeyAI() {
    if (!isAdmin()) return;
    if (!confirm('Yakin ingin menghapus Gemini API Key yang tersimpan di server?')) return;

    const btn = document.getElementById('btn-hapus-apikey-ai');
    if (btn) btn.disabled = true;
    try {
        const res = await panggil('simpanKonfigurasiAI', state.token, { hapusKey: true });
        aiConfigState = res;
        perbaruiBadgeStatusAI();
        tutupModal('modal-ai-config');
        tampilToast('Gemini API Key telah dihapus.', 'info');
    } catch (err) {
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function generateLaporanAI() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat membuat laporan AI.', 'error');
        return;
    }

    if (!aiConfigState.configured) {
        tampilToast('Silakan atur Gemini API Key terlebih dahulu.', 'error');
        bukaModalConfigAI();
        return;
    }

    const periode = document.getElementById('ai-periode').value;
    const fokus = document.getElementById('ai-fokus').value;
    const tglMulai = document.getElementById('ai-tgl-mulai').value;
    const tglSelesai = document.getElementById('ai-tgl-selesai').value;

    const btnGen = document.getElementById('btn-generate-ai');
    const btnCetak = document.getElementById('btn-cetak-ai');
    const hasilBox = document.getElementById('ai-laporan-hasil');
    const kpiGrid = document.getElementById('ai-kpi-grid');

    if (btnGen) {
        btnGen.disabled = true;
        btnGen.innerHTML = '<span>⏳ Menyusun Analisa...</span>';
    }
    if (btnCetak) btnCetak.disabled = true;
    if (hasilBox) {
        hasilBox.innerHTML = `
            <div class="ai-loading-box">
              <div class="ai-spinner"></div>
              <div class="font-bold text-sm" style="color: #1E293B; margin-top: 12px;">Gemini AI sedang menganalisa data keuangan CV...</div>
              <div class="text-xs text-redup mt-1">Mengumpulkan Arus Kas, Proyek Lunas, Pajak 11%, Invoice, Aset, Persediaan &amp; Dividen (biasanya 5–15 detik).</div>
            </div>
        `;
    }

    try {
        const res = await panggil('buatLaporanAnalisaAI', state.token, {
            periode,
            fokus,
            tglMulai,
            tglSelesai
        });
        aiLastReport = res;

        const r = res.angkaRingkasan || {};
        const setKpi = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = formatRp(val || 0);
        };
        setKpi('ai-kpi-saldo', r.saldoKasKeseluruhan);
        setKpi('ai-kpi-laba', r.labaBersihProyekSetelahPajak);
        setKpi('ai-kpi-aset', r.totalAsetDanPersediaan);
        setKpi('ai-kpi-kewajiban', (r.totalPiutangBelumLunas || 0) + (r.pajakBelumBayar || 0));
        if (kpiGrid) kpiGrid.classList.remove('sembunyi');

        const metaHtml = `
            <div class="flex-between mb-3 pb-2" style="border-bottom: 1px solid #E2E8F0; flex-wrap: wrap; gap: 8px;">
              <div>
                <span class="badge badge-biru">${escapeHtmlAI(res.periodeLabel || '')}</span>
                <span class="badge badge-abu" style="margin-left: 6px;">Model: ${escapeHtmlAI(res.modelDipakai || '')}</span>
              </div>
              <div class="text-xs text-redup">Dibuat pada: ${escapeHtmlAI(res.waktuGenerate || '')} WIB</div>
            </div>
        `;
        if (hasilBox) {
            hasilBox.innerHTML = metaHtml + `<div class="ai-markdown" id="ai-laporan-markdown-body">${renderMarkdownAI(res.laporanMarkdown || '')}</div>`;
        }
        if (btnCetak) btnCetak.disabled = false;
        tampilToast('Laporan keuangan & analisa AI berhasil dibuat!', 'sukses');
    } catch (err) {
        if (hasilBox) {
            hasilBox.innerHTML = `
                <div class="p-4 text-center">
                  <div class="text-bahaya font-bold text-sm">Gagal Menyusun Laporan AI</div>
                  <div class="text-xs text-redup mt-1">${escapeHtmlAI(typeof err === 'string' ? err : (err && err.message ? err.message : 'Terjadi kesalahan saat menghubungi Gemini API.'))}</div>
                </div>
            `;
        }
    } finally {
        if (btnGen) {
            btnGen.disabled = false;
            btnGen.innerHTML = '<svg style="width: 15px; height: 15px;"><use href="#icon-sparkles"></use></svg><span>Generate Laporan AI</span>';
        }
    }
}

function cetakLaporanAI() {
    if (!aiLastReport) {
        tampilToast('Belum ada laporan untuk dicetak.', 'info');
        return;
    }
    const bodyEl = document.getElementById('ai-laporan-markdown-body');
    const reportHtml = bodyEl ? bodyEl.innerHTML : renderMarkdownAI(aiLastReport.laporanMarkdown || '');
    const r = aiLastReport.angkaRingkasan || {};

    const w = window.open('', '_blank', 'width=960,height=720');
    if (!w) {
        tampilToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.', 'error');
        return;
    }

    w.document.open();
    w.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Laporan Keuangan & Analisa AI - ${escapeHtmlAI(aiLastReport.periodeLabel || '')}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 28px 34px; line-height: 1.55; font-size: 12.5px; }
    .kop { border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .kop h1 { margin: 0; font-size: 18px; }
    .kop p { margin: 2px 0 0 0; font-size: 11.5px; color: #475569; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi-box { border: 1px solid #CBD5E1; border-radius: 6px; padding: 8px 10px; background: #F8FAFC; }
    .kpi-lbl { font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; }
    .kpi-val { font-size: 13.5px; font-weight: 700; margin-top: 3px; color: #0F172A; }
    h2, h3 { color: #0F172A; margin: 16px 0 6px 0; border-bottom: 1px solid #E2E8F0; padding-bottom: 4px; }
    h4 { color: #1E293B; margin: 12px 0 4px 0; }
    p { margin: 6px 0; }
    ul, ol { margin: 6px 0 10px 20px; padding: 0; }
    li { margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 14px 0; font-size: 11.5px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
    th { background: #F1F5F9; font-weight: 700; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <div class="kop">
    <div>
      <h1>LAPORAN KEUANGAN &amp; ANALISA EKSEKUTIF (AI)</h1>
      <p>Periode: ${escapeHtmlAI(aiLastReport.periodeLabel || '-')} &bull; Model: ${escapeHtmlAI(aiLastReport.modelDipakai || '-')}</p>
    </div>
    <div style="text-align: right; font-size: 11px; color: #475569;">
      Dicetak: ${escapeHtmlAI(aiLastReport.waktuGenerate || '')} WIB
    </div>
  </div>
  <div class="kpi-row">
    <div class="kpi-box"><div class="kpi-lbl">Saldo Kas</div><div class="kpi-val">${escapeHtmlAI(formatRp(r.saldoKasKeseluruhan || 0))}</div></div>
    <div class="kpi-box"><div class="kpi-lbl">Laba Bersih Proyek Lunas</div><div class="kpi-val">${escapeHtmlAI(formatRp(r.labaBersihProyekSetelahPajak || 0))}</div></div>
    <div class="kpi-box"><div class="kpi-lbl">Total Aset &amp; Persediaan</div><div class="kpi-val">${escapeHtmlAI(formatRp(r.totalAsetDanPersediaan || 0))}</div></div>
    <div class="kpi-box"><div class="kpi-lbl">Piutang &amp; Pajak Belum Bayar</div><div class="kpi-val">${escapeHtmlAI(formatRp((r.totalPiutangBelumLunas || 0) + (r.pajakBelumBayar || 0)))}</div></div>
  </div>
  ${reportHtml}
</body>
</html>`);
    w.document.close();
    if (typeof kirimLogAktivitasFrontend === 'function') {
        kirimLogAktivitasFrontend('Analisa AI', 'CETAK_PDF', 'Mencetak Laporan Keuangan AI (' + (aiLastReport.periodeLabel || '-') + ')', { periode: aiLastReport.periodeLabel, model: aiLastReport.modelDipakai });
    }
    setTimeout(() => {
        w.focus();
        w.print();
    }, 300);
}

function pakaiPromptCepatAI(teks) {
    const inp = document.getElementById('ai-chat-input');
    if (!inp) return;
    inp.value = teks;
    const form = document.getElementById('form-chat-ai');
    if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

function resetChatAI() {
    aiRiwayatChat = [];
    const box = document.getElementById('ai-chat-messages');
    if (box) {
        box.innerHTML = `
            <div class="ai-chat-msg-bot">
              <div class="ai-chat-sender">✨ Gemini AI Analis Keuangan</div>
              <div class="ai-markdown">Percakapan telah direset. Silakan ajukan pertanyaan baru mengenai laporan, arus kas, proyek, pajak, aset, maupun dividen CV Anda.</div>
            </div>
        `;
    }
}

async function kirimChatAI(e) {
    if (e) e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat menggunakan Chat AI.', 'error');
        return;
    }
    if (!aiConfigState.configured) {
        tampilToast('Silakan atur Gemini API Key terlebih dahulu.', 'error');
        bukaModalConfigAI();
        return;
    }

    const inp = document.getElementById('ai-chat-input');
    const btn = document.getElementById('btn-kirim-chat-ai');
    const box = document.getElementById('ai-chat-messages');
    const periode = document.getElementById('ai-chat-periode').value || 'semua';

    const pertanyaan = (inp ? inp.value : '').trim();
    if (!pertanyaan) return;

    if (inp) inp.value = '';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Mengirim...';
    }

    if (box) {
        const userDiv = document.createElement('div');
        userDiv.className = 'ai-chat-msg-user';
        userDiv.innerHTML = `<div class="ai-chat-sender">Anda (Admin)</div><div>${escapeHtmlAI(pertanyaan)}</div>`;
        box.appendChild(userDiv);

        const typingDiv = document.createElement('div');
        typingDiv.id = 'ai-chat-typing';
        typingDiv.className = 'ai-chat-msg-bot';
        typingDiv.innerHTML = `<div class="ai-chat-sender">✨ Gemini AI</div><div class="text-xs text-redup">Sedang menganalisa data...</div>`;
        box.appendChild(typingDiv);
        box.scrollTop = box.scrollHeight;
    }

    try {
        const res = await panggil('tanyaAIKeuangan', state.token, {
            pertanyaan,
            periode,
            riwayat: aiRiwayatChat.slice(-8)
        });

        const typingEl = document.getElementById('ai-chat-typing');
        if (typingEl) typingEl.remove();

        aiRiwayatChat.push({ role: 'user', text: pertanyaan });
        aiRiwayatChat.push({ role: 'model', text: res.jawabanMarkdown || '' });

        if (box) {
            const botDiv = document.createElement('div');
            botDiv.className = 'ai-chat-msg-bot';
            botDiv.innerHTML = `
                <div class="ai-chat-sender">✨ Gemini AI &bull; ${escapeHtmlAI(res.waktuJawab || '')}</div>
                <div class="ai-markdown">${renderMarkdownAI(res.jawabanMarkdown || '')}</div>
            `;
            box.appendChild(botDiv);
            box.scrollTop = box.scrollHeight;
        }
    } catch (err) {
        const typingEl = document.getElementById('ai-chat-typing');
        if (typingEl) typingEl.remove();
        if (box) {
            const errDiv = document.createElement('div');
            errDiv.className = 'ai-chat-msg-bot';
            errDiv.style.borderColor = '#FECACA';
            errDiv.style.background = '#FEF2F2';
            errDiv.innerHTML = `<div class="ai-chat-sender" style="color:#DC2626;">⚠️ Gagal Memproses</div><div class="text-xs">${escapeHtmlAI(typeof err === 'string' ? err : (err && err.message ? err.message : 'Gagal menghubungi AI.'))}</div>`;
            box.appendChild(errDiv);
            box.scrollTop = box.scrollHeight;
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Kirim';
        }
        if (inp) inp.focus();
    }
}
// ===== AKHIR BLOK: M17_AI =====
