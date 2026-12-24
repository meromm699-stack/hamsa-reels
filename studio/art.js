/* رسومات بالكود: خلفيات متحركة، أيقونات، شخصية بسيطة، عدّاد، وصور/فيديوهات من عندك. */
(function (root) {
  'use strict';
  var W = 1080, H = 1920, TAU = Math.PI * 2;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  var ease = {
    out: function (x) { x = clamp(x); return 1 - Math.pow(1 - x, 3); },
    back: function (x) { x = clamp(x); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
    inout: function (x) { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  };
  function hash(str) { var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function hexA(hex, a) { var n = parseInt(String(hex).slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

  var BACKDROPS = { none: 'بدون', night: 'ليل وقمر ونجوم', lanterns: 'فوانيس طايرة', clouds: 'سحاب', waves: 'أمواج', garden: 'نبات بيكبر' };
  var ICONS = { heart: 'قلب', star: 'نجمة', moon: 'هلال', book: 'كتاب', bulb: 'فكرة', check: 'علامة صح', leaf: 'ورقة شجر', drop: 'نقطة ميّة' };
  var POSES = { stand: 'واقفة', walk: 'ماشية', sit: 'قاعدة', raise: 'رافعة إيدها', heart: 'إيدها على قلبها' };

  /* ---------- خلفيات ---------- */
  function night(ctx, sc, lt, dur, pal, fade) {
    var r = rnd(hash(sc.id)), i;
    for (i = 0; i < 70; i++) {
      var x = r() * W, y = r() * H * 0.62, s = 1.5 + r() * 3.5, sp = 0.8 + r() * 2.2, ph = r() * 6;
      ctx.globalAlpha = fade * (0.25 + 0.65 * Math.abs(Math.sin(lt * sp + ph)));
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    }
    var mx = W * 0.74, my = 470 - lt * 7, R = 120;
    var g = ctx.createRadialGradient(mx, my, R * .6, mx, my, R * 3.2);
    g.addColorStop(0, hexA(pal.accent, .30)); g.addColorStop(1, hexA(pal.accent, 0));
    ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.fillRect(mx - R * 3.2, my - R * 3.2, R * 6.4, R * 6.4);
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(mx, my, R, 0, TAU); ctx.moveTo(mx + R * .5 + R * .86, my - R * .12);
    ctx.arc(mx + R * .5, my - R * .12, R * .86, 0, TAU); ctx.fill('evenodd');
    for (i = 0; i < 2; i++) {
      ctx.globalAlpha = fade * (0.35 + i * 0.25); ctx.fillStyle = i ? '#04130f' : '#0a2a22';
      ctx.beginPath(); ctx.moveTo(0, H);
      for (var xx = 0; xx <= W; xx += 30) ctx.lineTo(xx, H - 260 + i * 90 - 70 * Math.sin(xx / 210 + i * 2) - 40 * Math.sin(xx / 97 + i));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
  }
  function lanterns(ctx, sc, lt, dur, pal, fade) {
    var r = rnd(hash(sc.id));
    for (var i = 0; i < 8; i++) {
      var x0 = 80 + r() * (W - 160), sp = 55 + r() * 70, off = r() * 900, sz = 34 + r() * 30, ph = r() * 6;
      var y = H + 120 - ((lt * sp + off) % (H + 320)), x = x0 + 30 * Math.sin(lt * .9 + ph);
      var g = ctx.createRadialGradient(x, y, 0, x, y, sz * 3.4);
      g.addColorStop(0, hexA(pal.accent, .5)); g.addColorStop(1, hexA(pal.accent, 0));
      ctx.globalAlpha = fade * 0.85; ctx.fillStyle = g; ctx.fillRect(x - sz * 3.4, y - sz * 3.4, sz * 6.8, sz * 6.8);
      ctx.globalAlpha = fade * 0.95; ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.moveTo(x - sz * .55, y - sz * .8); ctx.lineTo(x + sz * .55, y - sz * .8); ctx.lineTo(x + sz * .8, y + sz * .8); ctx.lineTo(x - sz * .8, y + sz * .8); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = fade * .6; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - sz * .5, y - sz * .95, sz, sz * .16); ctx.fillRect(x - sz * .7, y + sz * .8, sz * 1.4, sz * .16);
    }
  }
  function clouds(ctx, sc, lt, dur, pal, fade) {
    var r = rnd(hash(sc.id));
    for (var i = 0; i < 6; i++) {
      var y = 200 + r() * 1100, s = 0.8 + r() * 1.1, sp = 14 + r() * 26, off = r() * (W + 600);
      var x = ((lt * sp + off) % (W + 600)) - 300;
      ctx.globalAlpha = fade * (0.10 + r() * 0.10); ctx.fillStyle = '#ffffff'; ctx.beginPath();
      [[0, 0, 70], [70, -26, 86], [150, 0, 74], [-62, 14, 54], [208, 12, 52]].forEach(function (c) { ctx.moveTo(x + (c[0] + c[2]) * s, y + c[1] * s); ctx.arc(x + c[0] * s, y + c[1] * s, c[2] * s, 0, TAU); });
      ctx.fill('nonzero');
    }
  }
  function waves(ctx, sc, lt, dur, pal, fade) {
    for (var i = 0; i < 4; i++) {
      var base = H * 0.76 + i * 80, amp = 26 + i * 9, k = 160 + i * 50, sp = 0.7 + i * 0.25;
      ctx.globalAlpha = fade * (0.10 + i * 0.06); ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (var x = 0; x <= W; x += 24) ctx.lineTo(x, base + amp * Math.sin(x / k + lt * sp + i * 1.7) + amp * .4 * Math.sin(x / (k * .45) - lt * sp * 1.3));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
  }
  function garden(ctx, sc, lt, dur, pal, fade) {
    var r = rnd(hash(sc.id)), g = ease.inout(lt / Math.max(2, dur * .8));
    for (var i = 0; i < 7; i++) {
      var x = 90 + (i + r() * .5) * (W - 180) / 7, hh = (230 + r() * 330) * g, sw = 22 * Math.sin(lt * .8 + i);
      ctx.globalAlpha = fade * .8; ctx.strokeStyle = pal.accent; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, H + 10); ctx.quadraticCurveTo(x + sw * .3, H - hh * .5, x + sw, H - hh); ctx.stroke();
      for (var k = 1; k <= 4; k++) {
        var f = k / 5; if (g < f * .9) continue;
        var px = x + sw * f * f, py = H - hh * f, side = k % 2 ? 1 : -1, ls = Math.min(1, (g - f * .9) * 6);
        ctx.globalAlpha = fade * .7; ctx.fillStyle = pal.accent; ctx.save(); ctx.translate(px, py); ctx.rotate(side * .8 + sw * .004);
        ctx.beginPath(); ctx.ellipse(side * 34 * ls, 0, 36 * ls, 15 * ls, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      if (g > .92) {
        var fl = ease.back((g - .92) * 12), fx = x + sw, fy = H - hh;
        ctx.globalAlpha = fade * .9; ctx.fillStyle = '#fff1d0';
        for (var p = 0; p < 6; p++) { ctx.beginPath(); ctx.ellipse(fx + Math.cos(p * TAU / 6) * 22 * fl, fy + Math.sin(p * TAU / 6) * 22 * fl, 17 * fl, 11 * fl, p * TAU / 6, 0, TAU); ctx.fill(); }
        ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(fx, fy, 11 * fl, 0, TAU); ctx.fill();
      }
    }
  }
  var BD = { night: night, lanterns: lanterns, clouds: clouds, waves: waves, garden: garden };
  function backdrop(ctx, sc, lt, dur, pal, fade) {
    var f = BD[sc.backdrop]; if (!f) return;
    ctx.save(); ctx.lineCap = 'round'; f(ctx, sc, lt, dur, pal, fade); ctx.restore();
  }

  /* ---------- أيقونات ---------- */
  function icon(ctx, key, cx, cy, s, pal, lt, fade) {
    var p = ease.back((lt - 0.1) / 0.7), sc = Math.max(0.001, p), bob = 8 * Math.sin(lt * 2);
    ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(sc, sc);
    var g = ctx.createRadialGradient(0, 0, s * .2, 0, 0, s * 1.1);
    g.addColorStop(0, hexA(pal.accent, .30)); g.addColorStop(1, hexA(pal.accent, 0));
    ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.fillRect(-s * 1.1, -s * 1.1, s * 2.2, s * 2.2);
    ctx.fillStyle = pal.accent; ctx.strokeStyle = pal.accent; ctx.lineWidth = s * .09; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var u = s / 2;
    ctx.beginPath();
    if (key === 'heart') {
      ctx.moveTo(0, u * .85); ctx.bezierCurveTo(-u * 1.5, -u * .1, -u * .8, -u * 1.1, 0, -u * .35);
      ctx.bezierCurveTo(u * .8, -u * 1.1, u * 1.5, -u * .1, 0, u * .85); ctx.fill();
    } else if (key === 'star') {
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? u * .42 : u; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    } else if (key === 'moon') {
      ctx.arc(0, 0, u * .85, 0, TAU); ctx.moveTo(u * .45 + u * .7, -u * .1); ctx.arc(u * .45, -u * .1, u * .7, 0, TAU); ctx.fill('evenodd');
    } else if (key === 'book') {
      ctx.moveTo(0, -u * .55); ctx.quadraticCurveTo(-u * .6, -u * .8, -u * 1.05, -u * .55); ctx.lineTo(-u * 1.05, u * .6); ctx.quadraticCurveTo(-u * .6, u * .35, 0, u * .6);
      ctx.quadraticCurveTo(u * .6, u * .35, u * 1.05, u * .6); ctx.lineTo(u * 1.05, -u * .55); ctx.quadraticCurveTo(u * .6, -u * .8, 0, -u * .55); ctx.fill();
      ctx.globalAlpha = fade; ctx.strokeStyle = pal.bg1 || '#000'; ctx.lineWidth = s * .04; ctx.beginPath(); ctx.moveTo(0, -u * .5); ctx.lineTo(0, u * .55); ctx.stroke();
    } else if (key === 'bulb') {
      ctx.arc(0, -u * .2, u * .62, 0, TAU); ctx.fill();
      ctx.fillRect(-u * .26, u * .38, u * .52, u * .16); ctx.fillRect(-u * .2, u * .6, u * .4, u * .13);
      for (var k = 0; k < 5; k++) { var an = -Math.PI + (k + .5) * Math.PI / 5 - 0.0; ctx.beginPath(); ctx.moveTo(Math.cos(an) * u * .85, -u * .2 + Math.sin(an) * u * .85); ctx.lineTo(Math.cos(an) * u * 1.12, -u * .2 + Math.sin(an) * u * 1.12); ctx.stroke(); }
    } else if (key === 'check') {
      ctx.arc(0, 0, u * .95, 0, TAU); ctx.stroke();
      var cp = ease.out((lt - .35) / .5); ctx.beginPath(); ctx.moveTo(-u * .42, 0);
      var a1 = clamp(cp * 2), a2 = clamp(cp * 2 - 1);
      ctx.lineTo(-u * .42 + u * .27 * a1, u * .3 * a1 - 0 * 0); if (a2 > 0) ctx.lineTo(-u * .15 + u * .6 * a2, u * .3 - u * .6 * a2); ctx.stroke();
    } else if (key === 'leaf') {
      ctx.moveTo(-u * .8, u * .8); ctx.bezierCurveTo(-u * 1.0, -u * .4, 0, -u * 1.0, u * .9, -u * .8); ctx.bezierCurveTo(u * 1.0, u * .1, u * .1, u * 1.0, -u * .8, u * .8); ctx.fill();
      ctx.strokeStyle = pal.bg1 || '#000'; ctx.lineWidth = s * .035; ctx.beginPath(); ctx.moveTo(-u * .75, u * .75); ctx.lineTo(u * .45, -u * .45); ctx.stroke();
    } else if (key === 'drop') {
      ctx.moveTo(0, -u * .95); ctx.bezierCurveTo(u * .15, -u * .5, u * .8, u * .05, u * .8, u * .38); ctx.arc(0, u * .38, u * .8, 0, Math.PI); ctx.bezierCurveTo(-u * .8, u * .05, -u * .15, -u * .5, 0, -u * .95); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- شخصية بسيطة (من غير ملامح) ---------- */
  function limb(ctx, x, y, a1, a2, l1, l2) {
    var mx = x + Math.cos(a1) * l1, my = y + Math.sin(a1) * l1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(mx, my); ctx.lineTo(mx + Math.cos(a2) * l2, my + Math.sin(a2) * l2); ctx.stroke();
  }
  function character(ctx, pose, cx, cy, s, pal, lt, fade) {
    var k = s / 420, enter = ease.out((lt - 0.1) / 0.6), bob = Math.sin(lt * 2.1) * 4;
    var PI = Math.PI, walk = Math.sin(lt * 4.2);
    ctx.save(); ctx.translate(cx, cy + s / 2); ctx.scale(k, k * (1 + 0.012 * Math.sin(lt * 2.1)));
    ctx.globalAlpha = fade * enter; ctx.translate(0, (1 - enter) * 40);
    var g = ctx.createRadialGradient(0, -190, 20, 0, -190, 300);
    g.addColorStop(0, hexA(pal.accent, .22)); g.addColorStop(1, hexA(pal.accent, 0)); ctx.fillStyle = g; ctx.fillRect(-320, -500, 640, 640);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, 6, 110, 16, 0, 0, TAU); ctx.fill();
    var body = pal.text; ctx.strokeStyle = body; ctx.fillStyle = body; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var hipY = pose === 'sit' ? -50 : -150, sh = pose === 'sit' ? -190 : -290;
    ctx.lineWidth = 28;
    if (pose === 'sit') {
      ctx.beginPath(); ctx.ellipse(0, -28, 105, 30, 0, 0, TAU); ctx.fill();
    } else {
      var sw = pose === 'walk' ? walk * 0.5 : 0;
      limb(ctx, -20, hipY, PI / 2 + sw, PI / 2 - sw * .3, 78, 72); limb(ctx, 20, hipY, PI / 2 - sw, PI / 2 + sw * .3, 78, 72);
    }
    ctx.beginPath(); var bx = -46, bw = 92, bh = hipY - sh + 30; ctx.moveTo(bx + 30, sh + bob * .3); ctx.arcTo(bx + bw, sh + bob * .3, bx + bw, sh + bh, 30); ctx.arcTo(bx + bw, sh + bh, bx, sh + bh, 30);
    ctx.arcTo(bx, sh + bh, bx, sh, 30); ctx.arcTo(bx, sh + bob * .3, bx + bw, sh + bob * .3, 30); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 22;
    var lift = 0.5 + 0.5 * Math.sin(lt * 1.6);
    if (pose === 'raise') { limb(ctx, -44, sh + 14, -PI / 2 - .45 - .15 * lift, -PI / 2 - .1, 74, 70); limb(ctx, 44, sh + 14, -PI / 2 + .45 + .15 * lift, -PI / 2 + .1, 74, 70); }
    else if (pose === 'heart') { limb(ctx, -44, sh + 14, PI / 2 - .55, -.75, 70, 62); limb(ctx, 44, sh + 14, PI / 2 + .55, PI + .75, 70, 62); }
    else if (pose === 'walk') { limb(ctx, -44, sh + 14, PI / 2 - walk * .5, PI / 2 - walk * .3, 72, 66); limb(ctx, 44, sh + 14, PI / 2 + walk * .5, PI / 2 + walk * .3, 72, 66); }
    else if (pose === 'sit') { limb(ctx, -44, sh + 14, PI / 2 + .25, PI / 2 + .85, 70, 62); limb(ctx, 44, sh + 14, PI / 2 - .25, PI / 2 - .85, 70, 62); }
    else { limb(ctx, -44, sh + 14, PI / 2 + .12, PI / 2 + .05, 74, 66); limb(ctx, 44, sh + 14, PI / 2 - .12, PI / 2 - .05, 74, 66); }
    if (pose === 'heart') {
      var hb = 1 + 0.12 * Math.sin(lt * 5); ctx.save(); ctx.translate(0, sh + 78); ctx.scale(hb, hb); ctx.fillStyle = pal.accent; ctx.beginPath();
      ctx.moveTo(0, 22); ctx.bezierCurveTo(-40, -4, -22, -30, 0, -12); ctx.bezierCurveTo(22, -30, 40, -4, 0, 22); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, sh - 56 + bob, 44, 0, TAU); ctx.fill();
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(-34, sh - 8 + bob); ctx.quadraticCurveTo(0, sh + 14 + bob, 34, sh - 8 + bob); ctx.stroke();
    ctx.restore();
  }

  /* ---------- عدّاد ---------- */
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function parseNum(str) {
    var s = String(str || '').replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); }).replace(/[٫]/g, '.').replace(/[^0-9.]/g, '');
    var n = parseFloat(s); return isFinite(n) ? n : null;
  }
  function toAr(n, dec) { return n.toFixed(dec).replace(/[0-9]/g, function (d) { return AR[+d]; }).replace('.', '٫'); }
  function counter(ctx, str, cx, cy, s, pal, lt, fade, font) {
    var n = parseNum(str); if (n === null) return;
    var dec = String(str).match(/[.٫](\d+)/) ? Math.min(2, RegExp.$1.length) : 0, pr = ease.out((lt - 0.15) / 1.5);
    ctx.save(); ctx.globalAlpha = fade;
    ctx.strokeStyle = hexA(pal.accent, .25); ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, s * .62, 0, TAU); ctx.stroke();
    ctx.strokeStyle = pal.accent; ctx.beginPath(); ctx.arc(cx, cy, s * .62, -Math.PI / 2, -Math.PI / 2 + TAU * pr); ctx.stroke();
    ctx.font = '700 ' + Math.round(s * .5) + 'px ' + font; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = pal.text;
    ctx.fillText(toAr(n * pr, dec), cx, cy + s * .02); ctx.restore();
  }

  /* ---------- صور وفيديوهات من عندك ---------- */
  function media(ctx, item, lt, dur, pal, fade) {
    if (!item || !item.el) return false;
    var el = item.el, w = item.type === 'video' ? el.videoWidth : el.naturalWidth, h = item.type === 'video' ? el.videoHeight : el.naturalHeight;
    if (!w || !h || (item.type === 'video' && el.readyState < 1)) return false;
    var zoom = 1.06 + 0.1 * (lt / Math.max(1, dur)), sc = Math.max(W / w, H / h) * zoom;
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.drawImage(el, -w / 2, -h / 2); ctx.restore();
    ctx.save(); ctx.globalAlpha = fade * .5; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.restore();
    return true;
  }
  function syncVideos(items, activeId, lt) {
    Object.keys(items).forEach(function (id) {
      var it = items[id]; if (!it || it.type !== 'video' || !it.el) return; var v = it.el;
      try {
        if (id === activeId) {
          var d = v.duration || 0, target = d ? lt % d : 0;
          if (d && Math.abs(v.currentTime - target) > 0.6) v.currentTime = target;
          if (v.paused) v.play().catch(function () { });
        } else if (!v.paused) v.pause();
      } catch (e) { }
    });
  }

  root.Art = { BACKDROPS: BACKDROPS, ICONS: ICONS, POSES: POSES, backdrop: backdrop, icon: icon, character: character, counter: counter, media: media, syncVideos: syncVideos, parseNum: parseNum };
})(window);
