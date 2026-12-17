const themeButton=document.querySelector("#themeButton");
const searchInput=document.querySelector("#searchInput");
const surahList=document.querySelector("#surahList");

themeButton?.addEventListener("click",()=>{
  document.body.classList.toggle("dark");
  const enabled=document.body.classList.contains("dark");
  themeButton.setAttribute("aria-label",enabled?"تفعيل المظهر الفاتح":"تفعيل المظهر الداكن");
});

// لا نضع أسماء السور أو نصوص الآيات يدويًا هنا؛ ستُحمّل من مصدر قرآني موثوق بعد التحقق منه.
searchInput?.addEventListener("input",()=>{
  const query=searchInput.value.trim();
  if(!query){
    surahList.innerHTML='<div class="empty-state">سيتم عرض السور بعد ربط مصدر المصحف الموثوق.</div>';
    return;
  }
  surahList.innerHTML='<div class="empty-state">سيعمل البحث بعد إضافة بيانات السور الموثوقة.</div>';
});
