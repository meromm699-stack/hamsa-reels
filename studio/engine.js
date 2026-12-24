/* محرك الرسم — بيرسم أي لحظة من المشروع على canvas. نفس الكود للمعاينة والتصدير. */
(function (root) {
  'use strict';
  var W = 1080, H = 1920;
  var FONT = 'Tajawal';

  var PALETTES = {
    'هادئ': { bg1: '#0f2a24', bg2: '#1c4a3f', accent: '#e8c98a', text: '#faf6ec' },
    'ليلي': { bg1: '#0c1228', bg2: '#222e5c', accent: '#92c4ff', text: '#f4f6ff' },
    'دافئ': { bg1: '#3a1c18', bg2: '#7a3e30', accent: '#ffd699', text: '#fff7ee' },
    'وردي': { bg1: '#3a1830', bg2: '#8a3b6a', accent: '#ffc7e1', text: '#fff5fa' }
  };
  var ANIMS = { rise: 'ظهور من تحت', words: 'كلمة كلمة', pop: 'تكبير', wipe: 'مسح', slide: 'انزلاق' };
  var DECOS = { bar: 'خط', ring: 'حلقة', dots: 'نقاط', none: 'بدون' };

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  var ease = {
    out: function (t) { return 1 - Math.pow(1 - clamp(t), 3); },
    inout: function (t) { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    back: function (t) { t = clamp(t); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  };

  var uidN = 0;
  function uid() { uidN++; return 's' + Date.now().toString(36) + uidN; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
  function rnd(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function wordCount(t) { var m = (t || '').trim().split(/\s+/).filter(Boolean); return m.length; }
  function autoDur(text) { return Math.round(Math.max(2.4, Math.min(8, 1.4 + wordCount(text) * 0.42)) * 10) / 10; }

  function newScene(text, i) {
    var anims = Object.keys(ANIMS), decos = ['bar', 'ring', 'dots', 'bar'];
    var bds = ['night', 'clouds', 'lanterns', 'waves', 'garden'];
    return { id: uid(), text: text, dur: autoDur(text), anim: anims[(i || 0) % anims.length], deco: decos[(i || 0) % decos.length], zoom: true, backdrop: bds[(i || 0) % bds.length], top: '', counter: '', media: '' };
  }
  function newProject() { return { v: 1, name: 'ريل جديد', palette: 'هادئ', brand: '', scenes: [] }; }

  /* استيراد مشروع من رابط أو JSON: أي حاجة جاية من بره بتتنقّى هنا (قوائم مسموحة وحدود)، ومفيش ولا حاجة بتتنفّذ. */
  function importProject(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.scenes) || !raw.scenes.length) return null;
    var A = root.Art || { BACKDROPS: {}, ICONS: {}, POSES: {} }, p = newProject();
    function str(x, max) { return typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''; }
    p.name = str(raw.name, 60) || 'ريل جديد';
    p.palette = PALETTES[raw.palette] ? raw.palette : 'هادئ';
    p.brand = str(raw.brand, 40);
    raw.scenes.slice(0, 40).forEach(function (r, i) {
      if (!r || typeof r !== 'object') return;
      var text = str(r.text, 300); if (!text) return;
      var sc = newScene(text, i);
      var d = parseFloat(r.dur); if (d >= 1 && d <= 30) sc.dur = Math.round(d * 10) / 10;
      if (ANIMS[r.anim]) sc.anim = r.anim;
      if (DECOS[r.deco]) sc.deco = r.deco;
      if (typeof r.backdrop === 'string' && (r.backdrop === 'none' || A.BACKDROPS[r.backdrop])) sc.backdrop = r.backdrop;
      var m = typeof r.top === 'string' && r.top.match(/^(icon|char):([a-z]+)$/);
      if (m && ((m[1] === 'icon' && A.ICONS[m[2]]) || (m[1] === 'char' && A.POSES[m[2]]))) sc.top = r.top;
      else if (r.top === 'counter' && A.parseNum && A.parseNum(r.counter) !== null) { sc.top = 'counter'; sc.counter = str(String(r.counter), 9); }
      p.scenes.push(sc);
    });
    return p.scenes.length ? p : null;
  }

  /* تقسيم السكربت لمشاهد: بالأسطر الأول، وبعدين بالجمل، والجملة الطويلة بالفواصل أو بعدد الكلمات. قاعدة ثابتة مش ذكاء اصطناعي. */
  function splitScript(text) {
    var out = [];
    String(text || '').replace(/\r/g, '').split(/\n+/).forEach(function (para) {
      para = para.trim(); if (!para) return;
      para.split(/(?<=[.!؟?!…])\s+/).forEach(function (sent) {
        sent = sent.trim(); if (!sent) return;
        if (wordCount(sent) <= 14) { out.push(sent); return; }
        var parts = sent.split(/(?<=[،,;؛])\s+/), cur = '';
        parts.forEach(function (p) {
          if (cur && wordCount(cur + ' ' + p) > 14) { out.push(cur.trim()); cur = p; } else { cur = (cur + ' ' + p).trim(); }
        });
        if (cur) {
          var ws = cur.split(/\s+/);
          while (ws.length > 16) { out.push(ws.splice(0, 12).join(' ')); }
          out.push(ws.join(' '));
        }
      });
    });
    return out.slice(0, 40).map(function (t, i) { return newScene(t, i); });
  }

  function total(p) { var s = 0; (p.scenes || []).forEach(function (x) { s += x.dur; }); return s; }
  function sceneAt(p, t) {
    var acc = 0, sc = p.scenes || [];
    for (var i = 0; i < sc.length; i++) { if (t < acc + sc[i].dur) return { i: i, s: sc[i], lt: t - acc, start: acc }; acc += sc[i].dur; }
    return null;
  }

  /* ---------- تخطيط النص (يمين لشمال) ---------- */
  var layoutCache = {};
  function clearCache() { layoutCache = {}; bgCache = {}; }
  function layout(ctx, text) {
    var key = text; if (layoutCache[key]) return layoutCache[key];
    var words = text.trim().split(/\s+/).filter(Boolean), size = 92, res;
    for (; size >= 44; size -= 4) {
      ctx.font = '700 ' + size + 'px ' + FONT;
      var sp = ctx.measureText(' ').width || size * 0.25, lines = [], cur = null;
      words.forEach(function (w) {
        var ww = ctx.measureText(w).width;
        if (!cur) { cur = { words: [{ w: w, width: ww }], width: ww }; }
        else if (cur.width + sp + ww <= 840) { cur.words.push({ w: w, width: ww }); cur.width += sp + ww; }
        else { lines.push(cur); cur = { words: [{ w: w, width: ww }], width: ww }; }
      });
      if (cur) lines.push(cur);
      res = { size: size, sp: sp, lines: lines, lineH: size * 1.62 };
      if (lines.length <= 6 && lines.length * res.lineH < 1100) break;
    }
    layoutCache[key] = res; return res;
  }

  /* ---------- الخلفية ---------- */
  var bgCache = {};
  function bgFor(name) {
    if (bgCache[name]) return bgCache[name];
    var pal = PALETTES[name] || PALETTES['هادئ'];
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, pal.bg1); gr.addColorStop(1, pal.bg2); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    bgCache[name] = c; return c;
  }
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function blobs(ctx, pal, t) {
    var defs = [[0.15, 0.2, 0.0, 520, pal.accent, .26], [0.85, 0.5, 2.1, 420, '#ffffff', .12], [0.4, 0.85, 4.2, 480, pal.accent, .18]];
    defs.forEach(function (d) {
      var x = W * d[0] + 150 * Math.sin(t * .35 + d[2]), y = H * d[1] + 210 * Math.cos(t * .28 + d[2]), r = d[3];
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA(d[4].length === 7 ? d[4] : '#ffffff', d[5])); g.addColorStop(1, hexA(d[4].length === 7 ? d[4] : '#ffffff', 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }

  /* ---------- زخارف ---------- */
  function deco(ctx, sc, lt, dur, fade, pal, y0) {
    ctx.save();
    if (sc.deco === 'bar') {
      var bw = 260 * ease.out(lt / 0.7);
      ctx.globalAlpha = fade; ctx.fillStyle = pal.accent;
      rr(ctx, W / 2 - bw / 2, y0 - 100, bw, 10, 5); ctx.fill();
    } else if (sc.deco === 'ring') {
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 6;
      for (var k = 0; k < 2; k++) {
        var p = ((lt * 0.35 + k * 0.5) % 1);
        ctx.globalAlpha = fade * 0.35 * (1 - p); ctx.beginPath(); ctx.arc(W / 2, H / 2, 300 + p * 520, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (sc.deco === 'dots') {
      var r = rnd(hash(sc.id)); ctx.fillStyle = pal.accent;
      for (var d = 0; d < 16; d++) {
        var x = r() * W, y0d = r() * H, sp = 20 + r() * 50, rad = 4 + r() * 9;
        var y = ((y0d - lt * sp) % H + H) % H;
        ctx.globalAlpha = fade * (0.15 + r() * 0.3); ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  /* ---------- مشهد واحد ---------- */
  function drawScene(ctx, sc, lt, dur, pal) {
    var L = layout(ctx, sc.text), n = L.lines.length, blockH = n * L.lineH, y0 = (H - blockH) / 2 - 30;
    var fade = Math.min(ease.out(lt / 0.35), clamp((dur - lt) / 0.35));
    var A = root.Art, top = sc.top || '', hasTop = !!top && !(top === 'counter' && A.parseNum(sc.counter) === null);
    if (hasTop) y0 += 190;
    var mi = sc.media && E.media[sc.media];
    ctx.save();
    if (mi) A.media(ctx, mi, lt, dur, pal, fade);
    if (sc.backdrop && sc.backdrop !== 'none') A.backdrop(ctx, sc, lt, dur, pal, fade);
    if (hasTop) {
      var ay = Math.max(380, y0 - 210), kind = top.split(':')[0], arg = top.split(':')[1];
      if (kind === 'icon') A.icon(ctx, arg, W / 2, ay, 240, pal, lt, fade);
      else if (kind === 'char') A.character(ctx, arg, W / 2, ay, 420, pal, lt, fade);
      else if (kind === 'counter') A.counter(ctx, sc.counter, W / 2, ay, 330, pal, lt, fade, FONT);
    }
    if (sc.zoom) { var z = 1 + 0.06 * (lt / dur); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
    if (!hasTop) deco(ctx, sc, lt, dur, fade, pal, y0);
    ctx.font = '700 ' + L.size + 'px ' + FONT; ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (sc.anim === 'wipe') {
      var wp = ease.inout((lt - 0.2) / 0.95);
      ctx.beginPath(); ctx.rect(W - wp * W, 0, wp * W, H); ctx.clip();
    }
    if (sc.anim === 'pop') {
      var pp = ease.back((lt - 0.15) / 0.7), s = 0.7 + 0.3 * pp;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
    }
    var k = 0;
    L.lines.forEach(function (ln, li) {
      var xr = W / 2 + ln.width / 2, y = y0 + li * L.lineH + L.lineH / 2;
      ln.words.forEach(function (wd) {
        var p = 1, ox = 0, oy = 0;
        if (sc.anim === 'rise') { p = ease.out((lt - 0.2 - li * 0.25) / 0.6); oy = (1 - p) * 70; }
        else if (sc.anim === 'words') { p = ease.out((lt - 0.2 - k * 0.16) / 0.45); oy = (1 - p) * 40; }
        else if (sc.anim === 'slide') { p = ease.out((lt - 0.15 - k * 0.12) / 0.5); ox = (1 - p) * 140; }
        else if (sc.anim === 'pop') { p = clamp((lt - 0.15) / 0.35); }
        else { p = 1; }
        if (p > 0) {
          var a = p * fade;
          ctx.globalAlpha = a * 0.28; ctx.fillStyle = '#000'; ctx.fillText(wd.w, xr + ox + 3, y + oy + 4);
          ctx.globalAlpha = a; ctx.fillStyle = pal.text; ctx.fillText(wd.w, xr + ox, y + oy);
        }
        xr -= wd.width + L.sp; k++;
      });
    });
    ctx.restore();
  }

  /* ---------- لحظة كاملة ---------- */
  function draw(ctx, p, t) {
    var pal = PALETTES[p.palette] || PALETTES['هادئ'], T = total(p);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.drawImage(bgFor(p.palette), 0, 0); blobs(ctx, pal, t);
    var at = sceneAt(p, Math.min(t, Math.max(0, T - 1e-6)));
    if (root.Art) root.Art.syncVideos(E.media, at && at.s.media, at ? at.lt : 0);
    if (at && t < T + 1e-9) drawScene(ctx, at.s, at.lt, at.s.dur, pal);
    // شريط التقدّم (يمين لشمال)
    var pr = T > 0 ? clamp(t / T) : 0;
    ctx.globalAlpha = .22; ctx.fillStyle = pal.text; rr(ctx, 90, 110, W - 180, 8, 4); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = pal.accent; var bw = (W - 180) * pr; if (bw > 1) { rr(ctx, W - 90 - bw, 110, bw, 8, 4); ctx.fill(); }
    if (p.brand) {
      ctx.font = '500 40px ' + FONT; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = .9 * ease.out(t / 1); ctx.fillStyle = pal.accent; ctx.fillText(p.brand, W / 2, H - 150);
    }
    ctx.restore();
  }

  /* ---------- فحص الجودة ---------- */
  function qc(p, audioDur) {
    var out = [], T = total(p);
    if (!p.scenes.length) out.push({ level: 'error', msg: 'مفيش مشاهد. اكتبي السكربت واضغطي «اعمل المشاهد».' });
    p.scenes.forEach(function (s, i) {
      var n = i + 1;
      if (!s.text || !s.text.trim()) out.push({ level: 'error', msg: 'المشهد ' + n + ' فاضي.' });
      if (!(s.dur >= 1 && s.dur <= 30)) out.push({ level: 'error', msg: 'مدة المشهد ' + n + ' لازم تبقى بين ١ و٣٠ ثانية.' });
      if (s.media && !E.media[s.media]) out.push({ level: 'warn', msg: 'المشهد ' + n + ' صورته/فيديوه مش موجود دلوقتي (يمكن اتمسح من المتصفح). ارفعيه تاني من «الشكل والصوت».' });
      if (s.top === 'counter' && root.Art && root.Art.parseNum(s.counter) === null) out.push({ level: 'warn', msg: 'المشهد ' + n + ' عدّاده من غير رقم صحيح، فمش هيظهر.' });
      if (!ANIMS[s.anim]) out.push({ level: 'error', msg: 'المشهد ' + n + ' حركته مش معروفة.' });
      if (wordCount(s.text) > 22) out.push({ level: 'warn', msg: 'المشهد ' + n + ' فيه كلام كتير، الأفضل تقسميه.' });
    });
    if (T > 90) out.push({ level: 'warn', msg: 'الريل أطول من ٩٠ ثانية.' });
    if (audioDur) {
      if (audioDur > T + 0.5) out.push({ level: 'warn', msg: 'الصوت (' + audioDur.toFixed(1) + ' ث) أطول من الفيديو (' + T.toFixed(1) + ' ث). هيتقطع. استخدمي «ظبّطي على الصوت».' });
      if (audioDur < T - 1.5) out.push({ level: 'warn', msg: 'الصوت أقصر من الفيديو بحوالي ' + (T - audioDur).toFixed(1) + ' ث.' });
    }
    if (root.document && root.document.fonts && !root.document.fonts.check('700 40px ' + FONT)) out.push({ level: 'error', msg: 'الخط العربي لسه ما اتحمّلش.' });
    return out;
  }

  var E = {};
  root.Engine = E; E.media = {};
  Object.assign(E, { W: W, H: H, PALETTES: PALETTES, ANIMS: ANIMS, DECOS: DECOS, FONT: FONT, draw: draw, total: total, sceneAt: sceneAt, splitScript: splitScript, importProject: importProject, newScene: newScene, newProject: newProject, autoDur: autoDur, wordCount: wordCount, qc: qc, clearCache: clearCache, uid: uid });
})(typeof window !== 'undefined' ? window : globalThis);
