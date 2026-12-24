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

from PIL import Image, ImageDraw
PHOTO = os.path.join(OUT, "photo.png"); CLIP = os.path.join(OUT, "clip.webm")
_im = Image.new("RGB", (1600, 1000)); _d = ImageDraw.Draw(_im)
for _y in range(1000): _d.line([(0, _y), (1600, _y)], fill=(30 + _y // 8, 120, 200 - _y // 10))
_im.save(PHOTO)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=24:duration=4", "-c:v", "libvpx", "-b:v", "600k", CLIP], check=True)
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

    # الرسم: خلفيات وأيقونات وشخصية وعدّاد وصور وفيديو
    def frame(tm):
        pg.evaluate(f"window.__studio.seekTo({tm})"); pg.wait_for_timeout(450)
        return pg.evaluate("document.getElementById('cv').toDataURL('image/png')")
    def setsc(i, **kw):
        pg.evaluate("([i,kw])=>{Object.assign(window.__studio.project().scenes[i],kw);window.__studio.refresh()}", [i, kw])
    check("المشاهد الجديدة ليها خلفية متحركة", pg.evaluate("window.__studio.project().scenes.every(s=>s.backdrop&&s.backdrop!=='none')"))
    setsc(0, backdrop="none", top="", media="", dur=5)
    base = frame(2.5)
    for bd in ["night", "lanterns", "clouds", "waves", "garden"]:
        setsc(0, backdrop=bd); check("خلفية " + bd + " بتتحرك وبتغيّر الصورة", frame(2.5) != base and frame(2.5) != frame(3.5))
    setsc(0, backdrop="none")
    for top in ["icon:heart", "icon:star", "icon:moon", "icon:book", "icon:bulb", "icon:check", "icon:leaf", "icon:drop", "char:stand", "char:walk", "char:sit", "char:raise", "char:heart"]:
        setsc(0, top=top); check("رسمة " + top + " بتظهر", frame(2.5) != base)
    setsc(0, top="counter", counter="٣٠"); c1 = frame(0.6); c2 = frame(3.0)
    check("العدّاد بيعدّ", c1 != c2 and c2 != base)
    setsc(0, top="counter", counter="abc"); check("عدّاد من غير رقم مش بيرسم حاجة ويطلع تحذير", frame(2.5) == base and any("عدّاده" in x for x in pg.locator("#qc li").all_inner_texts()))
    setsc(0, top="")
    # ملفات منك
    pg.click("[data-tab=style]"); pg.set_input_files("#media", [PHOTO, CLIP])
    pg.wait_for_function("document.getElementById('mediaInfo').textContent.includes('2 ملف')", timeout=10000)
    ids = pg.evaluate("Object.keys(Engine.media).map(k=>[k,Engine.media[k].type])")
    img = [k for k, t in ids if t == "image"][0]; vid = [k for k, t in ids if t == "video"][0]
    check("رفع صورة وفيديو", len(ids) == 2)
    setsc(0, media=img); fi = frame(2.5); check("الصورة بتظهر في المشهد", fi != base)
    px = pg.evaluate("(()=>{const c=document.getElementById('cv').getContext('2d');return Array.from(c.getImageData(540,120,1,1).data)})()")
    check("لون الصورة ظاهر فعلًا (أزرق السما)", px[2] > px[0] + 40, px)
    setsc(0, media=vid); v1 = frame(1.0); v2 = frame(3.0)
    check("الفيديو بيتحرك بين لحظتين", v1 != v2)
    setsc(0, media="ملف-مش-موجود"); check("ملف مفقود: تحذير مش خطأ", any("مش موجود" in x for x in pg.locator("#qc li").all_inner_texts()) and not pg.is_disabled("#rec"))
    setsc(0, media=vid, top="char:walk", backdrop="night")
    pg.click("[data-tab=scenes]")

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
    mid = pg.evaluate("window.__studio.project().scenes[0].media")
    check("الصورة والفيديو رجعوا بعد إعادة التحميل", pg.evaluate("Object.keys(Engine.media).length") == 2 and pg.evaluate("(id)=>!!Engine.media[id]", mid), pg.inner_text("#mediaInfo")[:50])
    check("الصوت رجع بعد إعادة التحميل", "vo.wav" in pg.inner_text("#audioInfo"), pg.inner_text("#audioInfo")[:40])
    check("مفيش تحذير ملفات ناقصة بعد الرجوع", not any("مش موجود" in x for x in pg.locator("#qc li").all_inner_texts()))
    pg.evaluate("window.__studio.seekTo(1.0)"); pg.wait_for_timeout(500)
    check("الفيديو ظاهر بعد الرجوع", pg.evaluate("document.getElementById('cv').toDataURL('image/png')") != base)
    pg.click("[data-tab=style]"); pg.click("#clearFiles"); pg.wait_for_timeout(500)
    check("زرار المسح بيشيل الملفات", pg.evaluate("Object.keys(Engine.media).length") == 0 and "مفيش صوت" in pg.inner_text("#audioInfo"))
    pg.reload(); pg.wait_for_function("window.__studioReady===true")
    check("بعد المسح ما بترجعش بعد إعادة التحميل", pg.evaluate("Object.keys(Engine.media).length") == 0)
    # فتح الاستوديو من رابط فيه السكربت (زي اللي هيطلّعه n8n)
    import json as _j, base64 as _b
    def link(obj): return URL + "#p=" + _b.urlsafe_b64encode(_j.dumps(obj, ensure_ascii=False).encode("utf-8")).decode().rstrip("=")
    good = {"name": "ريل من وصف", "palette": "ليلي", "brand": "همسة", "scenes": [
        {"text": "تعبانة ومش عارفة تكمّلي؟", "backdrop": "night", "top": "char:stand"},
        {"text": "كفاية خطوة صغيرة.", "backdrop": "clouds", "top": "icon:leaf", "dur": 4},
        {"text": "٣٠ يوم", "backdrop": "waves", "top": "counter", "counter": "٣٠"}]}
    pg.goto(link(good)); pg.wait_for_function("window.__studioReady===true")
    P = pg.evaluate("window.__studio.project()")
    check("الرابط فتح ريل جاهز", len(P["scenes"]) == 3 and P["name"] == "ريل من وصف" and P["palette"] == "ليلي" and P["scenes"][0]["top"] == "char:stand" and P["scenes"][2]["counter"] == "٣٠", [x["backdrop"] for x in P["scenes"]])
    check("الاستيراد بيمسح الرابط من العنوان", "#p=" not in pg.evaluate("location.href"))
    check("السكربت اتملا في تبويب ١", "كفاية خطوة صغيرة" in pg.input_value("#script"))
    check("النسخة القديمة اتحفظت قبل الاستبدال", pg.evaluate("JSON.parse(localStorage.getItem('hr_studio_versions_v1')||'[]').length") >= 1)
    evil = {"name": "<img src=x onerror=alert(1)>", "palette": "مش موجودة", "scenes": [
        {"text": "<script>alert(1)</script> نص", "backdrop": "../../x", "top": "icon:../../x", "dur": 99999, "anim": "evil"},
        {"text": "", "top": "char:stand"}, {"text": "مشهد تاني", "top": "counter", "counter": "abc"}, "ليس-كائن", None]}
    pg.goto(link(evil)); pg.wait_for_function("window.__studioReady===true")
    P = pg.evaluate("window.__studio.project()")
    sc0 = P["scenes"][0]
    check("المدخلات الغريبة اتنقّت", len(P["scenes"]) == 2 and sc0["backdrop"] in ("night", "clouds", "lanterns", "waves", "garden") and sc0["top"] == "" and 1 <= sc0["dur"] <= 30 and sc0["anim"] != "evil" and P["palette"] == "هادئ" and P["scenes"][1]["top"] == "", sc0)
    check("مفيش كود اتنفّذ", pg.evaluate("document.querySelectorAll('img[src=x]').length") == 0)
    before = pg.evaluate("JSON.stringify(window.__studio.project())")
    pg.goto(URL + "#p=!!!مش-base64"); pg.wait_for_function("window.__studioReady===true")
    check("رابط بايظ مش بيبوّظ المشروع", pg.evaluate("JSON.stringify(window.__studio.project())") == before)
    pg.goto(link({"scenes": []})); pg.wait_for_function("window.__studioReady===true")
    check("رابط من غير مشاهد مش بيمسح حاجة", pg.evaluate("JSON.stringify(window.__studio.project())") == before)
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
    vals = [x.split(',')[0] for x in dur]
    last = max(float(x) for x in vals if x.replace('.', '', 1).isdigit())
    check("طول الفيديو قريب من المتوقع", abs(last - (T2 + 0.4)) < 0.9, f"{last:.1f} ث مقابل {T2+0.4:.1f}")

print("\nالمخرجات في:", OUT)
sys.exit(1 if fails else 0)
