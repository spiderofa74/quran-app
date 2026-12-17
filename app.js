const API="https://api.mp3quran.net/v4";
const $=s=>document.querySelector(s);
const state={surahs:[],currentSurah:null,currentAyahs:[],recitations:[],divisions:{juz:[],hizb:[],rub:[]},bookmarks:JSON.parse(localStorage.getItem("quran-bookmarks")||"[]"),last:JSON.parse(localStorage.getItem("quran-last")||"null")};
async function api(path){const r=await fetch(API+path,{headers:{Accept:"application/json"}});if(!r.ok)throw new Error("تعذر تحميل البيانات ("+r.status+")");return r.json()}
function setStatus(message,error=false){const el=$("#status");el.textContent=message;el.classList.toggle("error",error)}
function safeText(value){return String(value??"")}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderSurahs(){
  const q=$("#searchInput").value.trim().toLocaleLowerCase("ar");
  const rows=state.surahs.filter(s=>safeText(s.name).toLocaleLowerCase("ar").includes(q)||String(s.number).includes(q));
  $("#surahCount").textContent=state.surahs.length?state.surahs.length+" سورة":"—";
  $("#surahList").innerHTML = rows.map(s => `
    <button class="surah-item" data-surah="${s.number}">
      <span class="surah-number">${s.number}</span>
      <span class="surah-name">${escapeHtml(s.name)}
        <span class="surah-detail">${s.revelation === "makki" ? "مكية" : "مدنية"} · ${s.ayah_count || ""} آية</span>
      </span>
      <span aria-hidden="true">‹</span>
    </button>
  `).join("") || '<p class="muted">لا توجد نتائج مطابقة.</p>';
  $("#surahList").querySelectorAll("[data-surah]").forEach(button=>button.addEventListener("click",()=>openSurah(Number(button.dataset.surah))));
}
function textAyahs(data){
  const root=data?.data??data;
  const rows=root?.ayahs??root?.text?.ayahs??root?.verses??[];
  if(!Array.isArray(rows))return[];
  return rows.map((row,index)=>{
    if(Array.isArray(row)&&Array.isArray(row[1]))return {number:row[0],text:row[1].map(w=>Array.isArray(w)?(w[1]||w[2]||""):(w?.rasm_uthmani||w?.rasm_imlai||w?.text||String(w))).join(" ")};
    if(Array.isArray(row))return {number:row[0],text:row.slice(1).map(w=>Array.isArray(w)?(w[1]||w[2]||""):(w?.rasm_uthmani||w?.rasm_imlai||w?.text||String(w))).join(" ")};
    const words=Array.isArray(row.words)?row.words:[];
    const wordsText=words.map(w=>Array.isArray(w)?(w[1]||w[2]||""):(w?.rasm_uthmani||w?.rasm_imlai||w?.text||"")).filter(Boolean).join(" ");
    return {number:row.number??row.ayah??row.number_in_surah??index+1,text:row.text??row.uthmani??row.rasm_uthmani??row.arabic??wordsText};
  }).filter(x=>x.text);
}
async function openSurah(n,targetAyah=1){
  const s=state.surahs.find(x=>x.number===n);if(!s)return;
  $("#reader").classList.remove("hidden");$("#readerTitle").textContent=s.name;$("#readerMeta").textContent=(s.revelation==="makki"?"مكية":"مدنية")+" · "+s.ayah_count+" آية";
  $("#ayahText").innerHTML='<p class="muted">جارٍ تحميل نص السورة…</p>';state.currentSurah=n;state.last={number:n,name:s.name,ayah:targetAyah};
  localStorage.setItem("quran-last",JSON.stringify(state.last));updateContinue();$("#reader").scrollIntoView({behavior:"smooth",block:"start"});
  try{
    const data=await api("/surahs/"+n+"/text?coordinates=hafs");const ayahs=textAyahs(data);
    if(!ayahs.length)throw new Error("لم يصل نص السورة بالتنسيق المتوقع");
    state.currentAyahs=ayahs;
    $("#ayahSearchInput").value="";$("#ayahSearchStatus").textContent="ابحث برقم الآية أو بكلمة من نصها داخل السورة الحالية.";
    $("#ayahText").innerHTML=ayahs.map((a,i)=>'<span class="ayah" id="ayah-'+(i+1)+'">'+escapeHtml(a.text)+' <span class="ayah-marker">'+(a.number??i+1)+'</span> </span>').join("");
    $("#saveBookmark").textContent=state.bookmarks.some(b=>b.number===n)?"★ محفوظ":"☆ حفظ الموضع";
    requestAnimationFrame(()=>{const target=$("#ayah-"+Math.max(1,Math.min(targetAyah,ayahs.length)));if(target){target.classList.add("ayah-target");target.scrollIntoView({behavior:"smooth",block:"center"});}});
  }catch(e){$("#ayahText").innerHTML='<p class="muted">تعذر تحميل النص الآن. تحقق من الاتصال ثم أعد المحاولة.</p>';setStatus(e.message,true)}
}
function normalizeArabic(value){
  return String(value||"").normalize("NFKD")
    .replace(/\p{M}/gu,"")
    .replace(/[\u0640\u06DD\u06DE\u06E9]/g," ")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
    .replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu," ").toLocaleLowerCase("ar").trim().replace(/\s+/g," ");
}
function searchAyah(){
  const raw=$("#ayahSearchInput").value.trim();
  if(!raw){$("#ayahSearchStatus").textContent="اكتب رقم آية أو كلمة من نص الآية.";return}
  const reference=raw.match(/^(\d{1,3})\s*[:：/]\s*(\d{1,3})$/);
  if(reference){
    const surah=Number(reference[1]),ayah=Number(reference[2]);
    if(surah<1||surah>114||ayah<1){$("#ayahSearchStatus").textContent="مرجع الآية غير صحيح.";return}
    openSurah(surah,ayah);$("#ayahSearchStatus").textContent="جارٍ الانتقال إلى الآية "+surah+":"+ayah;
    return;
  }
  if(!state.currentSurah||!state.currentAyahs.length){
    $("#ayahSearchStatus").textContent="افتح السورة أولًا للبحث داخل آياتها، أو اكتب مرجعًا مثل 2:255.";
    return;
  }
  const numeric=raw.match(/^\d+$/);
  const query=normalizeArabic(raw);
  const index=numeric?Number(raw)-1:state.currentAyahs.findIndex(a=>normalizeArabic(a.text).includes(query));
  if(index<0||index>=state.currentAyahs.length){
    $("#ayahSearchStatus").textContent="لم يتم العثور على آية مطابقة في السورة الحالية.";
    return;
  }
  const target=$("#ayah-"+(index+1));
  if(target){
    document.querySelectorAll(".ayah-target").forEach(el=>el.classList.remove("ayah-target"));
    target.classList.add("ayah-target");
    target.scrollIntoView({behavior:"smooth",block:"center"});
    $("#ayahSearchStatus").textContent="تم العثور على الآية رقم "+(index+1)+" في "+$("#readerTitle").textContent+".";
  }
}

