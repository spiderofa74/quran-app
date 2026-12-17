const API="https://api.mp3quran.net/v4";
const QURAN_INDEX_API="https://api.quran.com/api/v4";
const $=s=>document.querySelector(s);
const state={surahs:[],currentSurah:null,recitations:[],divisions:{juz:[],hizb:[],rub:[]},bookmarks:JSON.parse(localStorage.getItem("quran-bookmarks")||"[]"),last:JSON.parse(localStorage.getItem("quran-last")||"null")};
async function api(path){const r=await fetch(API+path,{headers:{Accept:"application/json"}});if(!r.ok)throw new Error("تعذر تحميل البيانات ("+r.status+")");return r.json()}
async function indexApi(path){const r=await fetch(QURAN_INDEX_API+path,{headers:{Accept:"application/json"}});if(!r.ok)throw new Error("تعذر تحميل فهرس التقسيم ("+r.status+")");return r.json()}
function setStatus(message,error=false){const el=$("#status");el.textContent=message;el.classList.toggle("error",error)}
function safeText(value){return String(value??"")}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderSurahs(){
  const q=$("#searchInput").value.trim().toLocaleLowerCase("ar");
  const rows=state.surahs.filter(s=>safeText(s.name).toLocaleLowerCase("ar").includes(q)||String(s.number).includes(q));
  $("#surahCount").textContent=state.surahs.length?state.surahs.length+" سورة":"—";
  $("#surahList").innerHTML=rows.map(s=>'<button class="surah-item" data-surah="'+s.number+'"><span class="surah-number">'+s.number+'</span><span class="surah-name">'+escapeHtml(s.name)+'<span class="surah-detail">'+(s.revelation==="makki"?"مكية":"مدنية")+" · "+(s.ayah_count||"")+" آية</span></span><span aria-hidden="true">‹</span></button>").join("")||'<p class="muted">لا توجد نتائج مطابقة.</p>';
  $("#surahList").querySelectorAll("[data-surah]").forEach(button=>button.addEventListener("click",()=>openSurah(Number(button.dataset.surah))));
}
function textAyahs(data){const root=data?.data??data;const rows=root?.ayahs??root?.text?.ayahs??[];if(!Array.isArray(rows))return[];return rows.map(row=>{if(Array.isArray(row)&&Array.isArray(row[1]))return {number:row[0],text:row[1].map(w=>Array.isArray(w)?w[1]:String(w)).join(" ")};if(Array.isArray(row))return {number:row[0],text:row.slice(1).join(" ")};return {number:row.number,text:row.text??row.uthmani??""}}).filter(x=>x.text)}
async function openSurah(n,targetAyah=1){
  const s=state.surahs.find(x=>x.number===n);if(!s)return;
  $("#reader").classList.remove("hidden");$("#readerTitle").textContent=s.name;$("#readerMeta").textContent=(s.revelation==="makki"?"مكية":"مدنية")+" · "+s.ayah_count+" آية";
  $("#ayahText").innerHTML='<p class="muted">جارٍ تحميل نص السورة…</p>';state.currentSurah=n;state.last={number:n,name:s.name,ayah:targetAyah};
  localStorage.setItem("quran-last",JSON.stringify(state.last));updateContinue();$("#reader").scrollIntoView({behavior:"smooth",block:"start"});
  try{
    const data=await api("/surahs/"+n+"/text?coordinates=hafs");const ayahs=textAyahs(data);
    if(!ayahs.length)throw new Error("لم يصل نص السورة بالتنسيق المتوقع");
    $("#ayahText").innerHTML=ayahs.map((a,i)=>'<span class="ayah" id="ayah-'+(i+1)+'">'+escapeHtml(a.text)+' <span class="ayah-marker">'+(a.number??i+1)+'</span> </span>').join("");
    $("#saveBookmark").textContent=state.bookmarks.some(b=>b.number===n)?"★ محفوظ":"☆ حفظ الموضع";
    requestAnimationFrame(()=>{const target=$("#ayah-"+Math.max(1,Math.min(targetAyah,ayahs.length)));if(target){target.classList.add("ayah-target");target.scrollIntoView({behavior:"smooth",block:"center"});}});
  }catch(e){$("#ayahText").innerHTML='<p class="muted">تعذر تحميل النص الآن. تحقق من الاتصال ثم أعد المحاولة.</p>';setStatus(e.message,true)}
}
function updateContinue(){if(!state.last)return;$("#continueTitle").textContent=state.last.name;$("#continueHint").textContent="آخر موضع قراءة: الآية "+(state.last.ayah||1);$("#continueButton").disabled=false}
function divisionStart(item){
  const mapping=item?.verse_mapping??item?.verseMapping;
  if(!mapping||typeof mapping!=="object")return null;
  const first=Object.entries(mapping).sort((a,b)=>Number(a[0])-Number(b[0]))[0];
  if(!first)return null;
  const start=String(first[1]).split("-")[0].trim();const surah=Number(first[0]);const ayah=Number(start);
  return Number.isInteger(surah)&&surah>=1&&surah<=114&&Number.isInteger(ayah)&&ayah>=1?{surah,ayah}:null;
}
async function loadDivision(kind,path,expected,collectionName,label){
  const select=$("#"+kind+"Select");
  try{
    const data=await indexApi(path);const rows=data[collectionName]||data.data||[];
    const normalized=rows.map((item,i)=>{const start=divisionStart(item);const number=Number(item[kind+"_number"]??item.number??item.id??i+1);return start?{number,start,label:label+" "+number}:null}).filter(Boolean).sort((a,b)=>a.number-b.number);
    if(normalized.length!==expected||normalized.some((item,i)=>item.number!==i+1))throw new Error("بيانات الفهرس غير مكتملة أو ترتيبها غير صحيح");
    state.divisions[kind]=normalized;
    select.innerHTML='<option value="">اختر '+label+'</option>'+normalized.map(item=>'<option value="'+item.number+'">'+label+" "+item.number+" — "+item.start.surah+":"+item.start.ayah+"</option>").join("");
    select.disabled=false;return true;
  }catch(error){select.innerHTML='<option value="">الفهرس غير متاح حاليًا</option>';select.disabled=true;console.warn("Division index "+kind,error);return false}
}
async function loadDivisionIndexes(){
  const results=await Promise.all([
    loadDivision("juz","/juzs",30,"juzs","الجزء"),
    loadDivision("hizb","/hizbs",60,"hizbs","الحزب"),
    loadDivision("rub","/rub_el_hizbs",240,"rub_el_hizbs","ربع الحزب")
  ]);
  const ready=results.filter(Boolean).length;
  $("#divisionStatus").textContent=ready===3?"تم تحميل 30 جزءًا و60 حزبًا و240 ربع حزب من فهرس Quran.com.": "تعذر تحميل بعض بيانات التقسيم من المصدر؛ لن نعرض مواضع غير مؤكدة. تحقق من الاتصال وأعد المحاولة لاحقًا.";
}
function openDivision(kind,value){
  const item=state.divisions[kind].find(x=>x.number===Number(value));if(!item)return;
  const select=$("#surahList");select.scrollIntoView({behavior:"smooth",block:"start"});
  openSurah(item.start.surah,item.start.ayah);
}
async function loadSurahs(){
  try{
    const d=await api("/surahs?all=true");state.surahs=d.data||[];
    if(state.surahs.length!==114||state.surahs.some((s,i)=>s.number!==i+1))throw new Error("فشل التحقق من قائمة السور: العدد أو الترتيب غير مطابق.");
    renderSurahs();setStatus("تم تحميل السور الـ114 والتحقق من ترتيبها. اختر سورة لبدء القراءة.");
    const sel=$("#audioSurahSelect");sel.innerHTML='<option value="">اختر السورة</option>'+state.surahs.map(s=>'<option value="'+s.number+'">'+s.number+" - "+escapeHtml(s.name)+"</option>").join("");
  }catch(e){setStatus(e.message||"تعذر الاتصال ببيانات السور. تحقق من الإنترنت وحاول مجددًا.",true);$("#surahList").innerHTML='<p class="muted">لم نتمكن من تحميل قائمة موثوقة حاليًا.</p>'}
}
async function loadReciters(){
  try{
    const [egypt,saudi]=await Promise.all([api("/reciters?country=EG&all=true"),api("/reciters?country=SA&all=true")]);
    const eg=egypt.data||[],sa=saudi.data||[];const options=rows=>rows.map(r=>'<option value="'+escapeHtml(r.code)+'">'+escapeHtml(r.name)+'</option>').join("");
    $("#reciterSelect").innerHTML='<option value="">اختر القارئ</option><optgroup label="قراء مصر">'+options(eg)+'</optgroup><optgroup label="قراء المملكة العربية السعودية">'+options(sa)+'</optgroup>';
    if(!eg.length&&!sa.length)throw new Error("لم تتوفر أسماء قراء من مصر أو السعودية في الفهرس حاليًا.");
  }catch(e){$("#reciterSelect").innerHTML='<option value="">تعذر تحميل القراء</option>';$("#audioStatus").textContent=e.message||"تعذر تحميل قائمة القراء؛ يمكنك إعادة المحاولة."}
}
async function loadRecitations(code){
  const sel=$("#recitationSelect");sel.disabled=true;sel.innerHTML='<option value="">جارٍ التحميل…</option>';
  try{const d=await api("/recitations?reciter="+encodeURIComponent(code)+"&all=true");state.recitations=d.data||[];
    sel.innerHTML='<option value="">اختر الرواية أو التلاوة</option>'+state.recitations.map(r=>'<option value="'+escapeHtml(r.code)+'">'+escapeHtml((r.riwayahs||[]).map(x=>x.name||x.code).join("، ")||r.style||r.code)+" · "+escapeHtml(r.style||"")+"</option>").join("");sel.disabled=false;
  }catch(e){sel.innerHTML='<option value="">تعذر تحميل الروايات</option>';$("#audioStatus").textContent=e.message}
}
async function playSelected(){
  const code=$("#recitationSelect").value,n=Number($("#audioSurahSelect").value);if(!code||!n){$("#audioStatus").textContent="اختر القارئ والرواية والسورة أولًا.";return}
  $("#audioStatus").textContent="جارٍ تجهيز التلاوة…";
  try{const d=await api("/recitations/"+code+"/surahs/"+n);const url=d.data?.files?.original?.url;if(!url)throw new Error("لا تتوفر هذه السورة ضمن التلاوة المختارة");const player=$("#audioPlayer");player.src=url;await player.play();$("#audioStatus").textContent="التلاوة جاهزة للتشغيل."}
  catch(e){$("#audioStatus").textContent=e.message}
}
$("#searchInput").addEventListener("input",renderSurahs);
$("#themeButton").addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("quran-theme",document.body.classList.contains("dark")?"dark":"light")});
$("#continueButton").addEventListener("click",()=>state.last&&openSurah(state.last.number,state.last.ayah||1));
$("#reciterSelect").addEventListener("change",e=>e.target.value?loadRecitations(e.target.value):($("#recitationSelect").disabled=true));
$("#recitationSelect").addEventListener("change",playSelected);
$("#audioSurahSelect").addEventListener("change",()=>{if($("#recitationSelect").value)playSelected()});
$("#saveBookmark").addEventListener("click",()=>{if(!state.currentSurah)return;const n=state.currentSurah;state.bookmarks=state.bookmarks.filter(b=>b.number!==n);state.bookmarks.push({number:n,name:state.surahs.find(s=>s.number===n)?.name});localStorage.setItem("quran-bookmarks",JSON.stringify(state.bookmarks));$("#saveBookmark").textContent="★ محفوظ"});
$("#bookmarkButton").addEventListener("click",()=>{if(!state.bookmarks.length){alert("لا توجد مواضع محفوظة بعد.");return}openSurah(state.bookmarks[state.bookmarks.length-1].number)});
$("#prevSurah").addEventListener("click",()=>state.currentSurah>1&&openSurah(state.currentSurah-1));
$("#nextSurah").addEventListener("click",()=>state.currentSurah<114&&openSurah(state.currentSurah+1));
$("#juzSelect").addEventListener("change",e=>openDivision("juz",e.target.value));
$("#hizbSelect").addEventListener("change",e=>openDivision("hizb",e.target.value));
$("#rubSelect").addEventListener("change",e=>openDivision("rub",e.target.value));
if(localStorage.getItem("quran-theme")==="dark")document.body.classList.add("dark");
updateContinue();loadSurahs();loadReciters();loadDivisionIndexes();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
