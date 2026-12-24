(function () {
  'use strict';
  var E = window.Engine, $ = function (id) { return document.getElementById(id); };
  var KEY = 'hr_studio_v1', VKEY = 'hr_studio_versions_v1';
  var cv = $('cv'), ctx = cv.getContext('2d');
  var proj, hist = [], hi = -1, audio = null, t = 0, playing = false, t0 = 0, tBase = 0, recording = false, selId = null, deb = null;

  var mediaErr = [];
  /* ---------- تخزين الملفات (صور/فيديو/صوت) في المتصفح عشان ترجع بعد إعادة التحميل ---------- */
  var dbp = null;
  function dbOpen() {
    if (dbp) return dbp;
    dbp = new Promise(function (res) {
      try {
        var r = indexedDB.open('hr_studio_files', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('files', { keyPath: 'id' }); };
        r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; r.onblocked = function () { res(null); };
      } catch (e) { res(null); }
    });
    return dbp;
  }
  function dbTx(mode, fn) {
    return dbOpen().then(function (db) {
      if (!db) return { ok: false };
      return new Promise(function (res) {
        try { var tx = db.transaction('files', mode), out = fn(tx.objectStore('files')); tx.oncomplete = function () { res({ ok: true, v: out && out.result }); }; tx.onerror = tx.onabort = function () { res({ ok: false }); }; }
        catch (e) { res({ ok: false }); }
      });
    });
  }
  function savedFileFailed(name) { $('mediaInfo').textContent += ' ⚠ مقدرتش أحفظ «' + name + '» في المتصفح (المساحة أو إعدادات الخصوصية)، فهتحتاجي ترفعيه تاني بعد إغلاق الصفحة.'; }
  function makeMedia(blob, name, id, done) {
    var isV = /^video\//.test(blob.type), isI = /^image\//.test(blob.type), url = URL.createObjectURL(blob), el;
    if (!isV && !isI) { URL.revokeObjectURL(url); done(false); return; }
    el = isV ? document.createElement('video') : new Image();
    if (isV) { el.addEventListener('seeked', function () { if (!playing && !recording) drawNow(); }); el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto'; el.addEventListener('loadeddata', ok, { once: true }); }
    else { el.addEventListener('load', ok, { once: true }); }
    el.addEventListener('error', function () { URL.revokeObjectURL(url); done(false); }, { once: true });
    function ok() { E.media[id] = { el: el, type: isV ? 'video' : 'image', name: name, url: url }; done(true); }
    el.src = url;
  }
  function useAudio(blob, name, afterOk) {
    if (audio) { try { audio.el.pause(); URL.revokeObjectURL(audio.url); } catch (e) { } audio = null; }
    var url = URL.createObjectURL(blob), el = new Audio(); el.preload = 'auto'; el.src = url;
    $('audioInfo').textContent = 'بحمّل الصوت...';
    el.addEventListener('loadedmetadata', function () {
      if (!isFinite(el.duration)) { $('audioInfo').textContent = 'مش قادرة أقرا مدة الصوت. جرّبي ملف تاني.'; return; }
      audio = { el: el, url: url, dur: el.duration, name: name };
      $('audioInfo').textContent = name + ' · ' + el.duration.toFixed(1) + ' ثانية. (محفوظ في المتصفح ويرجع لوحده.)';
      renderTimeline(); renderQC(); if (afterOk) afterOk();
    });
    el.addEventListener('error', function () { $('audioInfo').textContent = 'الملف ده مش مدعوم في المتصفح.'; });
  }
  function restoreFiles() {
    return dbTx('readonly', function (st) { return st.getAll(); }).then(function (r) {
      var recs = (r.ok && r.v) || []; if (!recs.length) return;
      return Promise.all(recs.map(function (rec) {
        if (rec.kind === 'audio') return new Promise(function (res) { useAudio(rec.blob, rec.name, res); setTimeout(res, 4000); });
        return new Promise(function (res) { makeMedia(rec.blob, rec.name, rec.id, res); });
      })).then(function () { var n = Object.keys(E.media).length; if (n) $('mediaInfo').textContent = n + ' ملف راجع من المتصفح.'; });
    });
  }
  function fmt(s) { s = Math.max(0, s); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- حفظ وتراجع ---------- */
  function load() {
    try { var s = localStorage.getItem(KEY); if (s) { var p = JSON.parse(s); if (p && p.scenes) return p; } } catch (e) { }
    return E.newProject();
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(proj)); $('saved').textContent = 'اتحفظ ✓'; } catch (e) { $('saved').textContent = 'مش قادرة تحفظ'; } }
  function snap() { var s = JSON.stringify(proj); if (hist[hi] === s) return; hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 100) hist.shift(); hi = hist.length - 1; updUndo(); }
  function commit() { snap(); persist(); }
  function commitSoon() { clearTimeout(deb); $('saved').textContent = '...'; deb = setTimeout(commit, 400); }
  function updUndo() { $('undo').disabled = hi <= 0; $('redo').disabled = hi >= hist.length - 1; }
  function undo() { flush(); if (hi > 0) { hi--; proj = JSON.parse(hist[hi]); persist(); updUndo(); renderAll(); } }
  function redo() { flush(); if (hi < hist.length - 1) { hi++; proj = JSON.parse(hist[hi]); persist(); updUndo(); renderAll(); } }
  function flush() { if (deb) { clearTimeout(deb); deb = null; commit(); } }
  function versions() { try { return JSON.parse(localStorage.getItem(VKEY) || '[]'); } catch (e) { return []; } }
  function saveVersion() {
    flush(); var v = versions(); v.unshift({ at: Date.now(), p: JSON.stringify(proj) }); v = v.slice(0, 10);
    try { localStorage.setItem(VKEY, JSON.stringify(v)); } catch (e) { }
    renderVersions();
  }
  function renderVersions() {
    var v = versions(), ul = $('versions'); ul.innerHTML = '';
    if (!v.length) { ul.innerHTML = '<li class="hint">مفيش نسخ محفوظة.</li>'; return; }
    v.forEach(function (x, i) {
      var d = new Date(x.at), n = (JSON.parse(x.p).scenes || []).length;
      var li = document.createElement('li');
      li.innerHTML = '<span>' + d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + ' · ' + n + ' مشهد</span><button class="sm" data-v="' + i + '">استرجاع</button>';
      ul.appendChild(li);
    });
  }

  /* ---------- الرسم والتشغيل ---------- */
  function total() { return E.total(proj); }
  function drawNow() { E.draw(ctx, proj, t); var T = total(); $('tm').textContent = fmt(t) + ' / ' + fmt(T); $('scrub').value = T ? Math.round(1000 * Math.min(1, t / T)) : 0; markSel(); }
  function loop() {
    if (!playing) return;
    t = tBase + (performance.now() - t0) / 1000;
    if (t >= total()) { t = total(); stop(); drawNow(); return; }
    drawNow(); requestAnimationFrame(loop);
  }
  function play() {
    if (recording) return; var T = total(); if (!T) return;
    if (t >= T - 0.05) t = 0;
    tBase = t; t0 = performance.now(); playing = true; $('play').textContent = '❚❚';
    if (audio) { try { audio.el.currentTime = t; audio.el.play(); } catch (e) { } }
    requestAnimationFrame(loop);
  }
  function stop() { playing = false; $('play').textContent = '▶'; if (audio) { try { audio.el.pause(); } catch (e) { } } }
  function seek(x) { t = x; if (playing) { tBase = t; t0 = performance.now(); if (audio) audio.el.currentTime = t; } drawNow(); }

  /* ---------- الواجهة ---------- */
  function renderTimeline() {
    var T = total() || 1, h = '<div class="trk">';
    proj.scenes.forEach(function (s, i) { h += '<button class="blk" data-i="' + i + '" data-id="' + s.id + '" style="flex:' + s.dur + ' 1 0">' + (i + 1) + '</button>'; });
    h += '</div>';
    if (audio) h += '<div class="aud" style="width:' + Math.min(100, audio.dur / T * 100).toFixed(1) + '%;margin-right:0"></div>';
    $('tl').innerHTML = h; markSel();
  }
  function markSel() {
    var at = E.sceneAt(proj, Math.min(t, Math.max(0, total() - 1e-6)));
    var id = at ? at.s.id : null;
    document.querySelectorAll('.blk').forEach(function (b) { b.classList.toggle('on', b.dataset.id === id); });
  }
  function opts(map, cur) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); }
  function topOpts(cur) {
    var h = '<option value="">بدون</option><optgroup label="أيقونة">';
    Object.keys(window.Art.ICONS).forEach(function (k) { h += '<option value="icon:' + k + '"' + (cur === 'icon:' + k ? ' selected' : '') + '>' + esc(window.Art.ICONS[k]) + '</option>'; });
    h += '</optgroup><optgroup label="شخصية">';
    Object.keys(window.Art.POSES).forEach(function (k) { h += '<option value="char:' + k + '"' + (cur === 'char:' + k ? ' selected' : '') + '>' + esc(window.Art.POSES[k]) + '</option>'; });
    return h + '</optgroup><option value="counter"' + (cur === 'counter' ? ' selected' : '') + '>عدّاد أرقام</option>';
  }
  function mediaOpts(cur) {
    var h = '<option value="">بدون</option>';
    Object.keys(E.media).forEach(function (id) { h += '<option value="' + id + '"' + (cur === id ? ' selected' : '') + '>' + esc((E.media[id].type === 'video' ? '🎞 ' : '🖼 ') + E.media[id].name) + '</option>'; });
    if (cur && !E.media[cur]) h += '<option value="' + esc(cur) + '" selected>(ملف مش موجود، ارفعيه تاني)</option>';
    return h;
  }
  function renderScenes() {
    var box = $('scenes'); box.innerHTML = '';
    if (!proj.scenes.length) { box.innerHTML = '<p class="hint">لسه مفيش مشاهد. اكتبي السكربت في الخطوة ١ أو ضيفي مشهد.</p>'; return; }
    proj.scenes.forEach(function (s, i) {
      var d = document.createElement('div'); d.className = 'card'; d.dataset.id = s.id;
      d.innerHTML =
        '<strong>مشهد ' + (i + 1) + '</strong>' +
        '<textarea data-f="text" aria-label="نص المشهد ' + (i + 1) + '">' + esc(s.text) + '</textarea>' +
        '<div class="row">' +
        '<div><label>المدة (ث)</label><input type="number" step="0.1" min="1" max="30" data-f="dur" value="' + s.dur + '"></div>' +
        '<div><label>الحركة</label><select data-f="anim">' + opts(E.ANIMS, s.anim) + '</select></div>' +
        '<div><label>الزخرفة</label><select data-f="deco">' + opts(E.DECOS, s.deco) + '</select></div>' +
        '</div><div class="row">' +
        '<div><label>الخلفية المتحركة</label><select data-f="backdrop">' + opts(window.Art.BACKDROPS, s.backdrop || 'none') + '</select></div>' +
        '<div><label>رسمة فوق الكلام</label><select data-f="top">' + topOpts(s.top || '') + '</select></div>' +
        '</div><div class="row">' +
        '<div><label>رقم العدّاد</label><input data-f="counter" inputmode="decimal" maxlength="9" value="' + esc(s.counter || '') + '" placeholder="مثال: ٣٠"></div>' +
        '<div><label>صورة أو فيديو منك</label><select data-f="media">' + mediaOpts(s.media || '') + '</select></div>' +
        '</div><div class="row">' +
        '<label class="chk"><input type="checkbox" data-f="zoom"' + (s.zoom ? ' checked' : '') + '> تقريب بطيء</label>' +
        '<button class="sm" data-a="shuffle">غيّري الشكل</button>' +
        '<button class="sm" data-a="up">↑</button><button class="sm" data-a="down">↓</button>' +
        '<button class="sm" data-a="dup">نسخ</button><button class="sm del" data-a="del">حذف</button>' +
        '</div>';
      box.appendChild(d);
    });
  }
  function renderQC() {
    var items = E.qc(proj, audio && audio.dur), ul = $('qc'); ul.innerHTML = '';
    if (!items.length) items = [{ level: 'ok', msg: 'كل حاجة تمام. الريل جاهز للتسجيل.' }];
    items.forEach(function (x) { var li = document.createElement('li'); li.className = x.level; li.textContent = x.msg; ul.appendChild(li); });
    $('rec').disabled = recording || items.some(function (x) { return x.level === 'error'; });
  }
  function renderAll() {
    $('pname').value = proj.name; $('brand').value = proj.brand || ''; $('palette').value = proj.palette;
    renderScenes(); renderTimeline(); renderQC(); renderVersions(); drawNow();
  }
  function changed(structural) { commitSoon(); if (structural) { renderScenes(); } renderTimeline(); renderQC(); drawNow(); }

  function findScene(id) { for (var i = 0; i < proj.scenes.length; i++) if (proj.scenes[i].id === id) return i; return -1; }

  /* ---------- أحداث ---------- */
  function bind() {
    $('pname').addEventListener('input', function () { proj.name = this.value; commitSoon(); });
    $('brand').addEventListener('input', function () { proj.brand = this.value; commitSoon(); drawNow(); });
    $('palette').addEventListener('change', function () { proj.palette = this.value; commit(); drawNow(); });
    $('undo').onclick = undo; $('redo').onclick = redo;
    $('play').onclick = function () { playing ? stop() : play(); };
    $('scrub').addEventListener('input', function () { seek(this.value / 1000 * total()); });
    $('tl').addEventListener('click', function (e) {
      var b = e.target.closest('.blk'); if (!b) return; var acc = 0, i = +b.dataset.i;
      for (var k = 0; k < i; k++) acc += proj.scenes[k].dur; seek(acc + 0.01);
    });
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.onclick = function () {
        document.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        ['script', 'scenes', 'style', 'export'].forEach(function (n) { $('p-' + n).hidden = n !== b.dataset.tab; });
        if (b.dataset.tab === 'export') renderQC();
      };
    });
    $('gen').onclick = function () {
      var txt = $('script').value.trim(); if (!txt) { alert('اكتبي السكربت الأول.'); return; }
      if (proj.scenes.length && !confirm('ده هيستبدل المشاهد الحالية. هحفظ نسخة منها الأول. نكمل؟')) return;
      if (proj.scenes.length) saveVersion();
      proj.scenes = E.splitScript(txt); t = 0; commit(); renderAll();
      document.querySelector('[data-tab=scenes]').click();
    };
    $('addScene').onclick = function () { proj.scenes.push(E.newScene('مشهد جديد', proj.scenes.length)); commit(); renderAll(); };
    var sc = $('scenes');
    sc.addEventListener('input', function (e) {
      var f = e.target.dataset.f; if (!f) return; var card = e.target.closest('.card'), i = findScene(card.dataset.id); if (i < 0) return;
      var s = proj.scenes[i];
      if (f === 'text') { s.text = e.target.value; }
      else if (f === 'dur') { var v = parseFloat(e.target.value); if (v >= 1 && v <= 30) s.dur = Math.round(v * 10) / 10; }
      else if (f === 'zoom') { s.zoom = e.target.checked; }
      else { s[f] = e.target.value; }
      if (f !== 'text' && f !== 'dur') { t = proj.scenes.slice(0, i).reduce(function (a, x) { return a + x.dur; }, 0) + 0.9; }
      changed(false);
    });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var card = b.closest('.card'), i = findScene(card.dataset.id), a = b.dataset.a;
      if (a === 'del') { if (!confirm('تمسحي المشهد ده؟')) return; proj.scenes.splice(i, 1); }
      else if (a === 'dup') { var c = JSON.parse(JSON.stringify(proj.scenes[i])); c.id = E.uid(); proj.scenes.splice(i + 1, 0, c); }
      else if (a === 'up' && i > 0) { var x = proj.scenes.splice(i, 1)[0]; proj.scenes.splice(i - 1, 0, x); }
      else if (a === 'down' && i < proj.scenes.length - 1) { var y = proj.scenes.splice(i, 1)[0]; proj.scenes.splice(i + 1, 0, y); }
      else if (a === 'shuffle') {
        var s = proj.scenes[i], an = Object.keys(E.ANIMS).filter(function (k) { return k !== s.anim; }), de = Object.keys(E.DECOS).filter(function (k) { return k !== s.deco; });
        s.anim = an[Math.floor(Math.random() * an.length)]; s.deco = de[Math.floor(Math.random() * de.length)];
        t = proj.scenes.slice(0, i).reduce(function (q, z) { return q + z.dur; }, 0) + 0.9;
      }
      commit(); renderAll();
    });
    $('media').addEventListener('change', function () {
      var files = Array.prototype.slice.call(this.files || []), box = this, info = $('mediaInfo'), pending = files.length, bad = [], notSaved = [];
      if (!pending) return; info.textContent = 'بحمّل الملفات...';
      files.forEach(function (f) {
        var id = 'm' + E.uid();
        makeMedia(f, f.name, id, function (ok) {
          if (!ok) { bad.push(f.name); fin(); return; }
          dbTx('readwrite', function (st) { return st.put({ id: id, kind: 'media', name: f.name, blob: f }); }).then(function (r) { if (!r.ok) notSaved.push(f.name); fin(); });
        });
      });
      function fin() {
        if (--pending) return;
        info.textContent = Object.keys(E.media).length + ' ملف جاهز.' + (bad.length ? ' ما اتحمّلش: ' + bad.join('، ') + ' (النوع مش مدعوم في المتصفح).' : '');
        notSaved.forEach(savedFileFailed); box.value = ''; renderScenes(); renderQC(); drawNow();
      }
    });
    $('clearFiles').onclick = function () {
      if (!confirm('تمسحي كل الصور والفيديوهات والصوت المحفوظة في المتصفح؟')) return;
      dbTx('readwrite', function (st) { return st.clear(); }).then(function () {
        Object.keys(E.media).forEach(function (k) { try { URL.revokeObjectURL(E.media[k].url); } catch (e) { } delete E.media[k]; });
        if (audio) { try { audio.el.pause(); URL.revokeObjectURL(audio.url); } catch (e) { } audio = null; }
        $('mediaInfo').textContent = 'مفيش ملفات.'; $('audioInfo').textContent = 'مفيش صوت.'; renderScenes(); renderTimeline(); renderQC(); drawNow();
      });
    };
    $('audio').addEventListener('change', function () {
      var f = this.files[0]; if (!f) return;
      useAudio(f, f.name, function () {
        dbTx('readwrite', function (st) { return st.put({ id: 'audio', kind: 'audio', name: f.name, blob: f }); }).then(function (r) { if (!r.ok) $('audioInfo').textContent += ' ⚠ مقدرتش أحفظه في المتصفح، فهترفعيه تاني بعد إغلاق الصفحة.'; });
      });
    });
    $('fit').onclick = function () {
      if (!audio) { alert('ارفعي الصوت الأول.'); return; }
      var T = total(), words = proj.scenes.map(function (s) { return Math.max(1, E.wordCount(s.text)); }), W = words.reduce(function (a, b) { return a + b; }, 0);
      if (!proj.scenes.length) return;
      var usable = audio.dur + 0.3;
      proj.scenes.forEach(function (s, i) { s.dur = Math.max(1, Math.round(usable * words[i] / W * 10) / 10); });
      commit(); renderAll();
      $('audioInfo').textContent += ' اتوزّعت المشاهد حسب عدد الكلمات (توزيع تقريبي، مش مزامنة كلمة بكلمة).';
    };
    $('saveVer').onclick = saveVersion;
    $('versions').addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return; var v = versions()[+b.dataset.v]; if (!v) return;
      if (!confirm('هسترجع النسخة دي وهتبدّل الشغل الحالي. نكمل؟')) return;
      proj = JSON.parse(v.p); commit(); renderAll();
    });
    $('rec').onclick = record;
    document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } });
  }

  /* ---------- التسجيل الحقيقي ---------- */
  function pickMime() {
    /* MP4 بس لو H.264 مضمون (مقبول في إنستجرام وتيك توك). غير كده WebM بوضوح. */
    var c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    for (var i = 0; i < c.length; i++) { if (window.MediaRecorder && MediaRecorder.isTypeSupported(c[i])) return c[i]; }
    return '';
  }
  function record() {
    flush(); stop();
    if (!window.MediaRecorder || !cv.captureStream) { $('recStatus').textContent = 'المتصفح ده مش بيدعم تسجيل الفيديو. جرّبي Chrome.'; return; }
    if (E.qc(proj, audio && audio.dur).some(function (x) { return x.level === 'error'; })) { renderQC(); return; }
    var mime = pickMime(), T = total(), ac = null, el = null, stream = cv.captureStream(30), chunks = [];
    if (audio) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        el = new Audio(); el.src = audio.url; el.preload = 'auto';
        var src = ac.createMediaElementSource(el), dest = ac.createMediaStreamDestination(); src.connect(dest);
        dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
        if (ac.state === 'suspended') ac.resume();
      } catch (e) { ac = null; el = null; $('recStatus').textContent = 'تحذير: الصوت ما اتضافش (' + e.message + ').'; }
    }
    var mr; try { mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : { videoBitsPerSecond: 6000000 }); }
    catch (e) { $('recStatus').textContent = 'مقدرتش أبدأ التسجيل: ' + e.message; return; }
    recording = true; $('rec').disabled = true; $('result').innerHTML = '';
    mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
    mr.onstop = function () {
      recording = false; if (el) { el.pause(); } if (ac) { try { ac.close(); } catch (e) { } }
      var type = (mr.mimeType || mime || 'video/webm').split(';')[0], ext = type.indexOf('mp4') > -1 ? 'mp4' : 'webm';
      var blob = new Blob(chunks, { type: type }), url = URL.createObjectURL(blob);
      $('recStatus').textContent = 'خلص التسجيل. الحجم ' + (blob.size / 1048576).toFixed(1) + ' ميجا' + (ext === 'webm' ? ' (الصيغة WebM لأن المتصفح مش بيسجّل MP4؛ بعض المواقع مش بتقبلها)' : '') + '.';
      $('result').innerHTML = '<video controls playsinline src="' + url + '"></video><br><a id="dl" download="' + esc((proj.name || 'reel').replace(/[\\/:*?"<>|]/g, '_')) + '.' + ext + '" href="' + url + '">نزّلي الفيديو (' + ext + ')</a>';
      renderQC(); t = 0; drawNow();
    };
    mr.onerror = function (ev) { $('recStatus').textContent = 'حصل خطأ في التسجيل.'; };
    var start = performance.now(), endAt = T + 0.4;
    mr.start(250);
    if (el) { el.currentTime = 0; el.play().catch(function () { $('recStatus').textContent = 'المتصفح منع تشغيل الصوت أثناء التسجيل.'; }); }
    (function tick() {
      var s = (performance.now() - start) / 1000; t = Math.min(s, T);
      E.draw(ctx, proj, s); $('tm').textContent = fmt(Math.min(s, T)) + ' / ' + fmt(T); $('scrub').value = Math.round(1000 * Math.min(1, s / T)); markSel();
      $('recStatus').textContent = 'بسجّل... ' + Math.min(100, Math.round(s / endAt * 100)) + '٪';
      if (s < endAt) requestAnimationFrame(tick); else { try { mr.stop(); } catch (e) { } }
    })();
  }

  /* ---------- بداية ---------- */
  function b64urlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '=';
    var bin = atob(str), bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function importFromHash() {
    var m = location.hash.match(/^#p=([A-Za-z0-9_\-]+)$/); if (!m) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    if (m[1].length > 60000) { alert('الرابط ده طويل أوي ومش هقدر أفتحه.'); return false; }
    var np; try { np = E.importProject(JSON.parse(b64urlDecode(m[1]))); } catch (e) { np = null; }
    if (!np) { alert('الرابط ده مش مظبوط أو ناقص، فمش هقدر أفتح منه ريل.'); return false; }
    if (proj.scenes.length && !confirm('الرابط ده فيه ريل جاهز (' + np.scenes.length + ' مشاهد). أستبدل بيه المشروع اللي قدامك؟ هحفظ الحالي في «نسخ محفوظة» الأول.')) return false;
    if (proj.scenes.length) saveVersion();
    proj = np; t = 0; commit(); return true;
  }
  function init() {
    var sel = $('palette'); Object.keys(E.PALETTES).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = k; sel.appendChild(o); });
    proj = load(); snap(); bind(); importFromHash(); renderAll();
    $('script').value = proj.scenes.map(function (s) { return s.text; }).join('\n');
    var ready = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 80px Tajawal'), document.fonts.load('500 40px Tajawal')]) : Promise.resolve();
    ready.then(function () { return restoreFiles(); }).then(function () { E.clearCache(); renderScenes(); drawNow(); renderQC(); window.__studioReady = true; }).catch(function () { window.__studioReady = true; });
    window.addEventListener('hashchange', function () { if (importFromHash()) { renderAll(); $('script').value = proj.scenes.map(function (x) { return x.text; }).join('\n'); } });
    window.__studio = { project: function () { return proj; }, total: total, seekTo: function (x) { stop(); seek(x); }, refresh: function () { renderScenes(); renderQC(); drawNow(); } };
  }
  init();
})();
