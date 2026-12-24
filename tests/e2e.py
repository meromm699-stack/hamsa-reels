#!/usr/bin/env python3
"""اختبار شامل لاستديو الريلز: مشروع ← سكربت ← مشاهد ← تعديل ← تراجع ← صوت ← تسجيل ← فحص الفيديو.
التشغيل:  python3 tests/e2e.py   (محتاج playwright و ffmpeg)
"""
import base64, http.server, json, math, os, socketserver, struct, subprocess, sys, threading, wave, tempfile
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "studio")
OUT = os.environ.get("E2E_OUT", tempfile.mkdtemp(prefix="reels_e2e_"))
os.makedirs(OUT, exist_ok=True)
fails = []


def check(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name + (" — " + str(extra) if extra else ""))
    if not cond:
        fails.append(name)


# صوت تجريبي ٦ ثواني (نغمة هادية) عشان نختبر المزامنة
wav = os.path.join(OUT, "vo.wav")
with wave.open(wav, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
    w.writeframes(b"".join(struct.pack("<h", int(6000 * math.sin(2 * math.pi * 440 * i / 22050) * (0.5 + 0.5 * math.sin(i / 3000)))) for i in range(22050 * 6)))

os.chdir(ROOT)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), Q); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{port}/index.html"

with sync_playwright() as p:
    br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = br.new_context(viewport={"width": 420, "height": 900}, accept_downloads=True)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(URL); pg.wait_for_function("window.__studioReady===true", timeout=15000)

    check("الخط العربي اتحمّل", pg.evaluate("document.fonts.check('700 40px Tajawal')"))
    pg.screenshot(path=f"{OUT}/01_start.png")

    # سكربت ← مشاهد
    pg.fill("#script", "الهدوء مش غياب الضجيج.\nهو سلام جواك وسط الزحمة.\nخدي نفس عميق، وكملي بخطوات صغيرة وثابتة، ومتستعجليش حاجة هتيجي في وقتها.")
    pg.click("#gen")
    n = pg.evaluate("window.__studio.project().scenes.length")
    check("تقسيم السكربت لمشاهد", n >= 3, f"{n} مشهد")
    check("بطاقات المشاهد ظاهرة", pg.locator("#scenes .card").count() == n)

    # تعديل + تراجع
    before = pg.evaluate("window.__studio.project().scenes[0].text")
    pg.fill("#scenes .card:nth-child(1) textarea[data-f=text]", "نص معدّل للاختبار")
    pg.wait_for_timeout(700)
    check("التعديل اتسجّل", pg.evaluate("window.__studio.project().scenes[0].text") == "نص معدّل للاختبار")
    pg.click("#undo"); pg.wait_for_timeout(200)
    check("التراجع رجّع النص", pg.evaluate("window.__studio.project().scenes[0].text") == before)
    pg.click("#redo"); pg.wait_for_timeout(200)
    check("الإعادة شغّالة", pg.evaluate("window.__studio.project().scenes[0].text") == "نص معدّل للاختبار")
    pg.click("#undo")

    # تغيير الحركة وزرار «غيّري الشكل»
    pg.select_option("#scenes .card:nth-child(2) select[data-f=anim]", "words")
    check("تغيير الحركة", pg.evaluate("window.__studio.project().scenes[1].anim") == "words")
    pg.click("#scenes .card:nth-child(3) [data-a=shuffle]")

    # حفظ تلقائي
    saved = pg.evaluate("JSON.parse(localStorage.getItem('hr_studio_v1')).scenes.length")
    check("الحفظ التلقائي", saved == n)

    # معاينات
    T = pg.evaluate("window.__studio.total()")
    for i, frac in enumerate([0.12, 0.45, 0.85]):
        pg.evaluate(f"(()=>{{const s=document.getElementById('scrub');s.value={int(frac*1000)};s.dispatchEvent(new Event('input'))}})()")
        pg.wait_for_timeout(150)
        pg.locator("#cv").screenshot(path=f"{OUT}/frame_{i}.png")

    # ألوان وصوت
    pg.click("[data-tab=style]")
    pg.select_option("#palette", "ليلي")
    pg.set_input_files("#audio", wav)
    pg.wait_for_function("document.getElementById('audioInfo').textContent.includes('ثانية')", timeout=10000)
    check("الصوت اتحمّل", True, pg.inner_text("#audioInfo")[:60])
    pg.click("#fit"); pg.wait_for_timeout(300)
    T2 = pg.evaluate("window.__studio.total()")
    check("المشاهد اتظبطت على طول الصوت", abs(T2 - 6.3) < 0.8, f"{T2:.1f} ث")

    # فحص الجودة
    pg.click("[data-tab=export]")
    items = pg.locator("#qc li").all_inner_texts()
    check("فحص الجودة بيطلع نتيجة", len(items) >= 1, items)
    check("زرار التسجيل متاح", not pg.is_disabled("#rec"))

    # التسجيل الحقيقي
    pg.click("#rec")
    pg.wait_for_selector("#result video", timeout=int((T2 + 25) * 1000))
    href = pg.get_attribute("#dl", "href"); fname = pg.get_attribute("#dl", "download")
    b64 = pg.evaluate("""async (u)=>{const r=await fetch(u);const b=await r.blob();return await new Promise(res=>{const f=new FileReader();f.onload=()=>res(f.result.split(',')[1]);f.readAsDataURL(b)})}""", href)
    ext = fname.rsplit(".", 1)[1]
    vid = f"{OUT}/result.{ext}"; open(vid, "wb").write(base64.b64decode(b64))
    check("الفيديو اتعمل واتنزّل", os.path.getsize(vid) > 20000, f"{os.path.getsize(vid)//1024} ك.ب ({ext})")

    # بعد إعادة التحميل المشروع يرجع
    pg.reload(); pg.wait_for_function("window.__studioReady===true")
    check("المشروع رجع بعد إعادة التحميل", pg.evaluate("window.__studio.project().scenes.length") == n)
    check("مفيش أخطاء جافاسكربت", not errs, errs[:2])
    br.close()

# فحص الملف الناتج بـ ffprobe
info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-of", "json", vid], capture_output=True, text=True).stdout or "{}")
vs = [s for s in info.get("streams", []) if s["codec_type"] == "video"]
au = [s for s in info.get("streams", []) if s["codec_type"] == "audio"]
check("فيه مسار فيديو", bool(vs))
if vs:
    check("الأبعاد ١٠٨٠×١٩٢٠", (vs[0]["width"], vs[0]["height"]) == (1080, 1920), f'{vs[0]["width"]}x{vs[0]["height"]}')
    frames = int(vs[0].get("nb_read_frames", 0))
    check("عدد الفريمات منطقي (≥ ٦ ث × ١٠)", frames >= 60, f"{frames} فريم")
check("فيه مسار صوت", bool(au))
# مدة الفيديو الفعلية بالعد من الفريمات الأخيرة
dur = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", vid], capture_output=True, text=True).stdout.split()
if dur:
    last = max(float(x) for x in dur if x.replace('.', '', 1).isdigit())
    check("طول الفيديو قريب من المتوقع", abs(last - (T2 + 0.4)) < 1.5, f"{last:.1f} ث مقابل {T2+0.4:.1f}")

print("\nالمخرجات في:", OUT)
sys.exit(1 if fails else 0)
