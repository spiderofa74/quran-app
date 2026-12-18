const API="https://api.mp3quran.net/v4";
const WAY2QURAN_API="https://way2quran.com/api/public/v1";
async function way2quranApi(path){
  const response=await fetch(WAY2QURAN_API+path,{headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("تعذر تحميل بيانات Way2Quran ("+response.status+")");
  const payload=await response.json();
  if(payload?.status!=="success")throw new Error(payload?.message||"استجابة غير صالحة من Way2Quran");
  return payload;
}

const $=s=>document.querySelector(s);
const state={surahs:[],currentSurah:null,currentAyahs:[],recitations:[],reciters:[],selectedReciter:null,ayahTimings:[],activeAudioAyah:0,audioSurah:0,nativeAudioActive:false,nativeAudioId:'quran-main',nativeAudioPoll:null,nativeAudioPollBusy:false,playerDuration:0,playerVolume:1,playerScreenOpen:false,autoNextBusy:false,playerSpeed:1,playerSeeking:false,currentAudioUrl:"",repeatCurrentSurah:false,divisions:{juz:[],hizb:[],rub:[]},bookmarks:JSON.parse(localStorage.getItem("quran-bookmarks")||"[]"),last:JSON.parse(localStorage.getItem("quran-last")||"null")};
let reciterVisibleCount=60;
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
  setAppView("reader");
  $("#reader").classList.remove("hidden");$("#readerTitle").textContent=s.name;$("#readerMeta").textContent=(s.revelation==="makki"?"مكية":"مدنية")+" · "+s.ayah_count+" آية";
  $("#ayahText").innerHTML='<p class="muted">جارٍ تحميل نص السورة…</p>';state.currentSurah=n;state.last={number:n,name:s.name,ayah:targetAyah};
  localStorage.setItem("quran-last",JSON.stringify(state.last));updateContinue();document.body.classList.add("reading-open");window.scrollTo({top:0,behavior:"instant"});
  try{
    const data=await api("/surahs/"+n+"/text?coordinates=hafs");const ayahs=textAyahs(data);
    if(!ayahs.length)throw new Error("لم يصل نص السورة بالتنسيق المتوقع");
    state.currentAyahs=ayahs;
    $("#ayahSearchInput").value="";$("#ayahSearchStatus").textContent="ابحث برقم الآية أو بكلمة من نصها داخل السورة الحالية.";
    $("#ayahText").innerHTML=ayahs.map((a,i)=>'<article class="ayah-reading-card" id="ayah-'+(i+1)+'"><p class="ayah-reading-text">'+escapeHtml(a.text)+'</p><div class="ayah-reading-meta"><span class="ayah-marker">'+(a.number??i+1)+'</span><span>'+n+':'+(a.number??i+1)+'</span></div></article>').join("");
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
function reciterPhoto(reciter){
  return reciter?.image_url||reciter?.photoUrl||reciter?.photo_url||reciter?.imageUrl||reciter?.image||reciter?.photo||reciter?.avatar_url||reciter?.thumbnail||"";
}
function reciterAvatarMarkup(reciter,large=false){
  const photo=reciterPhoto(reciter),name=reciter?.name||reciter?.name_latin||"قارئ";
  return photo
    ?'<span class="reciter-avatar'+(large?' reciter-avatar-large':'')+'"><img src="'+escapeHtml(photo)+'" alt="صورة '+escapeHtml(name)+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove();this.parentElement.classList.add(\'reciter-avatar-fallback\');this.parentElement.textContent=\'ق\'"></span>'
    :'<span class="reciter-avatar'+(large?' reciter-avatar-large':'')+' reciter-avatar-fallback">ق</span>';
}
const REQUESTED_RECITER_NAMES=["عبد الله القرافي","محمد عبادة","حسن فهمي العدني","عمر بن ضياء الدين","يوسف الصقير","محمد رفعت","مصطفى إسماعيل","عبد الباسط عبد الصمد","محمود خليل الحصري","محمد صديق المنشاوي","محمود علي البنا","محمد محمود الطبلاوي","أبو العينين شعيشع","كامل يوسف البهتيمي","عبد العظيم زاهر","أحمد نعينع","الشحات محمد أنور","محمد الليثي","محمد عبد العزيز حصان","عبد الله شحاته","محمد عبد الوهاب الطنطاوي","محمود عبد الحكم","فرج الله الشاذلي","عبد الفتاح الطاروطي","حجاج الهنداوي","طه النعماني","محمود الشحات أنور","هاني الرفاعي","إسلام صبحي","عبد الرحمن مسعد","عبد الله كامل","أحمد خضر","محمود علي حسن","طه الفشني","إبراهيم الشعشاعي","محمد عبد الكريم","محمد عثمان","أحمد عوض أبو فيوض","عبد الناصر حرك","السيد سعيد","حسن صالح","أحمد عامر","أحمد تميم المراغي","محمد عبد البصير","أحمد أبو فيوض","عبد الرحمن السديس","سعود الشريم","ماهر المعيقلي","سعد الغامدي","ياسر الدوسري","عبد الله الجهني","بندر بليلة","علي الحذيفي","محمد أيوب","عبد الله بصفر","خالد الجليل","ناصر القطامي","عادل الكلباني","إدريس أبكر","عبد الله عواد الجهني","أحمد بن طالب حميد","عبد الرحمن العوسي","محمد المحيسني","عبد المحسن القاسم","صلاح البدير","علي جابر","عبد الله الخليفي","خالد المهنا","توفيق الصايغ","عبد الولي الأركاني","محمد اللحيدان","عبد العزيز الأحمد","عبد الله المطرود","عبد الرحمن الحذيفي","أحمد خليل شاهين","فيصل الشدي","عبد الهادي كناكري","حسين آل الشيخ","صالح آل طالب","عادل ريان","أحمد الحواشي","خالد القحطاني","عبد الله الموسى","محمد البراك","عبد العزيز الزهراني","محمد الفاتح","أحمد النفيس","فهد الكندري","مشاري راشد العفاسي","أحمد بن علي العجمي","عبد الله المطيري","عبد الله السبيعي","أبو بكر الشاطري","فارس عباد","وديع اليمني","عبد الله المطري","محمد حسين عامر","رعد محمد الكردي","عمر هشام العربي","عبد الرحمن الحميد","حسام الدين عثمان","أحمد الحداد","محمد رشاد الشريف","عبد الله عواد","صلاح بو خاطر","خليفة الطنيجي","عبد الرشيد صوفي","هزاع البلوشي","أحمد بن علي","محمد عثمان خان","زياد محمد","حسن عطية","كريم منصوري","عبد القادر قوزع","مصطفى رعد","محمد الجبوري","أحمد طالب","محمد سعيد","محمود أبو الوفا","محمد عبد الله","عبد الله اليمني","محمد اليمني","أحمد اليمني","علي اليمني","عبد الله العراقي","محمد العراقي","أحمد العراقي","علي العراقي","عبد الله السوري","محمد السوري","عمر القزابري","عبد الرحمن بن موسى","العيون الكوشي","محمد الريسوني","ياسين الجزائري","حمزة بوديب","عبد العزيز سحيم","محمد مشفر","الدوكالي العالم","عبد الرحمن السويد","مصطفى غربي","محمد الغزواني","رشيد بلحاج","كمال قدة","وليد المهداوي","عبد الله المغربي","محمد المغربي","أحمد المغربي","علي المغربي","خالد المغربي","عبد الله الجزائري","محمد الجزائري","أحمد الجزائري","علي الجزائري","عبد الله التونسي","محمد التونسي","أحمد التونسي","عبد الله الليبي","محمد الليبي","أحمد الليبي","نورين محمد صديق","الزين محمد أحمد","محمد الأمين","محمد عبدي","عبد الله علي","إبراهيم بام","مصطفى أوزجان","فاتح سفراجيك","هوزي","عبد الله فقيه","قاري وحيد ظفر","مشتاق أحمد","شهريار برهيزكار","أحمد أبو القاسمي","محمد عبد الله الماليزي","عبد الرحمن عبد الله الماليزي","أحمد سليمان المالي","يوسف كونتي","محمد بيلو","عبد الرحمن سيسي","عبد الله السوداني","محمد السوداني","أحمد السوداني","علي السوداني","عبد الله الصومالي","محمد الصومالي","أحمد الصومالي","علي الصومالي","عبد الله النيجيري","محمد النيجيري","أحمد النيجيري","علي النيجيري","عبد الله السنغالي","محمد السنغالي","أحمد السنغالي","علي السنغالي","عبد الله التركي","محمد التركي","أحمد التركي","علي التركي"];
const TOP_RECITER_NAMES=["عبد الله القرافي","محمد عبادة","حسن فهمي العدني","عمر بن ضياء الدين","يوسف الصقير"];
const TOP_RECITER_EXTERNAL_SOURCES={
  "حسن فهمي العدني":{url:"https://www.youtube.com/@123-o6o8i",label:"القناة الرسمية · تسجيلات خارجية"}
};
const REQUESTED_RECITER_ALIASES={
  "عبد الله القرافي":["عبد الله عبد المحسن القرافي"],
  "عمر بن ضياء الدين":["عمر ضياء الدين"],
  "يوسف الصقير":["يوسف بن محمد الصقير"]
};

function reciterNameTokens(value){
  return normalizeArabic(value).split(" ").filter(Boolean).map(token=>token.replace(/^ال/,"")).filter(Boolean);
}
function findRequestedReciter(name){
  const keys=[name,...(REQUESTED_RECITER_ALIASES[name]||[])].map(normalizeArabic);
  const exact=state.reciters.find(r=>keys.includes(normalizeArabic(r.name||""))||keys.includes(normalizeArabic(r.name_latin||"")));
  if(exact)return exact;
  const keySets=keys.map(reciterNameTokens).filter(tokens=>tokens.length>=2);
  return state.reciters.find(r=>{
    const candidates=[r.name,r.name_latin].filter(Boolean).map(reciterNameTokens);
    return keySets.some(a=>candidates.some(b=>{
      if(b.length<2)return false;
      const aset=new Set(a),bset=new Set(b);
      const common=[...aset].filter(t=>bset.has(t)).length;
      return common>=2&&common/Math.min(aset.size,bset.size)>=0.8;
    }));
  })||null;
}
function orderedRequestedReciters(){
  const seen=new Set(),rows=[];
  for(const name of TOP_RECITER_NAMES){
    const reciter=findRequestedReciter(name);
    if(!reciter)continue;
    const id=reciter.code||reciter.slug;
    if(!id||seen.has(id))continue;
    seen.add(id);rows.push(reciter);
  }
  for(const reciter of state.reciters){
    const id=reciter.code||reciter.slug;
    if(id&&!seen.has(id)){seen.add(id);rows.push(reciter);}
  }
  return rows;
}
function renderFeaturedReciters(){
  const box=$("#featuredReciters");if(!box)return;
  const rows=TOP_RECITER_NAMES.map(name=>({name,reciter:findRequestedReciter(name)}));
  box.innerHTML=rows.map(({name,reciter})=>{
    const data=reciter||{name};
    const inner=reciterAvatarMarkup(data,true)+'<strong>'+escapeHtml(name)+'</strong>'+(reciter?'':'<small class="muted">لا يوجد تسجيل موثّق داخل الفهرس حاليًا</small>');
    const external=TOP_RECITER_EXTERNAL_SOURCES[name];
    return reciter
      ?'<button type="button" class="featured-reciter" data-code="'+escapeHtml(reciter.code||reciter.slug)+'">'+inner+'</button>'
      :external
        ?'<a class="featured-reciter featured-reciter-unavailable" href="'+escapeHtml(external.url)+'" target="_blank" rel="noopener noreferrer">'+inner+'<small>'+escapeHtml(external.label)+'</small></a>'
        :'<div class="featured-reciter featured-reciter-unavailable" aria-disabled="true">'+inner+'</div>';
  }).join("");
  box.querySelectorAll("button[data-code]").forEach(button=>button.addEventListener("click",()=>{
    const reciter=state.reciters.find(r=>(r.code||r.slug)===button.dataset.code);if(!reciter)return;
    $("#reciterSearch").value=reciter.name||reciter.name_latin||"";
    renderReciterResults();
    const result=Array.from($("#reciterResults").querySelectorAll("[data-code]")).find(item=>item.dataset.code===button.dataset.code);
    if(result)result.click();
    $("#reciterDirectory").scrollIntoView({behavior:"smooth",block:"start"});
  }));
}
function reciterSearchMatches(reciter,q){
  const names=[reciter.name||"",reciter.name_latin||""].map(normalizeArabic);
  if(names.some(name=>name.includes(q)))return true;
  const queryTokens=reciterNameTokens(q);
  if(queryTokens.length<2)return false;
  return names.some(name=>{
    const tokens=reciterNameTokens(name);
    const common=queryTokens.filter(token=>tokens.includes(token)).length;
    return common>=2&&common/queryTokens.length>=0.7;
  });
}
function renderReciterResults(){
  const q=normalizeArabic($("#reciterSearch").value);
  const rows=state.reciters.filter(r=>{
    if(!q)return true;
    return reciterSearchMatches(r,q);
  });
  const box=$("#reciterResults"),meta=$("#reciterListMeta");
  if(meta)meta.textContent="المعروض "+Math.min(reciterVisibleCount,rows.length)+" من "+rows.length+" قارئًا";
  const shown=rows.slice(0,reciterVisibleCount);
  box.innerHTML=shown.map(reciter=>{
    const name=reciter.name||reciter.name_latin||"قارئ";
    return '<button type="button" class="reciter-result" data-code="'+escapeHtml(reciter.code||reciter.slug)+'">'+reciterAvatarMarkup(reciter)+'<span class="reciter-card-copy"><strong>'+escapeHtml(name)+'</strong><small>'+escapeHtml(reciter.name_latin||"تسجيل متاح")+'</small></span><span class="reciter-arrow">‹</span></button>';
  }).join("")||'<p class="muted small">لا توجد نتائج مطابقة في فهرس التسجيلات المتاحة.</p>';
  if(rows.length>reciterVisibleCount){
    box.insertAdjacentHTML("beforeend",'<button type="button" class="reciter-load-more" id="reciterLoadMore">عرض المزيد · '+(rows.length-reciterVisibleCount)+' قارئًا</button>');
    $("#reciterLoadMore").addEventListener("click",()=>{reciterVisibleCount+=60;renderReciterResults()});
  }
  box.querySelectorAll("button[data-code]").forEach(button=>button.addEventListener("click",()=>{
    const reciter=state.reciters.find(r=>(r.code||r.slug)===button.dataset.code);if(!reciter)return;
    state.selectedReciter=reciter;
    $("#reciterSelect").innerHTML='<option value="'+escapeHtml(reciter.code||reciter.slug)+'">'+escapeHtml(reciter.name||reciter.name_latin||"قارئ")+'</option>';
    $("#reciterSelect").value=reciter.code||reciter.slug;
    $("#reciterSearch").value=reciter.name||reciter.name_latin||"";
    $("#reciterResults").innerHTML='<div class="selected-reciter">'+reciterAvatarMarkup(reciter,true)+'<span class="selected-reciter-copy"><strong>'+escapeHtml(reciter.name||reciter.name_latin||reciter.code)+'</strong><small>القارئ المحدد</small></span><button id="changeReciter" type="button" class="outline-button">عرض الفهرس</button></div>';
    const photo=reciterPhoto(reciter),art=$("#playerReciterImage");if(art){art.src=photo||"./icon-512.png";art.alt=photo?"صورة "+(reciter.name||"القارئ"):"شعار القرآن الكريم";}
    $("#changeReciter").addEventListener("click",()=>{$("#reciterSearch").value="";reciterVisibleCount=60;renderReciterResults();$("#reciterSearch").focus()});
    loadRecitations(reciter.code||reciter.slug);
    $("#audioPanel").scrollIntoView({behavior:"smooth",block:"start"});
  }));
}
async function loadWay2QuranReciters(){
  const first=await way2quranApi("/reciters?page=1&pageSize=100");
  const rows=Array.isArray(first.data)?first.data.slice():[];
  const pages=Math.max(1,Math.min(30,Number(first.pagination?.totalPages)||1));
  for(let page=2;page<=pages;page+=3){
    const batch=await Promise.all(Array.from({length:Math.min(3,pages-page+1)},(_,i)=>way2quranApi("/reciters?page="+(page+i)+"&pageSize=100")));
    for(const result of batch)if(Array.isArray(result.data))rows.push(...result.data);
  }
  return rows.filter(r=>r.slug&&r.nameAr).map(r=>({
    code:"way2quran:"+r.slug,slug:r.slug,name:r.nameAr,name_latin:r.nameEn||"",
    image_url:r.photoUrl||"",countryCode:r.countryCode||null,pageUrl:r.pageUrl||"",
    source:"way2quran"
  }));
}
function mergeReciterSources(mp3Rows,wayRows){
  const byName=new Map();
  for(const raw of mp3Rows){
    if(!raw||(raw.code||raw.slug)==null)continue;
    const row={...raw,source:"mp3quran"};
    const key=normalizeArabic(row.name||row.name_latin||row.code);
    if(key)byName.set(key,row);
  }
  for(const raw of wayRows){
    if(!raw||(raw.code||raw.slug)==null)continue;
    const key=normalizeArabic(raw.name||raw.name_latin||raw.code);
    if(!key)continue;
    const old=byName.get(key);
    byName.set(key,{...(old||{}),...raw,image_url:raw.image_url||old?.image_url||"",source:raw.source||"way2quran"});
  }
  return Array.from(byName.values());
}
async function loadReciters(){
  const select=$("#reciterSelect");select.disabled=true;
  $("#reciterSearch").placeholder="ابحث باسم القارئ بالعربية أو الإنجليزية";
  $("#reciterResults").innerHTML='<p class="muted small">جارٍ تحميل فهرس القراء…</p>';
  let mp3Rows=[],wayRows=[];
  try{
    try{
      const mp3=await api("/reciters?all=true");
      mp3Rows=Array.isArray(mp3.data)?mp3.data:[];
    }catch(_){}
    state.reciters=mergeReciterSources(mp3Rows,[]);
    if(state.reciters.length){
      state.reciters=orderedRequestedReciters();
      renderReciterResults();renderFeaturedReciters();
      $("#reciterCount").textContent="إجمالي القراء: "+state.reciters.length+" قارئًا · جارٍ استكمال الصور والتسجيلات…";
    }
    try{wayRows=await loadWay2QuranReciters()}catch(_){}
    if(!wayRows.some(r=>normalizeArabic(r.name)==normalizeArabic("حسن فهمي العدني"))){
      wayRows.push({code:"youtube:hassan-fahmi-aladani",slug:"hassan-fahmi-aladani",name:"حسن فهمي العدني",name_latin:"Hassan Fahmi Al-Adani",source:"youtube",videoId:"E4O_5AHJ3EE",pageUrl:"https://www.youtube.com/@123-o6o8i"});
    }
    state.reciters=mergeReciterSources(mp3Rows,wayRows);
    state.reciters=orderedRequestedReciters();
    if(!state.reciters.length)throw new Error("تعذر تحميل قائمة القراء من المصادر المتاحة.");
    $("#reciterCount").textContent="إجمالي القراء المتاحين: "+state.reciters.length+" قارئًا";
    select.innerHTML='<option value="">اختر القارئ من الفهرس</option>';
    select.disabled=false;
    reciterVisibleCount=60;renderReciterResults();renderFeaturedReciters();
    const sources=[mp3Rows.length?"MP3Quran":null,wayRows.length?"Way2Quran":null].filter(Boolean).join(" و ");
    $("#audioStatus").textContent="تم تحميل فهرس القراء من "+(sources||"المصدر المتاح")+". تظهر الأسماء المسجلة فعليًا فقط.";
  }catch(e){
    const countBox=$("#reciterCount");if(countBox)countBox.textContent="تعذر تحميل عدد القراء";
    $("#audioStatus").textContent="تعذر تحميل القراء: "+(e.message||"");
    $("#reciterResults").textContent="تعذر تحميل القائمة؛ تحقق من الاتصال.";
  }
}
function recitationTitle(r){const names=(r.riwayahs||[]).map(x=>x.name||x.code).filter(Boolean);return names.join("، ")||r.name||r.style||r.code||"تلاوة";}
function renderRecitationCards(){
  const box=$("#recitationOptions");if(!box)return;
  box.innerHTML=state.recitations.map(r=>'<button type="button" class="recitation-card" data-code="'+escapeHtml(r.code)+'"><span class="recitation-symbol">۞</span><span class="recitation-card-copy"><strong>'+escapeHtml(recitationTitle(r))+'</strong><small>'+escapeHtml(({murattal:"مرتّل",mujawwad:"مجوّد",muallim:"معلّم"}[r.style]||r.style||"تلاوة قرآنية"))+'</small></span><span class="recitation-check">○</span></button>').join("")||'<p class="muted small">لا توجد روايات أو تلاوات مسجلة لهذا القارئ.</p>';
  box.querySelectorAll("[data-code]").forEach(button=>button.addEventListener("click",()=>{
    const code=button.dataset.code,selected=state.recitations.find(r=>r.code===code);$("#recitationSelect").value=code;
    box.querySelectorAll(".recitation-card").forEach(card=>{const active=card.dataset.code===code;card.classList.toggle("is-selected",active);card.querySelector(".recitation-check").textContent=active?"●":"○"});
    if(selected?.source==="youtube"){
      box.insertAdjacentHTML("beforeend",'<div class="youtube-recitation-embed"><iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(selected.videoId)+'?autoplay=1&rel=0" title="'+escapeHtml(selected.name+" بصوت حسن فهمي العدني") +'" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><p class="muted small">'+escapeHtml(selected.name)+' · من القناة الرسمية للقارئ · <a href="'+escapeHtml(selected.pageUrl)+'" target="_blank" rel="noopener noreferrer">زيارة القناة</a></p></div>');
      $("#audioStatus").textContent="يتم تشغيل التسجيل داخل التطبيق من القناة الرسمية. التسجيل الكامل المتاح حاليًا بصوت الشيخ من القناة الرسمية.";
      return;
    }
    $("#audioStatus").textContent="تم اختيار "+button.querySelector("strong").textContent+". اختر السورة لبدء الاستماع.";if($("#audioSurahSelect").value)playSelected()
  }));
}
async function loadRecitations(code){
  const sel=$("#recitationSelect");sel.disabled=true;sel.innerHTML='<option value="">جارٍ التحميل…</option>';$("#recitationOptions").innerHTML='<p class="muted small">جارٍ تحميل الروايات والتلاوات…</p>';
  try{
    const reciter=state.reciters.find(r=>(r.code||r.slug)===code);
    if(reciter?.source==="youtube"){
      state.recitations=[{code:"youtube|"+reciter.videoId,name:"سورة إبراهيم كاملة",style:"تلاوة كاملة · من القناة الرسمية",source:"youtube",videoId:reciter.videoId,pageUrl:reciter.pageUrl}];
    }else if(reciter?.source==="way2quran"){
      const d=await way2quranApi("/reciters/"+encodeURIComponent(reciter.slug));
      state.recitations=(d.data?.recitations||[]).map(r=>({
        code:"way2quran|"+reciter.slug+"|"+r.slug,
        name:r.nameAr,name_en:r.nameEn,style:r.style||"murattal",
        riwayahs:[{name:r.nameAr,code:r.slug}],coverage:{surahs:r.surahs||[]},
        source:"way2quran",reciterSlug:reciter.slug,recitationSlug:r.slug
      }));
    }else{
      const d=await api("/recitations?reciter="+encodeURIComponent(code)+"&all=true&locale=ar");
      state.recitations=Array.isArray(d.data)?d.data:[];
    }
    sel.innerHTML='<option value="">اختر الرواية أو التلاوة</option>'+state.recitations.map(r=>'<option value="'+escapeHtml(r.code)+'">'+escapeHtml(recitationTitle(r))+" · "+escapeHtml(r.style||"")+"</option>").join("");
    sel.disabled=false;renderRecitationCards();
  }catch(e){
    sel.innerHTML='<option value="">تعذر تحميل الروايات</option>';
    $("#recitationOptions").textContent="تعذر تحميل الروايات؛ تحقق من الاتصال.";
    $("#audioStatus").textContent=e.message||"تعذر تحميل التلاوات.";
  }
}
function showAudioAyah(number){
  state.activeAudioAyah=number;
  const overlay=$("#playerAyahOverlay");
  if(overlay&&!overlay.hidden)renderPlayerAyahOverlay(number);
}
async function renderPlayerAyahOverlay(number){
  const surah=Number($("#audioSurahSelect").value||state.audioSurah);
  if(!surah||!number)return;
  $("#playerAyahReference").textContent=surah+":"+number;
  let ayahs=state.currentSurah===surah?state.currentAyahs:[];
  if(!ayahs.length){
    $("#playerAyahArabic").textContent="جارٍ تحميل الآية…";
    try{const payload=await api("/surahs/"+surah+"/text?coordinates=hafs");ayahs=textAyahs(payload);}
    catch(_){$("#playerAyahArabic").textContent="تعذر تحميل نص الآية.";return;}
  }
  const row=ayahs.find((item,index)=>Number(item.number||index+1)===Number(number))||ayahs[Number(number)-1];
  $("#playerAyahArabic").textContent=row?.text||"تعذر العثور على الآية.";
  $("#playerAyahTranslation").textContent="";
  try{
    const response=await fetch("https://api.alquran.cloud/v1/surah/"+surah+"/en.sahih");
    if(!response.ok)throw new Error("translation unavailable");
    const data=await response.json();
    $("#playerAyahTranslation").textContent=data?.data?.ayahs?.[Number(number)-1]?.text||"";
  }catch(_){$("#playerAyahTranslation").textContent="";}
}
async function openPlayerAyahOverlay(){
  const surah=Number($("#audioSurahSelect").value||state.audioSurah);
  if(!surah){$("#audioStatus").textContent="اختر السورة أولًا لعرض آياتها.";return;}
  $("#playerAyahOverlay").hidden=false;
  await renderPlayerAyahOverlay(state.activeAudioAyah||1);
}
function openAudioScreen(reciterName,surahName){
  setAppView("player");
  $("#screenReciterName").textContent=reciterName||"قارئ القرآن الكريم";
  $("#screenSurahName").textContent=surahName||"القرآن الكريم";
  const photo=reciterPhoto(state.selectedReciter)||"./icon-512.png";
  for(const id of ["#playerReciterImage","#studioReciterImage"]){const artwork=$(id);if(artwork){artwork.src=photo;artwork.alt=reciterPhoto(state.selectedReciter)?"صورة "+(reciterName||"القارئ"):"شعار القرآن الكريم";}}
  $("#audioPlayerScreen").hidden=false;
  document.body.classList.add("player-screen-open");
  state.playerScreenOpen=true;
  if(!history.state?.quranPlayer)history.pushState({quranPlayer:true},"","#listening");
  syncPlayerButton();
}
function closeAudioScreen(fromHistory=true){
  if(!state.playerScreenOpen)return;
  $("#audioPlayerScreen").hidden=true;
  document.body.classList.remove("player-screen-open");
  state.playerScreenOpen=false;
  setAppView("player");
  if(fromHistory&&history.state?.quranPlayer)history.back();
}
function syncPlayerButton(playing){
  if(typeof playing!=="boolean")playing=state.nativeAudioActive?true:!$("#audioPlayer").paused;
  $("#screenPlayPause").textContent=playing?"Ⅱ":"▶";
  $("#nativeAudioToggle").textContent=playing?"❚❚":"▶";
}
async function togglePlayerPlayback(){
  const plugin=nativeAudioPlugin();
  if(plugin&&state.nativeAudioActive){await toggleNativeAudio();return}
  const player=$("#audioPlayer");
  if(!player.src)return;
  if(player.paused){await player.play();syncPlayerButton(true)}
  else{player.pause();syncPlayerButton(false)}
}
async function seekPlayerTo(seconds){
  const value=Math.max(0,Number(seconds)||0);
  state.playerSeeking=true;
  try{
    if(state.nativeAudioActive&&nativeAudioPlugin()){
      const plugin=nativeAudioPlugin(),args={audioId:state.nativeAudioId,timeInSeconds:value};
      await plugin.seek(args);
      await new Promise(resolve=>setTimeout(resolve,350));
      let result=await plugin.getCurrentTime({audioId:state.nativeAudioId});
      let actual=Math.max(0,Number(result.currentTime)||0);
      if(Math.abs(actual-value)>1.5){
        await plugin.seek(args);
        await new Promise(resolve=>setTimeout(resolve,350));
        result=await plugin.getCurrentTime({audioId:state.nativeAudioId});
        actual=Math.max(0,Number(result.currentTime)||0);
      }
      updatePlayerProgress(actual,state.playerDuration);
      const nativeSeek=$("#nativeAudioSeek");
      if(nativeSeek)nativeSeek.value=String(actual);
      const nativeTime=$("#nativeAudioTime");
      if(nativeTime)nativeTime.textContent=formatAudioTime(actual);
    }else if($("#audioPlayer").src){
      const player=$("#audioPlayer");
      player.currentTime=value;
      updatePlayerProgress(player.currentTime,player.duration);
    }
  }finally{
    state.playerSeeking=false;
  }
}
let lastNativeTrackedTime=null,nativeSessionCounted=false;
function updatePlayerProgress(current,duration){
  if(state.nativeAudioActive&&!state.playerSeeking){
    const currentSecond=Number(current)||0;
    if(lastNativeTrackedTime!==null&&currentSecond>=lastNativeTrackedTime&&currentSecond-lastNativeTrackedTime<=3)recordListening(currentSecond-lastNativeTrackedTime);
    lastNativeTrackedTime=currentSecond;
    if(currentSecond>0&&!nativeSessionCounted){nativeSessionCounted=true;const stats=JSON.parse(localStorage.getItem("quran-listen-stats")||'{"seconds":0,"sessions":0,"surahs":[]}');stats.sessions=(stats.sessions||0)+1;localStorage.setItem("quran-listen-stats",JSON.stringify(stats));}
  }
  const now=Number(current)||0,total=Number(duration)||0;
  $("#screenSeek").max=String(Math.max(1,total));
  if(!state.playerSeeking&&!$("#screenSeek").matches(":active"))$("#screenSeek").value=String(Math.min(now,total||now));
  if(!state.playerSeeking){
    $("#screenCurrentTime").textContent=formatAudioTime(now);
    $("#screenDuration").textContent=total?formatAudioTime(total):"--:--";
  }
}
function normalizeAyahTimings(rows){
  if(!Array.isArray(rows))return[];
  return rows.map(row=>{
    if(Array.isArray(row)&&row.length>=3)return [Number(row[0]),Number(row[1]),Number(row[2])];
    if(!row||typeof row!=="object")return null;
    const ayah=Number(row.ayahNumber??row.ayah_number??row.ayah??row.number??row.id);
    const start=Number(row.startTimeMs??row.start_time_ms??row.startMs??row.start_ms??row.startTime??row.start_time??row.start);
    const end=Number(row.endTimeMs??row.end_time_ms??row.endMs??row.end_ms??row.endTime??row.end_time??row.end);
    return Number.isFinite(ayah)&&Number.isFinite(start)&&Number.isFinite(end)?[ayah,start,end]:null;
  }).filter(row=>row&&row[0]>0&&row[1]>=0&&row[2]>row[1]).sort((a,b)=>a[1]-b[1]);
}
function syncAudioAyah(currentMs){
  if(!state.ayahTimings.length)return;
  const ms=Number.isFinite(currentMs)?currentMs:$("#audioPlayer").currentTime*1000;
  let active=null;
  for(const row of state.ayahTimings){if(ms>=row[1]&&ms<row[2]){active=row[0];break}}
  if(active&&active!==state.activeAudioAyah)showAudioAyah(active);
}
function nativeAudioPlugin(){
  return window.QuranNativeAudio&&window.Capacitor?.isNativePlatform?.()?window.QuranNativeAudio:null;
}
function startNativeAudioClock(){
  if(state.nativeAudioPoll)clearInterval(state.nativeAudioPoll);
  const plugin=nativeAudioPlugin();if(!plugin)return;
  state.nativeAudioPoll=setInterval(async()=>{
    if(!state.nativeAudioActive||state.nativeAudioPollBusy)return;
    state.nativeAudioPollBusy=true;
    try{
      const result=await plugin.getCurrentTime({audioId:state.nativeAudioId});
      const seconds=Number(result.currentTime)||0;
      if(state.playerSeeking)return;
      syncAudioAyah(seconds*1000);
      const seek=$("#nativeAudioSeek");
      if(seek&&!seek.matches(":active"))seek.value=String(seconds);
      const label=$("#nativeAudioTime");
      if(label)label.textContent=formatAudioTime(seconds);
      updatePlayerProgress(seconds,state.playerDuration);
    }catch(_){}
    finally{state.nativeAudioPollBusy=false}
  },750);
}
function formatAudioTime(seconds){
  const value=Math.max(0,Math.floor(Number(seconds)||0));
  return String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
}
async function startNativeAudio(url,reciterName,surahName){
  const plugin=nativeAudioPlugin();if(!plugin)return false;
  await stopNativeAmbient(true);
  const id=state.nativeAudioId;
  if(state.nativeAudioPoll){clearInterval(state.nativeAudioPoll);state.nativeAudioPoll=null;}
  state.nativeAudioActive=false;state.playerDuration=0;lastNativeTrackedTime=null;nativeSessionCounted=false;
  try{await plugin.stop({audioId:id})}catch(_){}
  try{await plugin.destroy({audioId:id})}catch(_){}
  await plugin.create({
    audioId:id,audioSource:url,useForNotification:true,
    friendlyTitle:surahName||"القرآن الكريم",albumTitle:"القرآن الكريم",
    artistName:reciterName||"تلاوة قرآنية",
    artworkSource:"icon-512.png",showSeekBackward:true,showSeekForward:true
  });
  await plugin.onPlaybackStatusChange({audioId:id},event=>{
    const playing=event?.status==="playing";
    syncPlayerButton(playing);
  });
  await plugin.onAppLosesFocus({audioId:id},()=>{
    if(state.nativeAudioPoll){clearInterval(state.nativeAudioPoll);state.nativeAudioPoll=null;}
  });
  await plugin.onAppGainsFocus({audioId:id},()=>{
    if(state.nativeAudioActive)startNativeAudioClock();
  });
  await plugin.onAudioEnd({audioId:id},()=>{
    state.nativeAudioActive=false;
    if(state.nativeAudioPoll){clearInterval(state.nativeAudioPoll);state.nativeAudioPoll=null;}
    if(state.repeatCurrentSurah){
      plugin.seek({audioId:id,timeInSeconds:0}).then(()=>plugin.play({audioId:id})).then(()=>{
        state.nativeAudioActive=true;syncPlayerButton(true);startNativeAudioClock();
      }).catch(error=>$("#audioStatus").textContent="تعذر تكرار السورة: "+(error.message||""));
      return;
    }
    syncPlayerButton(false);
    playNextSurahAfterEnd().catch(error=>$("#audioStatus").textContent="انتهت السورة، وتعذر تشغيل التالية: "+(error.message||""));
  });
  let markAudioReady;
  const audioReady=new Promise(resolve=>{markAudioReady=resolve;});
  await plugin.onAudioReady({audioId:id},()=>markAudioReady());
  await plugin.initialize({audioId:id});
  await Promise.race([audioReady,new Promise(resolve=>setTimeout(resolve,10000))]);
  try{
    const duration=await plugin.getDuration({audioId:id});
    state.playerDuration=Math.max(0,Number(duration.duration)||0);
  }catch(_){state.playerDuration=0;}
  $("#audioPlayer").hidden=true;
  $("#nativeAudioControls").hidden=false;
  $("#nativeAudioSeek").max=String(Math.max(1,state.playerDuration));
  $("#nativeAudioSeek").value="0";
  $("#nativeAudioTime").textContent="00:00";
  updatePlayerProgress(0,state.playerDuration);
  state.nativeAudioActive=true;
  try{await plugin.setVolume({audioId:id,volume:state.playerVolume});}catch(_){}
  await plugin.play({audioId:id});
  await startNativeAmbient();
  syncPlayerButton(true);
  startNativeAudioClock();
  return true;
}
async function toggleNativeAudio(){
  const plugin=nativeAudioPlugin();if(!plugin||!state.nativeAudioActive)return;
  try{
    const status=await plugin.isPlaying({audioId:state.nativeAudioId});
    if(status.isPlaying){await plugin.pause({audioId:state.nativeAudioId});syncPlayerButton(false)}
    else{await plugin.play({audioId:state.nativeAudioId});syncPlayerButton(true)}
  }catch(e){$("#audioStatus").textContent="تعذر التحكم في التلاوة: "+(e.message||"")}
}
async function playNextSurahAfterEnd(){
  if(state.autoNextBusy)return;
  state.autoNextBusy=true;
  try{
    const current=Number(state.audioSurah)||0;
    if(current>=114){
      $("#audioStatus").textContent="انتهى المصحف الشريف. بارك الله فيك.";
      syncPlayerButton(false);
      return;
    }
    const next=current+1;
    const plugin=nativeAudioPlugin();
    if(plugin){try{await plugin.stop({audioId:state.nativeAudioId});}catch(_){}try{await plugin.destroy({audioId:state.nativeAudioId});}catch(_){}}
    const select=$("#audioSurahSelect");
    if(!select||!$("#recitationSelect").value){
      $("#audioStatus").textContent="انتهت السورة. اختر القارئ والتلاوة للانتقال للسورة التالية.";
      return;
    }
    select.value=String(next);
    $("#audioStatus").textContent="انتهت السورة؛ جارٍ تشغيل السورة التالية بالترتيب: "+(state.surahs.find(s=>s.number===next)?.name||next);
    await playSelected();
  }finally{state.autoNextBusy=false}
}

async function navigatePlayerSurah(direction){
  if(state.manualSurahNavigationBusy)return;
  const select=$("#audioSurahSelect");
  const current=Number(select?.value||state.audioSurah)||0;
  const target=current+(direction<0?-1:1);
  if(!select||target<1||target>114){
    $("#audioStatus").textContent=target<1?"أنت بالفعل في أول سورة.":"أنت بالفعل في آخر سورة.";
    return;
  }
  if(!$("#recitationSelect").value){
    $("#audioStatus").textContent="اختر القارئ أولًا.";
    return;
  }
  state.manualSurahNavigationBusy=true;
  try{
    const plugin=nativeAudioPlugin();
    if(state.nativeAudioActive&&plugin){
      try{await plugin.stop({audioId:state.nativeAudioId});}catch(_){}
      if(state.nativeAudioPoll){clearInterval(state.nativeAudioPoll);state.nativeAudioPoll=null;}
      state.nativeAudioActive=false;
    }
    const player=$("#audioPlayer");
    if(player&&!player.paused)player.pause();
    select.value=String(target);
    $("#audioStatus").textContent="جارٍ تشغيل سورة "+(state.surahs.find(s=>s.number===target)?.name||target)+"…";
    await playSelected();
  }catch(error){
    $("#audioStatus").textContent="تعذر الانتقال للسورة: "+(error?.message||"حاول مرة أخرى.");
  }finally{
    state.manualSurahNavigationBusy=false;
  }
}
async function seekAudioAyah(direction){
  try{
    const plugin=nativeAudioPlugin();
    const native=!!(state.nativeAudioActive&&plugin);
    const player=$("#audioPlayer");
    if(!native&&!player.src){
      $("#audioStatus").textContent="ابدأ تشغيل التلاوة أولًا.";
      return;
    }
    let currentTime=0;
    if(native){
      const result=await plugin.getCurrentTime({audioId:state.nativeAudioId});
      currentTime=Math.max(0,Number(result.currentTime)||0);
    }else currentTime=Math.max(0,Number(player.currentTime)||0);

    let targetAyah=0,targetSeconds=0;
    const timings=state.ayahTimings;
    if(timings.length){
      let currentIndex=timings.findIndex(row=>currentTime*1000>=row[1]&&currentTime*1000<row[2]);
      if(currentIndex<0){
        for(let i=0;i<timings.length;i++)if(timings[i][1]<=currentTime*1000)currentIndex=i;
        if(currentIndex<0)currentIndex=0;
      }
      const nextIndex=Math.max(0,Math.min(timings.length-1,currentIndex+(direction<0?-1:1)));
      targetAyah=Number(timings[nextIndex][0]);
      targetSeconds=Math.max(0,Number(timings[nextIndex][1])/1000);
    }else{
      const count=state.currentAyahs.length;
      const duration=native?Number(state.playerDuration):Number(player.duration);
      if(!count||!Number.isFinite(duration)||duration<=0){
        $("#audioStatus").textContent="تعذر تحديد مواضع الآيات في هذا التسجيل.";
        return;
      }
      const currentIndex=Math.max(0,Math.min(count-1,Math.floor(currentTime/duration*count)));
      const nextIndex=Math.max(0,Math.min(count-1,currentIndex+(direction<0?-1:1)));
      targetAyah=nextIndex+1;
      targetSeconds=duration*nextIndex/count;
    }
    if(native){
      await plugin.seek({audioId:state.nativeAudioId,timeInSeconds:targetSeconds});
      const result=await plugin.getCurrentTime({audioId:state.nativeAudioId});
      updatePlayerProgress(Number(result.currentTime)||targetSeconds,state.playerDuration);
    }else{
      player.currentTime=targetSeconds;
      updatePlayerProgress(targetSeconds,player.duration);
    }
    showAudioAyah(targetAyah);
    $("#audioStatus").textContent="الآية "+targetAyah;
  }catch(error){
    $("#audioStatus").textContent="تعذر الانتقال بين الآيات: "+(error?.message||"حاول مرة أخرى.");
  }
}
function setAudioStatusWithCredit(message,credit){
  $("#audioStatus").textContent=message;
}
async function playSelected(){
  const code=$("#recitationSelect").value,n=Number($("#audioSurahSelect").value);
  if(!code||!n){$("#audioStatus").textContent="اختر القارئ ثم الرواية والسورة أولًا.";return}
  $("#audioStatus").textContent="جارٍ تجهيز التلاوة…";
  try{
    const selectedRecitation=state.recitations.find(r=>r.code===code);
    let audioData,timingResult,textResult,credit=null,url=null;
    const textPromise=state.audioSurah===n&&state.currentAyahs.length?Promise.resolve({cached:true}):api("/surahs/"+n+"/text?coordinates=hafs");
    if(selectedRecitation?.source==="way2quran"){
      [audioData,textResult]=await Promise.allSettled([
        way2quranApi("/audio/"+encodeURIComponent(selectedRecitation.reciterSlug)+"/"+encodeURIComponent(selectedRecitation.recitationSlug)+"/"+n),
        textPromise
      ]);
      url=audioData.status==="fulfilled"?audioData.value.data?.url:null;
      credit=audioData.status==="fulfilled"?audioData.value.data?.credit:null;
      timingResult={status:"rejected"};
    }else{
      [audioData,timingResult,textResult]=await Promise.allSettled([
        api("/recitations/"+code+"/surahs/"+n),
        api("/recitations/"+code.split("/").map(encodeURIComponent).join("/")+"/surahs/"+n+"/ayah-timings?all=true"),
        textPromise
      ]);
      url=audioData.status==="fulfilled"?audioData.value.data?.files?.original?.url:null;
    }
    if(!url)throw new Error("لا تتوفر هذه السورة ضمن تسجيل القارئ المختار.");
    state.currentAudioUrl=url;
    if(textResult.status==="fulfilled"&&!textResult.value.cached)state.currentAyahs=textAyahs(textResult.value);
    if(!state.currentAyahs.length)throw new Error("تعذر تحميل نص الآيات لعرضها أثناء التلاوة.");
    state.audioSurah=n;state.activeAudioAyah=0;state.ayahTimings=[];
    if(timingResult?.status==="fulfilled"){
      const timingData=timingResult.value.data??timingResult.value;
      const rows=Array.isArray(timingData)?timingData:(timingData?.ayahs??timingData?.timings??timingData?.verses);
      state.ayahTimings=normalizeAyahTimings(rows);
    }
    const reciterName=state.selectedReciter?.name||state.selectedReciter?.name_latin||"قارئ";
    const surahName=state.surahs.find(s=>s.number===n)?.name||"القرآن الكريم";
    showAudioAyah(state.ayahTimings.length?Number(state.ayahTimings[0][0]):1);
    openAudioScreen(reciterName,surahName);
    const plugin=nativeAudioPlugin();
    if(plugin){
      try{
        await startNativeAudio(url,reciterName,surahName);
        setAudioStatusWithCredit("التلاوة تعمل.",credit);
        return;
      }catch(nativeError){
        state.nativeAudioActive=false;
        $("#nativeAudioControls").hidden=true;
        $("#audioPlayer").hidden=false;
        $("#audioStatus").textContent="تعذر تشغيل الخدمة الخلفية؛ تم التحويل للمشغّل العادي. "+(nativeError.message||"");
      }
    }
    const player=$("#audioPlayer");
    player.addEventListener("loadedmetadata",()=>updatePlayerProgress(player.currentTime,player.duration),{once:true});
    player.addEventListener("durationchange",()=>updatePlayerProgress(player.currentTime,player.duration));
    player.src=url;player.load();
    await player.play();
    syncPlayerButton(true);
    setAudioStatusWithCredit("التلاوة تعمل.",credit);
  }catch(e){$("#audioStatus").textContent=e.message||"تعذر تشغيل التلاوة."}
}
$("#searchInput").addEventListener("input",renderSurahs);
$("#globalAyahSearchButton").addEventListener("click",searchAllAyahs);
$("#globalAyahSearchInput").addEventListener("keydown",e=>{if(e.key==="Enter")searchAllAyahs()});
$("#ayahSearchButton").addEventListener("click",searchAyah);
$("#ayahSearchInput").addEventListener("keydown",e=>{if(e.key==="Enter")searchAyah()});
$("#themeButton").addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("quran-theme",document.body.classList.contains("dark")?"dark":"light")});
$("#continueButton").addEventListener("click",()=>state.last&&openSurah(state.last.number,state.last.ayah||1));
$("#reciterSearch").addEventListener("input",()=>{reciterVisibleCount=60;renderReciterResults()});
$("#reciterSelect").addEventListener("change",e=>e.target.value?loadRecitations(e.target.value):($("#recitationSelect").disabled=true));
$("#recitationSelect").addEventListener("change",()=>{const code=$("#recitationSelect").value;$("#recitationOptions").querySelectorAll(".recitation-card").forEach(card=>{const active=card.dataset.code===code;card.classList.toggle("is-selected",active);card.querySelector(".recitation-check").textContent=active?"●":"○"});if(code&&$("#audioSurahSelect").value)playSelected()});
$("#audioSurahSelect").addEventListener("change",()=>{if($("#recitationSelect").value)playSelected()});
$("#audioPlayer").addEventListener("timeupdate",()=>{
  syncAudioAyah();
  updatePlayerProgress($("#audioPlayer").currentTime,$("#audioPlayer").duration);
});
$("#audioPlayer").addEventListener("play",()=>syncPlayerButton(true));
$("#audioPlayer").addEventListener("pause",()=>syncPlayerButton(false));
$("#audioPlayer").addEventListener("ended",()=>{if(state.repeatCurrentSurah){$("#audioPlayer").currentTime=0;$("#audioPlayer").play().catch(()=>{});return}playNextSurahAfterEnd().catch(error=>$("#audioStatus").textContent="انتهت السورة، وتعذر تشغيل التالية: "+(error.message||""))});
$("#nativeAudioToggle").addEventListener("click",toggleNativeAudio);
$("#closeAudioScreen").addEventListener("click",()=>closeAudioScreen(true));
window.addEventListener("popstate",()=>{if(state.playerScreenOpen)closeAudioScreen(false)});
$("#screenPlayPause").addEventListener("click",()=>togglePlayerPlayback().catch(e=>$("#audioStatus").textContent=e.message||"تعذر التحكم في الصوت."));
$("#screenPrevAyah").addEventListener("click",()=>navigatePlayerSurah(-1));
$("#screenNextAyah").addEventListener("click",()=>navigatePlayerSurah(1));
$("#screenSeek").addEventListener("pointerdown",()=>{state.playerSeeking=true;});
$("#screenSeek").addEventListener("input",e=>{
  const value=Number(e.target.value)||0;
  $("#screenCurrentTime").textContent=formatAudioTime(value);
});
$("#screenSeek").addEventListener("change",e=>seekPlayerTo(e.target.value).catch(error=>{
  state.playerSeeking=false;
  $("#audioStatus").textContent="تعذر تقديم التلاوة: "+(error?.message||"حاول مرة أخرى.");
}));
$("#screenSpeed").addEventListener("click",async()=>{
  const speeds=[1,1.25,1.5,1.75,2],i=speeds.indexOf(state.playerSpeed);
  const nextSpeed=speeds[(i+1)%speeds.length];
  try{
    if(state.nativeAudioActive)await nativeAudioPlugin().setRate({audioId:state.nativeAudioId,rate:nextSpeed});
    else $("#audioPlayer").playbackRate=nextSpeed;
    state.playerSpeed=nextSpeed;
    $("#screenSpeed").textContent=state.playerSpeed+"x";
    $("#audioStatus").textContent="سرعة التلاوة: "+state.playerSpeed+"x";
  }catch(error){$("#audioStatus").textContent="تعذر تغيير سرعة التلاوة: "+(error.message||"")}
});
$("#playerSettingsQuick").addEventListener("click",()=>$("#playerMoreButton").click());
$("#playerMoreButton").addEventListener("click",()=>{
  const menu=$("#playerOptionsMenu");
  if(menu)menu.hidden=!menu.hidden;
});
$("#playerOptionsMenu").addEventListener("click",async e=>{
  const action=e.target.closest("[data-player-action]")?.dataset.playerAction;
  if(!action)return;
  $("#playerOptionsMenu").hidden=true;
  const reciter=$("#screenReciterName").textContent||"قارئ القرآن الكريم";
  const surah=$("#screenSurahName").textContent||"السورة الحالية";
  if(action==="reciter-info"){alert("القارئ: "+reciter);return}
  if(action==="surah-info"){
    const row=state.surahs.find(x=>x.number===state.audioSurah);
    alert("السورة: "+surah+"\\nعدد الآيات: "+(row?.ayah_count??"غير متاح")+"\\nترتيبها في المصحف: "+(state.audioSurah||"—"));
    return;
  }
  if(action==="share"){
    if(!state.currentAudioUrl){$("#audioStatus").textContent="لا يوجد رابط تلاوة للمشاركة.";return}
    try{
      if(navigator.share)await navigator.share({title:surah+" - "+reciter,text:"تلاوة "+surah+" بصوت "+reciter,url:state.currentAudioUrl});
      else if(navigator.clipboard){await navigator.clipboard.writeText(state.currentAudioUrl);$("#audioStatus").textContent="تم نسخ رابط التلاوة."}
      else $("#audioStatus").textContent="المشاركة غير متاحة على هذا الجهاز.";
    }catch(error){if(error?.name!=="AbortError")$("#audioStatus").textContent="تعذرت مشاركة التلاوة."}
    return;
  }
  if(action==="choose-surah"){
    closeAudioScreen(true);
    $("#audioSurahSelect").focus();
    $("#audioSurahSelect").click();
    return;
  }
  if(action==="repeat"){
    state.repeatCurrentSurah=!state.repeatCurrentSurah;
    const button=$("#repeatCurrentSurah");
    button.textContent=state.repeatCurrentSurah?"إيقاف تكرار السورة":"تكرار السورة";
    $("#audioStatus").textContent=state.repeatCurrentSurah?"سيتم تكرار السورة الحالية عند انتهائها.":"تم إيقاف تكرار السورة.";
    return;
  }
  if(action==="download"){await downloadCurrentSurah();return}
});
async function downloadCurrentSurah(){
  const url=state.currentAudioUrl;
  if(!url){$("#audioStatus").textContent="اختر قارئًا وسورة أولًا.";return}
  if(url.includes("youtube")||state.recitations.find(r=>r.code===$("#recitationSelect").value)?.source==="youtube"){
    $("#audioStatus").textContent="تحميل تسجيلات YouTube غير متاح من داخل التطبيق.";
    return;
  }
  const surahName=$("#screenSurahName").textContent||"surah";
  const reciterName=$("#screenReciterName").textContent||"reciter";
  const safeName=value=>String(value).replace(/[\\/:*?"<>|]/g,"-").trim().replace(/\\s+/g,"_");
  const path="Quran/Downloads/"+safeName(surahName)+"_"+safeName(reciterName)+".mp3";
  const fs=window.QuranFileSystem;
  const button=$("#downloadSurahButton");
  button.disabled=true;
  button.textContent="جارٍ التحميل…";
  $("#audioStatus").textContent="جارٍ تحميل السورة إلى الجهاز…";
  let listener=null;
  try{
    if(fs?.Filesystem){
      listener=await fs.Filesystem.addListener("progress",event=>{
        if(event?.lengthComputable&&event.total>0){
          const percent=Math.min(100,Math.round(event.bytes/event.total*100));
          $("#audioStatus").textContent="جارٍ تحميل السورة… "+percent+"%";
          button.textContent=percent+"%";
        }
      });
      await fs.Filesystem.mkdir({path:"Quran/Downloads",directory:fs.Directory.Documents,recursive:true}).catch(()=>{});
      const result=await fs.Filesystem.downloadFile({url,path,directory:fs.Directory.Documents,progress:true});
      $("#audioStatus").textContent="اكتمل التحميل. حُفظ الملف في Documents/Quran/Downloads.";recordDownload(path.split("/").pop());
      button.textContent="تم التحميل ✓";
      return result;
    }
    const response=await fetch(url);
    if(!response.ok)throw new Error("HTTP "+response.status);
    const blob=await response.blob();
    const objectUrl=URL.createObjectURL(blob);
    const anchor=document.createElement("a");
    anchor.href=objectUrl;anchor.download=path.split("/").pop();document.body.appendChild(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);
    $("#audioStatus").textContent="بدأ تنزيل السورة.";recordDownload(path.split("/").pop());
  }catch(error){
    $("#audioStatus").textContent="تعذر حفظ السورة على الجهاز: "+(error.message||"تحقق من مساحة التخزين والاتصال.");
    button.textContent="إعادة المحاولة";
  }finally{
    if(listener)listener.remove();
    button.disabled=false;
    if(button.textContent==="جارٍ التحميل…")button.textContent="تحميل السورة";
  }
}

$("#playerFavorite").addEventListener("click",()=>{const b=$("#playerFavorite");b.textContent=b.textContent==="☆"?"★":"☆";});
$("#screenVolumeLevel").addEventListener("input",e=>{
  const volume=Math.max(0,Math.min(1,Number(e.target.value)));
  state.playerVolume=volume;
  $("#audioPlayer").volume=volume;
  $("#audioPlayer").muted=volume===0;
  $("#screenVolumeValue").textContent=Math.round(volume*100)+"%";
  $("#screenVolume").textContent=volume===0?"◖×":"◖))";
  if(state.nativeAudioActive){nativeAudioPlugin().setVolume({audioId:state.nativeAudioId,volume}).catch(error=>{$("#audioStatus").textContent="تعذر تغيير مستوى الصوت: "+(error.message||"")});}
});
$("#screenVolume").addEventListener("click",()=>{
  const slider=$("#screenVolumeLevel");
  slider.value=Number(slider.value)>0?"0":"1";
  slider.dispatchEvent(new Event("input",{bubbles:true}));
});
$("#screenQuran").addEventListener("click",openPlayerAyahOverlay);
$("#closePlayerAyah").addEventListener("click",()=>{$("#playerAyahOverlay").hidden=true;});
$("#playerAyahOverlay").addEventListener("click",event=>{if(event.target.id==="playerAyahOverlay")event.currentTarget.hidden=true;});
$("#closeReader").addEventListener("click",()=>{
  document.body.classList.remove("reading-open");
  setAppView("index");
  $("#reader").classList.add("hidden");
  history.replaceState(null,"",location.pathname+location.search);
});
$("#screenCast").addEventListener("click",()=>$("#audioStatus").textContent="استخدم قائمة الأجهزة المتصلة في إعدادات الصوت بهاتفك.");
 $("#screenQueue").addEventListener("click",()=>setAppView("library"));
$("#nativeAudioSeek").addEventListener("change",async e=>{
  if(!state.nativeAudioActive)return;
  const seconds=Number(e.target.value)||0;
  try{await nativeAudioPlugin().seek({audioId:state.nativeAudioId,timeInSeconds:seconds});}catch(_){}
});
$("#audioPrevAyah").addEventListener("click",()=>navigatePlayerSurah(-1));
$("#audioNextAyah").addEventListener("click",()=>navigatePlayerSurah(1));
$("#saveBookmark").addEventListener("click",()=>{if(!state.currentSurah)return;const n=state.currentSurah;state.bookmarks=state.bookmarks.filter(b=>b.number!==n);state.bookmarks.push({number:n,name:state.surahs.find(s=>s.number===n)?.name});localStorage.setItem("quran-bookmarks",JSON.stringify(state.bookmarks));$("#saveBookmark").textContent="★ محفوظ"});
$("#bookmarkButton").addEventListener("click",()=>{if(!state.bookmarks.length){alert("لا توجد مواضع محفوظة بعد.");return}openSurah(state.bookmarks[state.bookmarks.length-1].number)});
$("#prevSurah").addEventListener("click",()=>state.currentSurah>1&&openSurah(state.currentSurah-1));
$("#nextSurah").addEventListener("click",()=>state.currentSurah<114&&openSurah(state.currentSurah+1));
$("#juzSelect").addEventListener("change",e=>openDivision("juz",e.target.value));
$("#hizbSelect").addEventListener("change",e=>openDivision("hizb",e.target.value));
$("#rubSelect").addEventListener("change",e=>openDivision("rub",e.target.value));
$("#homeSearch").addEventListener("input",e=>{
  const value=e.target.value;
  $("#searchInput").value=value;renderSurahs();
  $("#reciterSearch").value=value;renderReciterResults();
});

const AMBIENT_TRACKS={
 fire:{name:"صوت النار",url:"https://commons.wikimedia.org/wiki/Special:Redirect/file/Fire_Crackle.wav",credit:"Dma62 · CC0 1.0"},
 rain:{name:"صوت المطر",url:"https://commons.wikimedia.org/wiki/Special:Redirect/file/Rain_thunder_and_birds.ogg",credit:"ezwa · الملكية العامة"},
 birds:{name:"الطيور والنسيم",url:"https://commons.wikimedia.org/wiki/Special:Redirect/file/Gentle_breeze_and_birds_singing.ogg",credit:"ezwa · الملكية العامة"},
 forest:{name:"أجواء الغابة",url:"https://commons.wikimedia.org/wiki/Special:Redirect/file/20090610_0_ambience.ogg",credit:"nille · الملكية العامة"},
 waves:{name:"أمواج البحر",url:"https://commons.wikimedia.org/wiki/Special:Redirect/file/Waves.ogg",credit:"Wikimedia Commons · راجع صفحة الملف للترخيص"}
};
function readLocalList(key){try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value:[]}catch(_){return[]}}
function saveLocalList(key,value){localStorage.setItem(key,JSON.stringify(value))}
function renderLibrary(){
 const playlist=readLocalList("quran-playlists"),downloads=readLocalList("quran-download-history"),stats=JSON.parse(localStorage.getItem("quran-listen-stats")||'{"seconds":0,"sessions":0,"surahs":[]}');
 const list=$("#playlistList"),historyBox=$("#downloadHistory");
 list.innerHTML=playlist.length?playlist.map((item,i)=>'<div class="library-row"><span>♫</span><div class="library-row-copy"><strong>'+escapeHtml(item.surahName)+' — '+escapeHtml(item.reciterName)+'</strong><small>أضيفت إلى قائمة التشغيل</small></div><button type="button" data-playlist-play="'+i+'">اختيار</button><button type="button" data-playlist-remove="'+i+'">حذف</button></div>').join(""):'<p class="muted small">لم تضف تلاوات إلى القائمة بعد.</p>';
 historyBox.innerHTML=downloads.length?downloads.slice().reverse().map(item=>'<div class="library-row"><span>⬇</span><div class="library-row-copy"><strong>'+escapeHtml(item.name)+'</strong><small>'+escapeHtml(item.date||"تم التنزيل")+'</small></div></div>').join(""):'<p class="muted small">لا توجد تنزيلات مسجلة بعد.</p>';
 $("#statMinutes").textContent=Math.floor((stats.seconds||0)/60).toLocaleString("ar");
 $("#statSessions").textContent=(stats.sessions||0).toLocaleString("ar");
 $("#statSurahs").textContent=(stats.surahs||[]).length.toLocaleString("ar");
 list.querySelectorAll("[data-playlist-remove]").forEach(b=>b.addEventListener("click",()=>{const rows=readLocalList("quran-playlists");rows.splice(Number(b.dataset.playlistRemove),1);saveLocalList("quran-playlists",rows);renderLibrary()}));
 list.querySelectorAll("[data-playlist-play]").forEach(b=>b.addEventListener("click",()=>{const item=readLocalList("quran-playlists")[Number(b.dataset.playlistPlay)];if(!item)return;setAppView("player");if(item.recitationCode)$("#recitationSelect").value=item.recitationCode;if(item.surah)$("#audioSurahSelect").value=String(item.surah);playSelected()}));
}
function recordDownload(name){
 const rows=readLocalList("quran-download-history");
 rows.push({name,date:new Date().toLocaleString("ar-EG")});
 saveLocalList("quran-download-history",rows.slice(-100));
 renderLibrary();
}
function recordListening(seconds){
 const delta=Math.max(0,Math.min(5,Number(seconds)||0));if(!delta)return;
 const stats=JSON.parse(localStorage.getItem("quran-listen-stats")||'{"seconds":0,"sessions":0,"surahs":[]}');
 stats.seconds=(stats.seconds||0)+delta;
 if(state.audioSurah&&!stats.surahs.includes(state.audioSurah))stats.surahs.push(state.audioSurah);
 localStorage.setItem("quran-listen-stats",JSON.stringify(stats));
}
let lastTrackedAudioTime=0;
const NATIVE_AMBIENT_ID="quran-ambient";
let nativeAmbientReady=false;
let nativeAmbientStarting=false;
async function stopNativeAmbient(destroy=false){
 const plugin=nativeAudioPlugin();
 if(plugin){
  try{await plugin.pause({audioId:NATIVE_AMBIENT_ID})}catch(_){}
  if(destroy){
   try{await plugin.stop({audioId:NATIVE_AMBIENT_ID})}catch(_){}
   try{await plugin.destroy({audioId:NATIVE_AMBIENT_ID})}catch(_){}
   nativeAmbientReady=false;
  }
 }
 const ambient=$("#ambientAudio");
 if(ambient&&!ambient.paused)ambient.pause();
}
async function startNativeAmbient(){
 const plugin=nativeAudioPlugin(),ambient=$("#ambientAudio"),key=ambient?.dataset.track,track=AMBIENT_TRACKS[key];
 if(!plugin||!state.nativeAudioActive||!track||!ambient)return false;
 if(nativeAmbientStarting)return false;
 nativeAmbientStarting=true;
 try{
  await stopNativeAmbient(true);
  let markAmbientReady;
  const ambientReady=new Promise(resolve=>{markAmbientReady=resolve;});
  await plugin.create({
   audioId:NATIVE_AMBIENT_ID,audioSource:track.url,
   friendlyTitle:track.name,useForNotification:false,
   isBackgroundMusic:true,loop:true
  });
  await plugin.onAudioReady({audioId:NATIVE_AMBIENT_ID},()=>markAmbientReady());
  await plugin.initialize({audioId:NATIVE_AMBIENT_ID});
  await Promise.race([ambientReady,new Promise(resolve=>setTimeout(resolve,12000))]);
  // The secondary player can reject setVolume on some Android devices.
  // Keep its native default volume (full level) and never block playback on volume control.
  await plugin.play({audioId:NATIVE_AMBIENT_ID});
  const playing=await plugin.isPlaying({audioId:NATIVE_AMBIENT_ID});
  if(!playing.isPlaying)throw new Error("لم يبدأ تشغيل المؤثر الصوتي");
  nativeAmbientReady=true;
  ambient.pause();
  $("#ambientStatus").textContent="يعمل مع التلاوة: "+track.name+" · مستوى صوت مرتفع";
  return true;
 }catch(error){
  nativeAmbientReady=false;
  $("#ambientStatus").textContent="تعذر تشغيل المؤثر مع التلاوة: "+(error?.message||"تحقق من الاتصال ثم أعد المحاولة.");
  return false;
 }finally{nativeAmbientStarting=false}
}
function setupLibraryFeatures(){
 const ambient=$("#ambientAudio");
 document.querySelectorAll("[data-ambient]").forEach(button=>button.addEventListener("click",async()=>{
  const key=button.dataset.ambient,track=AMBIENT_TRACKS[key];if(!track)return;
  const same=ambient.dataset.track===key;
  const native=nativeAudioPlugin();
  if(same&&((native&&nativeAmbientReady)||(!native&&!ambient.paused))){
   await stopNativeAmbient(false);ambient.pause();
   document.querySelectorAll("[data-ambient]").forEach(x=>x.classList.remove("active"));
   $("#ambientStatus").textContent="تم إيقاف "+track.name;return;
  }
  ambient.pause();
  ambient.dataset.track=key;
  document.querySelectorAll("[data-ambient]").forEach(x=>x.classList.toggle("active",x===button));
  if(native&&state.nativeAudioActive){
   await stopNativeAmbient(true);
   const ok=await startNativeAmbient();
   if(!ok)button.classList.remove("active");
   return;
  }
  try{
   ambient.src=track.url;await ambient.play();
   $("#ambientStatus").textContent="يعمل الآن: "+track.name+" · "+track.credit+" — سيستمر مع التلاوة عند تشغيلها.";
  }catch(error){
   $("#ambientStatus").textContent="تعذر تشغيل الصوت. تحقق من الاتصال ثم اضغط مرة أخرى.";
   button.classList.remove("active");
  }
 }));
 $("#stopAmbient").addEventListener("click",async()=>{
  await stopNativeAmbient(true);
  ambient.pause();ambient.removeAttribute("src");ambient.load();
  document.querySelectorAll("[data-ambient]").forEach(x=>x.classList.remove("active"));
  $("#ambientStatus").textContent="تم إيقاف أصوات الطبيعة.";
 });
 $("#addCurrentToPlaylist").addEventListener("click",()=>{
  const code=$("#recitationSelect").value,surah=Number($("#audioSurahSelect").value);
  if(!code||!surah){$("#ambientStatus").textContent="اختر قارئًا وتلاوة وسورة أولًا.";return}
  const item={recitationCode:code,surah,surahName:$("#screenSurahName").textContent||state.surahs.find(x=>x.number===surah)?.name||"سورة",reciterName:$("#screenReciterName").textContent||state.selectedReciter?.name||"قارئ"};
  const rows=readLocalList("quran-playlists");if(!rows.some(x=>x.recitationCode===code&&x.surah===surah))rows.push(item);
  saveLocalList("quran-playlists",rows);renderLibrary();$("#ambientStatus").textContent="تمت إضافة التلاوة إلى قائمة التشغيل.";
 });
 $("#audioPlayer").addEventListener("timeupdate",()=>{
  const now=$("#audioPlayer").currentTime||0,delta=now-lastTrackedAudioTime;
  if(!$("#audioPlayer").paused&&delta>0&&delta<=5)recordListening(delta);
  lastTrackedAudioTime=now;
 });
 $("#audioPlayer").addEventListener("play",()=>{
  lastTrackedAudioTime=$("#audioPlayer").currentTime||0;
  const stats=JSON.parse(localStorage.getItem("quran-listen-stats")||'{"seconds":0,"sessions":0,"surahs":[]}');
  stats.sessions=(stats.sessions||0)+1;
  localStorage.setItem("quran-listen-stats",JSON.stringify(stats));
 });
 renderLibrary();
 const language=$("#dashboardLanguage"),theme=$("#dashboardTheme");
 if(language){language.value=localStorage.getItem("quran-dashboard-language")||"ar";language.addEventListener("change",()=>{localStorage.setItem("quran-dashboard-language",language.value);document.documentElement.lang=language.value;document.documentElement.dir=language.value==="ar"?"rtl":"ltr";$("#dashboardSettingsStatus").textContent=language.value==="en"?"Language preference saved. Quran text remains in its original language.":"تم حفظ تفضيل اللغة. يظل نص القرآن بلغته الأصلية.";});}
 if(theme){theme.value=localStorage.getItem("quran-dashboard-theme")||"dark";theme.addEventListener("change",()=>{const value=theme.value;localStorage.setItem("quran-dashboard-theme",value);document.body.classList.toggle("dashboard-light",value==="light");document.body.classList.toggle("dashboard-system",value==="system");$("#dashboardSettingsStatus").textContent="تم حفظ إعداد المظهر.";});if(theme.value==="light")document.body.classList.add("dashboard-light");if(theme.value==="system")document.body.classList.add("dashboard-system");}
 document.querySelectorAll("[data-dashboard-scroll]").forEach(button=>button.addEventListener("click",()=>document.getElementById(button.dataset.dashboardScroll)?.scrollIntoView({behavior:"smooth",block:"start"})));
 $("#installAmbientSounds")?.addEventListener("click",async()=>{const status=$("#ambientInstallStatus"),button=$("#installAmbientSounds");if(!("caches" in window)){status.textContent="التخزين دون اتصال غير مدعوم على هذا الجهاز.";return;}button.disabled=true;status.textContent="جارٍ حفظ الأصوات على الجهاز…";let saved=0,failed=0;try{const cache=await caches.open("quran-ambient-v1");for(const track of Object.values(AMBIENT_TRACKS)){try{const response=await fetch(track.url,{mode:"cors"});if(!response.ok||response.type==="opaque")throw new Error("unavailable");await cache.put(track.url,response.clone());saved++;}catch(_){failed++;}}status.textContent=saved===5?"تم حفظ الأصوات الخمسة على الجهاز.":("تم حفظ "+saved+" من 5 أصوات. تعذر حفظ "+failed+"؛ تحقق من الاتصال أو مصدر الصوت.");}catch(_){status.textContent="تعذر تثبيت الأصوات. حاول مرة أخرى مع اتصال إنترنت.";}finally{button.disabled=false;}});
}
function setAppView(view){
  const allowed=["index","reader","player","library"];
  if(!allowed.includes(view))view="index";
  document.body.dataset.view=view;
  if(view==="library"){ $("#libraryPanel").hidden=false; } else { $("#libraryPanel").hidden=true; }
  if(view==="reader"){
    document.body.classList.add("reading-open");
    $("#reader").classList.remove("hidden");
    if(!state.currentSurah){
      $("#readerTitle").textContent="القرآن الكريم";
      $("#readerMeta").textContent="اختر سورة لبدء القراءة";
      $("#ayahText").innerHTML="<div class=\"reader-empty-state\"><span>۞</span><strong>ابدأ قراءة القرآن</strong><p>اختر سورة من الفهرس، وستظهر الآيات هنا في صفحة مستقلة.</p><button id=\"readerChooseSurah\" type=\"button\" class=\"outline-button\">الانتقال إلى فهرس السور</button></div>";
      $("#readerChooseSurah").addEventListener("click",()=>setAppView("index"));
    }
  }else{document.body.classList.remove("reading-open");}
  document.querySelectorAll(".app-tabbar [data-view]").forEach(button=>{
    const active=button.dataset.view===view;
    button.classList.toggle("tab-active",active);
    button.setAttribute("aria-current",active?"page":"false");
  });
  window.scrollTo({top:0,behavior:"instant"});
}
document.querySelectorAll(".app-tabbar [data-view]").forEach(button=>button.addEventListener("click",()=>{
  if(button.dataset.view==="reader"&&state.last&&!state.currentSurah){openSurah(state.last.number,state.last.ayah||1);return;}
  if(button.dataset.view==="player"&&state.playerScreenOpen){$("#audioPlayerScreen").hidden=false;return;}
  setAppView(button.dataset.view);
}));
document.querySelectorAll("[data-scroll]").forEach(button=>button.addEventListener("click",()=>{
  const target=button.dataset.scroll;
  if(target==="audioPanel"){setAppView("player");return;}
  if(target==="surahList"){setAppView("index");$("#surahList").scrollIntoView({behavior:"smooth",block:"start"});return;}
  if(target==="recitersHome"){setAppView("player");return;}
  const el=document.getElementById(target);
  if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
}));
$("#themeButtonHero").addEventListener("click",()=>$("#themeButton").click());
$("#bookmarkButtonHero").addEventListener("click",()=>$("#bookmarkButton").click());
$("#homeFavorites").addEventListener("click",()=>$("#bookmarkButton").click());
if(localStorage.getItem("quran-theme")==="dark")document.body.classList.add("dark");
setupLibraryFeatures();updateContinue();setAppView("index");loadSurahs();loadReciters();loadDivisionIndexes();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
