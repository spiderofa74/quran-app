# مصادر النص والتلاوات والفهرسة

## النص القرآني
- واجهة نص السور الحالية: MP3Quran API v4، المسار الموثق `GET /v4/surahs/{number}/text`.
- المصدر المرجعي المطلوب اعتماده للتوزيع النصي النهائي: Tanzil Quran Text (Uthmani 1.1).
- شروط Tanzil: نسخ حرفي دون تغيير، مع ذكر المصدر ورابطه وإبقاء إشعار الحقوق. راجع https://tanzil.net/pub/download/ و https://tanzil.net/docs/download قبل تضمين ملف النص داخل الحزمة.
- لا تُجرى أي معالجة تلقائية تغيّر الرسم أو التشكيل أو علامات الوقف. أي نسخة محلية يجب مقارنتها آليًا مع الأصل ومراجعتها قبل الإصدار.

## فهرس الأجزاء والأحزاب والأرباع
- يستخدم التطبيق مكتبة `quran-meta` الإصدار 7.1.0، مدخل رواية حفص: https://github.com/quran-center/quran-meta
- المكتبة توفر بيانات 30 جزءًا و60 حزبًا و240 ربع حزب، وتوضح أن قوائمها تمت مقاطعتها مع مصادر منشورة معروفة، منها مجمع الملك فهد لطباعة المصحف الشريف وTanzil وAlQuran Cloud وQuranpedia.
- الترخيص المعلن للمكتبة MIT. يحمّل التطبيق نسخة محددة الإصدار من مدخل Hafs عبر jsDelivr: https://cdn.jsdelivr.net/npm/quran-meta@7.1.0/hafs/+esm
- يتحقق التطبيق من الأعداد: 114 سورة و6236 آية و30 جزءًا و60 حزبًا و240 ربعًا، ويعطّل الفهرس إذا تعذر تحميل البيانات أو فشل التحقق.

## التلاوات
- MP3Quran API v4: https://docs.mp3quran.net/
- روابط الصوت تبقى مستضافة لدى مزودها، ولا ينسخ التطبيق ملفات الصوت إلى المستودع.

## مصدر إضافي للتلاوات
- Way2Quran Public API v1: https://way2quran.com/en/developers — يستخدم التطبيق فهرس القراء والتلاوات وروابط السور المباشرة عند توفرها، مع إظهار رابط واسم المصدر عند تشغيل الصوت.
- شروط Way2Quran: يجب إظهار الإسناد إلى Way2Quran ورابط صفحة القارئ، ويُمنع نسخ ملفات الصوت أو إعادة استضافتها أو إعادة توزيعها. تُبث الملفات من نطاق media.way2quran.com فقط.
- بعض القراء قد تتوفر لهم سور محددة فقط؛ لا يفترض التطبيق اكتمال المصحف ما لم يذكر المصدر السور المتاحة.
- حسن فهمي العدني: أُضيف تلاوة سورة إبراهيم كاملة من القناة الرسمية للقارئ داخل واجهة التطبيق عبر مشغّل YouTube المضمّن (الفيديو: https://www.youtube.com/watch?v=E4O_5AHJ3EE، القناة: https://www.youtube.com/@123-o6o8i). هذا مقطع محدد وليس ختمة كاملة أو رابط MP3 مباشر؛ يظل الفيديو مستضافًا لدى YouTube ولا يعيد التطبيق استضافته.

## تنبيه إصدار
الواجهة الحالية تستدعي نص السورة من MP3Quran API. لم يتم بعد تضمين ملف Tanzil محليًا أو إكمال تدقيق مستقل لكل آية؛ لذلك لا تعتبر هذه النسخة إصدارًا قرآنيًا نهائيًا قبل استكمال مراجعة المصدر والترخيص واختبارات النص.

## أصوات الطبيعة (تسجيلات مستقلة)
- صوت النار: "Fire Crackle.wav" — Dma62، CC0 1.0، Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Fire_Crackle.wav
- المطر والرعد والطيور: "Rain thunder and birds.ogg" — ezwa، ملكية عامة، Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Rain_thunder_and_birds.ogg
- النسيم والطيور: "Gentle breeze and birds singing.ogg" — ezwa، ملكية عامة، Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Gentle_breeze_and_birds_singing.ogg
- أجواء الغابة: "20090610 0 ambience.ogg" — nille، ملكية عامة، Wikimedia Commons: https://commons.wikimedia.org/wiki/File:20090610_0_ambience.ogg
- أمواج البحر: "Waves.ogg" — Dsw4، ملكية عامة، Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Waves.ogg
- الأصوات تُبث من Wikimedia Commons ولا تُنسخ إلى ملفات التطبيق. يجب إبقاء بيانات النسب والتراخيص أعلاه عند إعادة الاستخدام.