async function loadFullQuranIndex(){
  const cacheKey="quran-search-index-v2";
  const cached=localStorage.getItem(cacheKey);
  if(cached){try{const rows=JSON.parse(cached);if(Array.isArray(rows)&&rows.length===6236&&rows.every(r=>r.normalized))return rows;}catch(_){}}
  const status=$("#globalAyahSearchStatus"),all=[];
  const concurrency=4;
  for(let start=1;start<=114;start+=concurrency){
    const batch=Array.from({length:Math.min(concurrency,115-start)},(_,i)=>start+i);
    const loaded=await Promise.all(batch.map(async n=>{
      let lastError;
      for(let attempt=0;attempt<2;attempt++){
        try{
          const data=await api("/surahs/"+n+"/text?coordinates=hafs");
          const ayahs=textAyahs(data);
          if(!ayahs.length)throw new Error("نص السورة "+n+" فارغ أو غير مفهوم.");
          return {surah:n,ayahs};
        }catch(error){lastError=error;if(attempt===0)await new Promise(resolve=>setTimeout(resolve,700));}
      }
      throw lastError;
    }));
    for(const item of loaded){
      const surah=state.surahs.find(s=>s.number===item.surah);
      for(let i=0;i<item.ayahs.length;i++){
        const a=item.ayahs[i],number=Number(a.number)||i+1,normalized=normalizeArabic(a.text);
        all.push({surah:item.surah,ayah:number,text:a.text,normalized,name:surah?.name||""});
      }
    }
    status.textContent="جارٍ تجهيز فهرس الآيات… تم تحميل "+all.length+" آية.";
  }
  if(all.length!==6236)throw new Error("لم يكتمل فهرس البحث: تم تحميل "+all.length+" من 6236 آية فقط.");
  try{localStorage.setItem(cacheKey,JSON.stringify(all));}catch(_){}
  return all;
}
async function searchAllAyahs(){
  const raw=$("#globalAyahSearchInput").value.trim();
  const status=$("#globalAyahSearchStatus"), results=$("#globalAyahSearchResults");
  results.innerHTML="";
  if(!raw){status.textContent="اكتب كلمة أو عبارة من الآية، أو مرجعًا مثل 2:255.";return;}
  const ref=raw.match(/^(\d{1,3})\s*[:：/]\s*(\d{1,3})$/);
  if(ref){
    const surah=Number(ref[1]),ayah=Number(ref[2]);
    if(surah<1||surah>114||ayah<1){status.textContent="مرجع الآية غير صحيح.";return;}
    await openSurah(surah,ayah);return;
  }
  if(normalizeArabic(raw).length<2){status.textContent="اكتب حرفين على الأقل للبحث في الآيات.";return;}
  const button=$("#globalAyahSearchButton");button.disabled=true;
  try{
    const index=await loadFullQuranIndex(),query=normalizeArabic(raw),compact=query.replace(/\s/g,"");
    const matches=index.filter(row=>row.normalized.includes(query)||row.normalized.replace(/\s/g,"").includes(compact));
    if(!matches.length){status.textContent="لم يتم العثور على آيات تحتوي هذه العبارة.";return;}
    status.textContent="تم العثور على "+matches.length+" آية مطابقة. اضغط على النتيجة لفتح موضعها.";
    results.innerHTML=matches.slice(0,50).map(row=>'<button type="button" class="ayah-result" data-surah="'+row.surah+'" data-ayah="'+row.ayah+'"><strong>'+escapeHtml(row.name)+' — الآية '+row.ayah+'</strong><span>'+escapeHtml(row.text)+'</span></button>').join("");
    results.querySelectorAll("[data-surah]").forEach(item=>item.addEventListener("click",()=>openSurah(Number(item.dataset.surah),Number(item.dataset.ayah))));
    if(matches.length>50)status.textContent+=" يتم عرض أول 50 نتيجة.";
  }catch(error){status.textContent="تعذر إكمال البحث بسبب مشكلة في الاتصال: "+(error.message||"");}
  finally{button.disabled=false;}
}

