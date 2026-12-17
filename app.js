const API="https://api.mp3quran.net/v4";
const $=s=>document.querySelector(s);
const state={surahs:[],currentSurah:null,recitations:[],bookmarks:JSON.parse(localStorage.getItem("quran-bookmarks")||"[]"),last:JSON.parse(localStorage.getItem("quran-last")||"null")};
async function api(path){const r=await fetch(API+path,{headers:{Accept:"application/json"}});if(!r.ok)throw new Error("تعذر تحميل البيانات ("+r.status+")");return r.json()}
function setStatus(message,error=false){const el=$("#status");el.textContent=message;el.classList.toggle("error",error)}
function safeText(value){return String(value??"")}
function renderSurahs(){
  const q = $("#searchInput").value.trim().toLocaleLowerCase("ar");
  const rows = state.surahs.filter(s =>
    safeText(s.name).toLocaleLowerCase("ar").includes(q) || String(s.number).includes(q)
  );
  $("#surahCount").textContent = state.surahs.length ? state.surahs.length + " سورة" : "—";
  const html = rows.map(s => `<button class="surah-item" data-surah="${s.number}">
    <span class="surah-number">${s.number}</span>
    <span class="surah-name">${escapeHtml(s.name)}
      <span class="surah-detail">${s.revelation === "makki" ? "مكية" : "مدنية"} · ${s.ayah_count || ""} آية</span>
    </span><span aria-hidden="true">‹</span>
  </button>`).join("");
  $("#surahList").innerHTML = html || '<p class="muted">لا توجد نتائج مطابقة.</p>';
  $("#surahList").querySelectorAll("[data-surah]").forEach(button => {
    button.addEventListener("click", () => {
      openSurah(Number(button.dataset.surah));
    });
  });
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function textAyahs(data){const root=data?.data??data;const rows=root?.ayahs??root?.text?.ayahs??[];if(!Array.isArray(rows))return[];return rows.map(row=>{if(Array.isArray(row)&&Array.isArray(row[1]))return {number:row[0],text:row[1].map(w=>Array.isArray(w)?w[1]:String(w)).join(" ")};if(Array.isArray(row))return {number:row[0],text:row.slice(1).join(" ")};return {number:row.number,text:row.text??row.uthmani??""}}).filter(x=>x.text)}
async function openSurah(n){const s=state.surahs.find(x=>x.number===n);if(!s)return;$("#reader").classList.remove("hidden");$("#readerTitle").textContent=s.name;$("#readerMeta").textContent=(s.revelation==="makki"?"مكية":"مدنية")+" · "+s.ayah_count+" آية";$("#ayahText").innerHTML='<p class="muted">جارٍ تحميل نص السورة…</p>';state.currentSurah=n;state.last={number:n,name:s.name};localStorage.setItem("quran-last",JSON.stringify(state.last));updateContinue();$("#reader").scrollIntoView({behavior:"smooth",block:"start"});try{const data=await api("/surahs/"+n+"/text?coordinates=hafs");const ayahs=textAyahs(data);if(!ayahs.length)throw new Error("لم يصل نص السورة بالتنسيق المتوقع");$("#ayahText").innerHTML=ayahs.map(a=>'<span class="ayah">'+escapeHtml(a.text)+' <span class="ayah-marker">'+a.number+'</span> </span>').join("");$("#saveBookmark").textContent=state.bookmarks.some(b=>b.number===n)?"★ محفوظ":"☆ حفظ الموضع"}catch(e){$("#ayahText").innerHTML='<p class="muted">تعذر تحميل النص الآن. تحقق من الاتصال ثم أعد المحاولة.</p>';setStatus(e.message,true)}}
function updateContinue(){if(!state.last)return;$("#continueTitle").textContent=state.last.name;$("#continueHint").textContent="آخر سورة فتحتها في هذا الجهاز.";$("#continueButton").disabled=false}
async function loadSurahs(){try{const d=await api("/surahs?all=true");state.surahs=d.data||[];if(state.surahs.length!==114||state.surahs.some((s,i)=>s.number!==i+1))throw new Error("فشل التحقق من قائمة السور: العدد أو الترتيب غير مطابق.");renderSurahs();setStatus("تم تحميل السور الـ114 والتحقق من ترتيبها. اختر سورة لبدء القراءة.");const sel=$("#audioSurahSelect");sel.innerHTML='<option value="">اختر السورة</option>'+state.surahs.map(s=>'<option value="'+s.number+'">'+s.number+" - "+escapeHtml(s.name)+"</option>").join("");}catch(e){setStatus(e.message||"تعذر الاتصال ببيانات السور. تحقق من الإنترنت وحاول مجددًا.",true);$("#surahList").innerHTML='<p class="muted">لم نتمكن من تحميل قائمة موثوقة حاليًا.</p>'}}
async function loadReciters(){try{const [egypt,saudi]=await Promise.all([api("/reciters?country=EG&all=true"),api("/reciters?country=SA&all=true")]);const eg=egypt.data||[],sa=saudi.data||[];const options=(rows)=>rows.map(r=>'<option value="'+escapeHtml(r.code)+'">'+escapeHtml(r.name)+'</option>').join("");$("#reciterSelect").innerHTML='<option value="">اختر القارئ</option><optgroup label="قراء مصر">'+options(eg)+'</optgroup><optgroup label="قراء المملكة العربية السعودية">'+options(sa)+'</optgroup>';if(!eg.length&&!sa.length)throw new Error("لم تتوفر أسماء قراء من مصر أو السعودية في الفهرس حاليًا.");}catch(e){$("#reciterSelect").innerHTML='<option value="">تعذر تحميل القراء</option>';$("#audioStatus").textContent=e.message||"تعذر تحميل قائمة القراء؛ يمكنك إعادة المحاولة."}}
async function loadRecitations(code){const sel=$("#recitationSelect");sel.disabled=true;sel.innerHTML='<option value="">جارٍ التحميل…</option>';try{const d=await api("/recitations?reciter="+encodeURIComponent(code)+"&all=true");state.recitations=d.data||[];sel.innerHTML='<option value="">اختر الرواية أو التلاوة</option>'+state.recitations.map(r=>'<option value="'+escapeHtml(r.code)+'">'+escapeHtml((r.riwayahs||[]).map(x=>x.name||x.code).join("، ")||r.style||r.code)+" · "+escapeHtml(r.style||"")+'</option>').join("");sel.disabled=false;}catch(e){sel.innerHTML='<option value="">تعذر تحميل الروايات</option>';$("#audioStatus").textContent=e.message}}
async function playSelected(){const code=$("#recitationSelect").value,n=Number($("#audioSurahSelect").value);if(!code||!n){$("#audioStatus").textContent="اختر القارئ والرواية والسورة أولًا.";return}$("#audioStatus").textContent="جارٍ تجهيز التلاوة…";try{const d=await api("/recitations/"+code+"/surahs/"+n);const url=d.data?.files?.original?.url;if(!url)throw new Error("لا تتوفر هذه السورة ضمن التلاوة المختارة");const player=$("#audioPlayer");player.src=url;await player.play();$("#audioStatus").textContent="التلاوة جاهزة للتشغيل."}catch(e){$("#audioStatus").textContent=e.message}}
$("#searchInput").addEventListener("input",renderSurahs);
$("#themeButton").addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("quran-theme",document.body.classList.contains("dark")?"dark":"light")});
$("#continueButton").addEventListener("click",()=>state.last&&openSurah(state.last.number));
$("#reciterSelect").addEventListener("change",e=>e.target.value?loadRecitations(e.target.value):($("#recitationSelect").disabled=true));
$("#recitationSelect").addEventListener("change",playSelected);
$("#audioSurahSelect").addEventListener("change",()=>{if($("#recitationSelect").value)playSelected()});
$("#saveBookmark").addEventListener("click",()=>{if(!state.currentSurah)return;const n=state.currentSurah;state.bookmarks=state.bookmarks.filter(b=>b.number!==n);state.bookmarks.push({number:n,name:state.surahs.find(s=>s.number===n)?.name});localStorage.setItem("quran-bookmarks",JSON.stringify(state.bookmarks));$("#saveBookmark").textContent="★ محفوظ"});
$("#bookmarkButton").addEventListener("click",()=>{if(!state.bookmarks.length){alert("لا توجد مواضع محفوظة بعد.");return}const choice=state.bookmarks[state.bookmarks.length-1];openSurah(choice.number)});
$("#prevSurah").addEventListener("click",()=>state.currentSurah>1&&openSurah(state.currentSurah-1));
$("#nextSurah").addEventListener("click",()=>state.currentSurah<114&&openSurah(state.currentSurah+1));
if(localStorage.getItem("quran-theme")==="dark")document.body.classList.add("dark");
updateContinue();loadSurahs();loadReciters();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