function updateContinue(){if(!state.last)return;$("#continueTitle").textContent=state.last.name;$("#continueHint").textContent="آخر موضع قراءة: الآية "+(state.last.ayah||1);$("#continueButton").disabled=false}
async function loadDivisionIndexes(){
  try{
    const quranMeta=await import("https://cdn.jsdelivr.net/npm/quran-meta@7.1.0/hafs/+esm");
    const counts=quranMeta.meta;
    if(counts.numSurahs!==114||counts.numJuzs!==30||counts.numHizbs!==60||counts.numRubAlHizbs!==240||counts.numAyahs!==6236)throw new Error("بيانات حفص لا تطابق أعداد المصحف المعتمدة");
    const toEntry=(number,range,label)=>{
      const first=range?.first;
      if(!Array.isArray(first)||first.length!==2)throw new Error("موضع بداية غير صالح في بيانات الفهرس");
      const surah=Number(first[0]),ayah=Number(first[1]);
      if(!Number.isInteger(surah)||surah<1||surah>114||!Number.isInteger(ayah)||ayah<1)throw new Error("موضع آية غير صالح في بيانات الفهرس");
      return {number,start:{surah,ayah},label:label+" "+number};
    };
    state.divisions.juz=Array.from({length:30},(_,i)=>toEntry(i+1,quranMeta.getJuzMeta(i+1),"الجزء"));
    state.divisions.hizb=Array.from({length:60},(_,i)=>toEntry(i+1,quranMeta.getRubAlHizbMeta(i*4+1),"الحزب"));
    state.divisions.rub=Array.from({length:240},(_,i)=>toEntry(i+1,quranMeta.getRubAlHizbMeta(i+1),"ربع الحزب"));
    const configs=[["juz","الجزء"],["hizb","الحزب"],["rub","ربع الحزب"]];
    for(const [kind,label] of configs){
      const select=$("#"+kind+"Select");
      const entries=state.divisions[kind];
      if(entries.length===0)throw new Error("قائمة "+label+" فارغة");
      select.innerHTML='<option value="">اختر '+label+'</option>'+entries.map(item=>'<option value="'+item.number+'">'+label+" "+item.number+" — "+item.start.surah+":"+item.start.ayah+"</option>").join("");
      select.disabled=false;
    }
    $("#divisionStatus").textContent="تم تحميل والتحقق من 30 جزءًا و60 حزبًا و240 ربع حزب وفق بيانات حفص.";
  }catch(error){
    for(const id of ["juzSelect","hizbSelect","rubSelect"]){const select=$("#"+id);select.disabled=true;select.innerHTML='<option value="">الفهرس غير متاح حاليًا</option>';}
    $("#divisionStatus").textContent="تعذر تحميل مكتبة بيانات التقسيم أو التحقق منها. لن نعرض مواضع غير مؤكدة؛ تحقق من الاتصال ثم أعد المحاولة.";
    console.error("Quran division metadata unavailable",error);
  }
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
  const select=$("#reciterSelect");
  select.innerHTML='<option value="">جارٍ تحميل جميع القراء…</option>';
  select.disabled=true;
  const getRows=d=>Array.isArray(d?.data)?d.data:Array.isArray(d?.reciters)?d.reciters:[];
  const unique=rows=>Array.from(new Map(rows.filter(r=>r.code||r.slug).map(r=>[r.code||r.slug,r])).values());
  const options=rows=>rows.map(r=>'<option value="'+escapeHtml(r.code||r.slug)+'">'+escapeHtml(r.name||r.name_ar||r.code||"قارئ")+'</option>').join("");
  try{
    const results=await Promise.allSettled([
      api("/reciters?country=EG&all=true&locale=ar"),
      api("/reciters?country=SA&all=true&locale=ar"),
      api("/reciters?all=true&locale=ar")
    ]);
    const sortRows=rows=>rows.sort((a,b)=>(Number(b.recitation_count)||0)-(Number(a.recitation_count)||0)||String(a.name||"").localeCompare(String(b.name||""),"ar"));
    const eg=sortRows(unique(results[0].status==="fulfilled"?getRows(results[0].value):[]));
    const sa=sortRows(unique(results[1].status==="fulfilled"?getRows(results[1].value):[]));
    if(results[2].status!=="fulfilled")throw new Error("تعذر تحميل قائمة القراء الكاملة من المصدر.");
    const all=sortRows(unique(getRows(results[2].value)));
    if(!all.length)throw new Error("لم يُرجع مصدر التلاوات أي قارئ.");
    const egCodes=new Set(eg.map(r=>r.code||r.slug)),saCodes=new Set(sa.map(r=>r.code||r.slug));
    const other=all.filter(r=>!egCodes.has(r.code||r.slug)&&!saCodes.has(r.code||r.slug));
    const ranked=rows=>rows.map((r,i)=>({...r,_rank:i+1}));
    select.innerHTML='<option value="">اختر القارئ</option>'
      +(eg.length?'<optgroup label="قراء مصر — '+eg.length+' قارئًا">'+options(ranked(eg))+'</optgroup>':"")
      +(sa.length?'<optgroup label="قراء السعودية — '+sa.length+' قارئًا">'+options(ranked(sa))+'</optgroup>':"")
      +(other.length?'<optgroup label="باقي قراء العالم — '+other.length+' قارئًا">'+options(ranked(other))+'</optgroup>':"");
    select.disabled=false;
    $("#audioStatus").textContent="تم تحميل "+all.length+" قارئًا من فهرس MP3Quran المتاح، مرتبين حسب عدد التسجيلات من الأكثر إلى الأقل. هذه جميع الأسماء المسجلة في هذا المصدر، وليست حصرًا لكل قارئ في العالم.";
  }catch(e){
    select.innerHTML='<option value="">تعذر تحميل القراء</option>';
    $("#audioStatus").textContent="تعذر تحميل قائمة القراء. تحقق من الاتصال ثم أعد المحاولة. "+(e.message||"");
  }
}
async function loadRecitations(code){
  const sel=$("#recitationSelect");sel.disabled=true;sel.innerHTML='<option value="">جارٍ التحميل…</option>';
  try{const d=await api("/recitations?reciter="+encodeURIComponent(code)+"&all=true&locale=ar");state.recitations=Array.isArray(d.data)?d.data:[];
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
$("#globalAyahSearchButton").addEventListener("click",searchAllAyahs);
$("#globalAyahSearchInput").addEventListener("keydown",e=>{if(e.key==="Enter")searchAllAyahs()});
$("#ayahSearchButton").addEventListener("click",searchAyah);
$("#ayahSearchInput").addEventListener("keydown",e=>{if(e.key==="Enter")searchAyah()});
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
