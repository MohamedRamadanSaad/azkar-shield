# Verified texts: Tuḥfat al-Aṭfāl and al-Muqaddima al-Jazariyya

Data: `matn-verified.json` (same folder). Every bayt has ṣadr and ʿajuz separately, fully vocalised, with status, variants and sources.

## Sources

| id | poem | source | edition / remarks |
|---|---|---|---|
| T_D | tuhfa | [تحفة الأطفال والغلمان في تجويد القرآن — بتعليق الشيخ علي محمد الضباع (المكتبة الشاملة، الكتاب 9632، ترقيم موافق للمطبوع)](https://shamela.ws/book/9632) | Printed edition annotated by ʿAlī Muḥammad al-Ḍabbāʿ, as digitised (vocalised) by al-Maktaba al-Shāmila; base text for the Tuhfa. |
| T_MU | tuhfa | [تحفة الأطفال والغلمان — ضبطها محمود محمد محمود مرسي (أبو سريع)، شبكة الألوكة 1443هـ (PDF)](https://www.alukah.net/library/0/151253/) | Fully vocalised ḍabṭ with footnotes on variants (cites al-Ḍabbāʿ and manuscript readings). PDF text layer unusable; read visually from page images. |
| T_W | tuhfa | [تحفة الأطفال في تجويد القرآن — ويكي مصدر](https://ar.wikisource.org/wiki/تحفة_الأطفال) | Vocalised, no edition named. |
| T_QP | tuhfa | [تُحْفَةُ الأَطْفَالِ وَالْغِلْمَانِ (ملف Word، كتبه ابن سالم) — قرآنبيديا](https://quranpedia.net/book-attachment/21539/79459) | Vocalised, numbered; anonymous typist; no edition named. |
| T_AL | tuhfa | [متن تحفة الأطفال للشيخ سليمان الجمزوري — شبكة الألوكة](https://www.alukah.net/sharia/0/57837/) | Lightly vocalised, numbered; no edition named. |
| T_JK | tuhfa | [OpenITI 1208SulaymanJamzuriAffandi.TuhfatAtfal.JK000963-ara1](https://raw.githubusercontent.com/OpenITI/1225AH/master/data/1208SulaymanJamzuriAffandi/1208SulaymanJamzuriAffandi.TuhfatAtfal/1208SulaymanJamzuriAffandi.TuhfatAtfal.JK000963-ara1) | Unvocalised (from Jāmiʿ al-Kutub); consonantal witness only. |
| J_Q | jazariyya | [المقدمة فيما على قارئ القرآن أن يعلمه (الجزرية) — تحقيق د. عبد المحسن بن محمد القاسم، متون طالب العلم، ط2 الرياض 1441هـ (المكتبة الشاملة، الكتاب 581)](https://shamela.ws/book/581) | Critical edition on 10 manuscripts incl. two read to Ibn al-Jazarī with his licence; full apparatus; 107 bayts; vocalised. Base text for the Jazariyya. |
| J_S | jazariyya | [نص الجزرية للشيخ أيمن سويد — منتديات مزامير آل داود (مع ملف PDF مطابق: «متن جزرية للجزري تحقيق الشيخ أيمن سويد» على archive.org)](https://mazameer.com/vb/threads/28055/) | Text of Dr Ayman Rushdī Suwayd's edition as transcribed online (vocalised, 109 numbered bayts). Same typing as https://archive.org/details/1_20191014_20191014_1022 (title page: تحقيق أيمن رشدي سويد). Transcription has typos; not the printed book itself. |
| J_M | jazariyya | [منظومة المقدمة فيما يجب على القارئ أن يعلمه (الجزرية) — دار المغني، ط1 1422هـ (المكتبة الشاملة، الكتاب 12093)](https://shamela.ws/book/12093) | Printed edition (Dār al-Mughnī), partially vocalised as digitised; ends at bayt 105 (no khātima). |
| J_W | jazariyya | [المقدمة الجزرية — ويكي مصدر](https://ar.wikisource.org/wiki/الجزرية) | Unvocalised; no edition named; lacks bayt 17. |

## Totals

- **tuhfa**: 61 bayts — 42 agreed, 19 variant. Base text: T_D (al-Ḍabbāʿ) with the emendations listed below.
- **jazariyya**: 109 bayts — 55 agreed, 54 variant. Base text: J_Q (al-Qāsim critical edition); bayts 107 and 109 from J_S (Suwayd).
- Jazariyya numbering follows Suwayd (109 bayts). Bayts 1–106 = J_Q 1–106; bayt 107 «أَبْيَاتُهَا قَافٌ وَزَايٌ…» is not in J_Q; bayt 108 = J_Q 107 (J_Q total = 107); bayt 109 «عَلَى النَّبِيِّ الْمُصْطَفَى وَآلِهِ…» is not in J_Q’s text (its apparatus lists it as an addition in one MS).

## Method and status rules

1. Each witness was downloaded, cleaned (tatweel, footnote markers, editorial quotes/punctuation removed) and aligned bayt by bayt.
2. Word-level comparison against the base text: consonantal differences → `lexical`; two different explicit vowels (or vowel vs sukūn, shadda vs sukūn) on the same letter → `vocalization`.
3. **Not counted as variants** (kept in `notes`): a mark present in one text and absent in another (partial vocalisation); purely orthographic spellings with the same pronunciation (لَاعْرَافِ/الاعْرَافِ, ابن/بن, يَبْلُو/يَبْلُوا, الثانِ/الثاني, ى for ي); and isolated digitisation slips of a single web text (garbled double marks, dropped rhyme alif, etc.). Each such case is listed in that bayt’s `notes`.
4. `status: "agreed"` = all collated witnesses agree letter for letter under rule 3. `status: "variant"` = at least one witness has a different word or a different explicit vowel. The adopted reading stays in `sadr`/`ajuz`; each variant gives `adopted`, `adopted_sources`, `reading`, `sources`, `kind`.
5. `adopted_sources` for a vocalisation variant lists only witnesses that actually print the adopted vocalisation.
6. `apparatus` (selected bayts) quotes readings reported in an edition’s footnotes (J_Q manuscript apparatus for the flagged Jazariyya spots; T_MU footnotes). These do not change the status.
7. T_MU (Mursī PDF) could not be text-extracted; its verse lines were read from page images. It is used as a witness only where listed (`T_MU_CHECKED` spots and its own variants).

## Flagged spots — findings

**tuhfa**

- 15: All witnesses: «قَدْ ضَمَّنْتُهَا». Only the Shamela text of al-Ḍabbāʿ adds a shadda on ض («قَد ضَّمَّنْتُهَا»). Adopted the plain form.
- 23: All witnesses read «وَلاتِّحَادِ» (lām al-jarr + اتحاد); none reads «وَالاتِّحَادِ». Agreed.
- 28: al-Ḍabbāʿ (Shamela): «وَاللاَّمُ … قَمَرِيَّهْ»; T_MU, T_W, T_QP: «وَاللاَّمَ … قَمْرِيَّهْ». The meter needs قَمْرِيَّهْ and naql in «الاُولَى». Adopted «وَاللاَّمَ الاُولَى سَمِّهَا قَمْرِيَّهْ».
- 52: All vocalised witnesses print «مَخَفَّفٌ» (fatḥa on mīm) — not a valid form; bayt 49 has «مُخَفَّفٌ» everywhere. Adopted «مُخَفَّفٌ» as an editorial emendation; needs the muqriʾ’s confirmation. Also «كُلٌّ» (T_D, T_MU, T_AL) vs «كُلُّ» (T_W, T_QP).

**jazariyya**

- 10: Ṣadr ends with «وَهِي» in J_Q, J_S and J_W (rhyme وَهِي/تَنْتَهِي); J_M wrongly moves it into the ʿajuz. Opening: «فَأَلِفُ الجَوْفِ» (J_Q, J_M, J_W) vs Suwayd «لِلْجَوْفِ أَلِفٌ» (= MS أ, early recension).
- 24: «قَلْقَلَةٌ قُطْبُ جَدٍ» without shadda in J_Q and J_S (meter); J_M «جَدٍّ».
- 46: Same words everywhere; J_S/J_M mark the assimilation (أَحَطتُّ، بَسَطتَّ، نَخْلُقكُّمْ), J_Q gives أَحَطْتُ، بَسَطْتَ، نَخْلُقْكُمْ.
- 50: J_Q «وَأَوَّلَيْ», J_M «وَأَوَّلَى» (dual construct of أَوَّل); J_S «وَأَوْلَيْ» without shadda.
- 51: All agree; J_Q apparatus: «فِي يَوْمِ» without tanwīn.
- 62: Agreed; J_Q apparatus gives the minor MS readings.
- 63: J_M and J_W: «…بِغُنَّةٍ عِنْدَ الْبَاءِ | عَلَى الْمُخْتَارِ مِنْ أَهْلِ الْأَدَاءِ» vs J_Q/J_S «…بِغُنَّةٍ لَدَى | بَاءٍ عَلَى الْمُخْتَارِ مِنْ أَهْلِ الْأَدَا».
- 64: Agreed.
- 65: Agreed (meter needs naql: «إِظْهَارٌ ادْغَامٌ»).
- 66: Agreed; apparatus: older copies «أَتَمْ» for «لَزِمْ»; some commentators read «أُظْهِرْ وَادُّغِمْ» (passive).
- 67: Agreed; apparatus: «صَنْوَنُوا» for «عَنْوَنُوا» in some copies.
- 68: «لِاخْفَا» (J_Q, J_S as الاِخْفَا) vs «إِخْفَا» (J_M, J_W).
- 72: Agreed; apparatus: one MS «وَقْتًا».
- 101: Agreed.
- 102: «كَسْرُهَا» (J_Q) vs «كَسْرَهَا» (J_S, J_M); «غَيْرِ» vs «غَيْرَ» (J_M).
- 103: «ابْنَةِ» (J_Q, J_M, J_W) vs «ابْنَتِ» (J_S).

## Every variant spot

### tuhfa

- **7** — فَالأَوَّلُ الإظْهَارُ قَبْلَ أَحْرُفِ ⁂ لِلْحَلْقِ سِتٍّ رُتِّبَتْ فَلْتَعْرِفِ
  - ajuz: adopted «سِتٍّ» [T_QP, T_MU] ← «سِتٌّ» [T_D] (vocalization)
  - ajuz: adopted «سِتٍّ» [T_QP, T_MU] ← «ستُّ» [T_AL] (vocalization)
  - decision: Adopted سِتٍّ (genitive, adjective of أَحْرُفِ) with T_MU, T_W, T_QP; T_D has سِتٌّ.
- **9** — والثَّانِ إِدْغَامٌ بِسِتَّةٍ أَتَتْ ⁂ فِي يَرْمُلُونَ عِنْدَهُمْ قَدْ ثَبَتَتْ
  - ajuz: adopted «يَرْمُلُونَ» [T_MU] ← «يَرْمَلُونَ» [T_D, T_W, T_QP] (vocalization)
  - decision: Adopted يَرْمُلُونَ (رَمَلَ يَرْمُلُ) with T_MU and T_AL; T_D, T_W, T_QP have يَرْمَلُونَ.
- **10** — لَكِنَّهَا قِسْمَانِ قِسْمٌ يُدْغَمَا ⁂ فِيهِ بِغُنَّةٍ بِيَنْمُو عُلِمَا
  - sadr: adopted «يُدْغَمَا» [T_D, T_W, T_QP, T_AL, T_MU] ← «أدغما» [T_JK] (lexical)
- **11** — إِلاَّ إِذَا كَانَا بِكِلْمَةٍ فَلاَ ⁂ تُدْغِمْ كَدُنْيَا ثُمَّ صِنْوَانٍ تَلاَ
  - sadr: adopted «كَانَا» [T_D, T_W, T_QP, T_MU] ← «كان» [T_AL, T_JK] (lexical)
- **12** — وَالثَّانِ إِدْغَامٌ بِغَيْرِ غُنَّهْ ⁂ فِي اللاَّمِ وَالرَّا ثُمَّ كَرِّرَنَّهْ
  - ajuz: adopted «كَرِّرَنَّهْ» [T_D, T_MU] ← «كَرِّرَنْهْ» [T_QP] (vocalization)
- **15** — فِي خَمْسَةٍ مِنْ بَعْدِ عَشْرٍ رَمْزُهَا ⁂ فِي كِلْمِ هَذَا البَيْتِ قَدْ ضَمَّنْتُهَا
  - ajuz: adopted «قَدْ ضَمَّنْتُهَا» [T_W, T_MU] ← «قَد ضَّمَّنْتُهَا» [T_D] (vocalization)
  - decision: T_D (Shamela digitisation) prints قَد ضَّمَّنْتُهَا with a shadda on ض (as if the dāl were assimilated), which no other witness has; adopted قَدْ ضَمَّنْتُهَا (T_MU, T_W, T_QP).
- **25** — قَبْلَ ارْبَعٍ مَعْ عَشْرَةٍ خُذْ عِلْمَهُ ⁂ مِنِ ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ
  - ajuz: adopted «مِنِ» [T_D, T_MU] ← «مِنَ» [T_W, T_QP] (vocalization)
- **26** — ثَانِيهِمَا إِدْغَامُهَا فِي أَرْبَعِ ⁂ وَعَشْرَةٍ أَيْضًا وَرَمْزَهَا فَعِ
  - sadr: adopted «أَرْبَعِ» [T_D, T_MU] ← «أَرْبَعٍ» [T_W, T_QP] (vocalization)
  - sadr: adopted «أَرْبَعِ» [T_D, T_MU] ← «أربعٍ» [T_AL] (vocalization)
- **28** — وَاللاَّمَ الاُولَى سَمِّهَا قَمْرِيَّهْ ⁂ وَاللاَّمَ الاُخْرَى سَمِّهَا شَمْسِيَّهْ
  - sadr: adopted «وَاللاّمَ» [T_W, T_MU] ← «وَاللاّمُ» [T_D] (vocalization)
  - sadr: adopted «قَمْرِيَّهْ» [T_W, T_QP, T_MU] ← «قَمَرِيَّهْ» [T_D] (vocalization)
  - decision: Meter (rajaz) requires قَمْرِيَّهْ with sukūn on the mīm, and naql in «وَاللَّامَ الُاولَى» (pronounced: وَلْلَامَ لُولَى). T_MU notes both nasb (اشتغال) and rafʿ (ابتداء) are grammatical; adopted nasb as in T_MU, T_W, T_QP and as in the second hemistich.
- **32** — مُتْقَارِبَيْنِ أَوْ يَكُونَا اتَّفَقَا ⁂ فِي مَخْرَجٍ دُونَ الصِّفَاتِ حُقِّقَا
  - sadr: adopted «مُتْقَارِبَيْنِ» [T_W, T_QP, T_MU] ← «مُتَقَارِبَيْنِ» [T_D] (vocalization)
  - sadr: adopted «مُتْقَارِبَيْنِ» [T_D, T_W, T_QP, T_AL, T_JK] ← «مُقَارِبَيْنِ» [T_MU] (lexical)
  - decision: T_D مُتَقَارِبَيْنِ does not scan; adopted مُتْقَارِبَيْنِ (T_W, T_QP, T_AL). T_MU prints مُقَارِبَيْنِ and says the manuscript has it without tāʾ for the meter, and that مُتْقَارِبَيْنِ is also possible.
- **34** — أَوْ حُرِّكَ الحَرْفَانِ فِي كُلٍّ فَقُلْ ⁂ كُلٌّ كَبِيرٌ وافْهَمَنْهُ بِالْمُثُلْ
  - ajuz: adopted «كَبِيرٌ» [T_D, T_MU] ← «كَبِيرُ» [T_W, T_QP] (vocalization)
- **41** — وَاللِّينُ مِنْهَا الْيَا وَوَاوٌ سَكَنَا ⁂ إِنِ انْفِتَاحٌ قَبْلَ كُلٍّ أُعْلِنَا
  - sadr: adopted «سَكَنَا» [T_W, T_QP, T_MU] ← «سُكِّنَا» [T_D] (vocalization)
  - decision: T_MU: both سَكَنَا (active) and سُكِّنَا (passive) are transmitted, the first is better; adopted سَكَنَا (T_MU, T_W, T_QP).
- **43** — فَوَاجِبٌ إِنْ جَاءَ هَمْزٌ بَعْدَ مَدْ ⁂ فِي كِلْمَةٍ وَذَا بِمُتَّصْلٍ يُعَدْ
  - ajuz: adopted «بِمُتَّصْلٍ» [T_W, T_MU] ← «بِمُتَّصِلٍ» [T_D] (vocalization)
  - ajuz: adopted «بِمُتَّصْلٍ» [T_W, T_MU] ← «بِمُتَّصْلْ» [T_QP] (vocalization)
  - decision: Meter requires بِمُتَّصْلٍ (sukūn on ṣād); adopted with T_MU, T_W, T_AL (T_QP بِمُتَّصْلْ); T_D has بِمُتَّصِلٍ.
- **48** — أَقْسَامُ لاَزِمٍ لَدَيْهِمْ أَرْبَعَهْ ⁂ وَتِلْكَ كِلْمِيٌّ وَحَرْفِيٌّ مَعَهْ
  - ajuz: adopted «كِلْمِيٌّ» [T_D, T_MU] ← «كِلْمِيُّ» [T_W, T_QP] (vocalization)
- **50** — فَإِنْ بِكِلْمَةٍ سُكُونٌ اجْتَمَعْ ⁂ مَعْ حَرْفِ مَدٍّ فَهْوَ كِلْمِيٌّ وَقَعْ
  - ajuz: adopted «كِلْمِيٌّ» [T_D, T_MU] ← «كِلْمِيُّ» [T_W, T_QP] (vocalization)
- **52** — كِلاَهُمَا مُثَقَّلٌ إِنْ أُدْغِمَا ⁂ مُخَفَّفٌ كُلٌّ إِذَا لَمْ يُدْغَمَا
  - ajuz: adopted «مُخَفَّفٌ» [emendation] ← «مَخَفَّفٌ» [T_D, T_W, T_QP, T_MU] (vocalization)
  - ajuz: adopted «كُلٌّ» [T_D, T_MU] ← «كُلُّ» [T_W, T_QP] (vocalization)
  - decision: EDITORIAL EMENDATION: every vocalised witness (T_D, T_MU, T_W, T_QP) prints مَخَفَّفٌ with fatḥa on the mīm, which is not a valid form; the same word in bayt 49 is مُخَفَّفٌ in all witnesses. Adopted مُخَفَّفٌ — confirm with a muqriʾ.
- **55** — وَمَا سِوَى الحَرْفِ الثُّلاَثِي لاَ أَلِفْ ⁂ فَمَدُّهُ مَدًّا طَبِيعِيًّا أُلِفْ
  - ajuz: adopted «طَبِيعِيًّا» [T_D, T_MU] ← «طَبِيعِيَّا» [T_W, T_QP] (vocalization)
- **58** — وَتَمَّ ذَا النَّظْمُ بِحَمْدِ اللَّهِ ⁂ عَلَى تَمَامِهِ بِلاَ تَنَاهِي
  - ajuz: adopted «تَنَاهِي» [T_D, T_W, T_QP, T_AL, T_JK] ← «تَنَاهِ» [T_MU] (orthography)
- **59** — أَبْيَاتُهُ نَدٌّ بَدَا لِذِي النُّهَى ⁂ تَارِيخُهَا بُشْرَى لِمَنْ يُتْقِنُهَا
  - sadr: adopted «لِذِي» [T_W, T_QP, T_JK, T_MU] ← «لِذِ» [T_D, T_AL] (orthography)
  - ajuz: adopted «تَارِيخُهَا» [T_D, T_AL, T_MU] ← «تَارِيخُهُ» [T_W, T_QP, T_JK] (lexical)
  - decision: Adopted لِذِي (T_MU, T_W, T_QP, T_JK; T_D and T_AL write لِذِ, pronounced the same) and تَارِيخُهَا (T_D, T_MU, T_AL).

### jazariyya

- **10** — فَأَلِفُ الجَوْفِ وَأُخْتَاهَا وَهِي ⁂ حُرُوفُ مَدٍّ لِلْهَوَاءِ تَنْتَهِي
  - sadr: adopted «فَأَلِفُ الجَوْفِ» [J_Q, J_M, J_W] ← «للجَوْفِ أَلِفٌ» [J_S] (lexical)
  - sadr: adopted «…وَأُخْتَاهَا وَهِي | حُرُوفُ مَدٍّ…» [J_S, J_Q, J_W] ← «…وَأُخْتَاهَا | وَهِي حُرُوفُ مَدٍّ…» [J_M] (hemistich-division)
  - decision: J_Q reads «فَأَلِفُ الجَوْفِ» (MSS ج د هـ و; author’s final wording); J_S (Suwayd) reads «لِلْجَوْفِ أَلِفٌ» = MS أ (early recension). Ṣadr ends with «وَهِي» in J_Q, J_S, J_W.
- **11** — ثُمَّ لِأَقْصَى الحَلْقِ هَمْزٌ هَاءُ ⁂ ثُمَّ لِوَسْطِهِ فَعَيْنٌ حَاءُ
  - ajuz: adopted «ثُمَّ لِوَسْطِهِ» [J_Q, J_M, J_W] ← «وَمِنْ وَسَطِهِ» [J_S] (lexical)
  - decision: J_S (Suwayd) «وَمِنْ وَسَطِهِ» = MS أ; J_Q «ثُمَّ لِوَسْطِهِ» (sukūn for the meter, per ʿAbd al-Dāʾim al-Azharī).
- **15** — وَالنُّونُ مِنْ طَرَفِهِ تَحْتُ اجْعَلُوا ⁂ وَالرَّا يُدَانِيهِ لِظَهْرٍ أَدْخَلُ
  - sadr: adopted «طَرَفِهِ» [J_S, J_Q] ← «طَرْفِهِ» [J_M] (vocalization)
- **23** — وَصَادُ ضَادٌ طَاءُ ظَاءٌ مُطْبَقَهْ ⁂ وَفَرَّ مِنْ لُبِّ الحُرُوفُ المُذْلَقَهْ
  - ajuz: adopted «وَفَرَّ» [J_Q] ← «وَفِرَّ» [J_S, J_M] (vocalization)
  - ajuz: adopted «الحُرُوفُ» [J_S, J_Q] ← «الحُرُوفِ» [J_M] (vocalization)
- **24** — صَفِيرُهَا صَادٌ وَزَايٌ سِينُ ⁂ قَلْقَلَةٌ قُطْبُ جَدٍ وَاللِّينُ
  - ajuz: adopted «جَدٍ» [J_S, J_Q] ← «جَدٍّ» [J_M] (vocalization)
- **25** — وَاوٌ وَيَاءٌ سُكِّنَا وَانْفَتَحَا ⁂ قَبْلَهُمَا وَالِانْحِرَافُ صُحِّحَا
  - ajuz: adopted «صُحِّحَا» [J_Q] ← «صُحَّحَا» [J_S, J_M] (vocalization)
  - sadr: adopted «سُكِّنَا» [J_Q] ← «سَكَنَا» [J_M] (vocalization)
- **26** — فِي اللَّامِ وَالرَّا وَبِتَكْرِيرٍ جُعِلْ ⁂ وَلِلتَّفَشِّي الشِّينُ ضَاداً اسْتَطِلْ
  - ajuz: adopted «اسْتَطِلْ» [J_S, J_Q] ← «اسْتُطِلْ» [J_M] (vocalization)
- **27** — وَالأَخْذُ بِالتَّجْوِيدِ حَتْمٌ لَازِمُ ⁂ مَنْ لَمْ يُصَحِّحِ القُرَانَ آثِمُ
  - ajuz: adopted «يُصَحِّحِ» [J_S, J_Q] ← «يُجَوِّدِ» [J_M, J_W] (lexical)
  - decision: «يُصَحِّحِ» (J_Q, J_S): the apparatus cites a note that the author’s own hand has يُصَحِّحِ; «يُجَوِّدِ» (J_M, J_W) is the widespread older reading.
- **30** — وَهُوَ إِعْطَاءُ الحُرُوفِ حَقَّهَا ⁂ مِنْ صِفَةٍ لَهَا وَمُسْتَحَقَّهَا
  - ajuz: adopted «مِنْ صِفَةٍ لَهَا وَمُسْتَحَقَّهَا» [J_Q, J_M, J_W] ← «مِنْ كُلِّ صِفَةٍ وَمُسْتَحَقَّهَا» [J_S] (lexical)
  - decision: J_S (Suwayd) «مِنْ كُلِّ صِفَةٍ وَمُسْتَحَقَّهَا» = MSS أ ح; J_Q «مِنْ صِفَةٍ لَهَا وَمُسْتَحَقَّهَا».
- **32** — مُكَمَّلاً مِنْ غَيْرِ مَا تَكَلُّفِ ⁂ بِاللُّطْفِ فِي النُّطْقِ بِلَا تَعَسُّفِ
  - sadr: adopted «مُكَمَّلًا» [J_Q] ← «مُكَمِّلًا» [J_M] (vocalization)
- **33** — وَلَيْسَ بَيْنَهُ وَبَيْنَ تَرْكِهِ ⁂ إِلَّا رِيَاضَةُ امْرِئٍ بِفَكِّهِ
  - ajuz: adopted «إِلَّا» [J_S, J_Q, J_M] ← «سوى» [J_W] (lexical)
- **35** — وَهَمْزَ أَلْحَمْدُ أَعُوذُ إِهْدِنَا ⁂ أَللَّهِ ثُمَّ لَامَ لِلَّهِ لَنَا
  - ajuz: adopted «أَللَّهِ» [J_Q] ← «أللَّهُ» [J_M] (vocalization)
  - ajuz: adopted «لَامَ» [J_Q] ← «لامِ» [J_M] (vocalization)
- **36** — وَلْيَتَلَطَّفْ وَعَلَى اللَّهِ وَلَا الضْ ⁂ وَالمِيمَ مِنْ مَخْمَصَةٍ وَمِنْ مَرَضْ
  - ajuz: adopted «وَالمِيمَ» [J_Q] ← «وَالْمِيمِ» [J_M] (vocalization)
- **37** — وَبَاءَ بَرْقٍ بَاطِلٍ بِهِمْ بِذِي ⁂ وَاحْرِصْ عَلَى الشِّدَّةِ وَالجَهْرِ الَّذِي
  - sadr: adopted «وَبَاءَ» [J_Q] ← «وَبَاءِ» [J_S, J_M] (vocalization)
  - ajuz: adopted «وَاحْرِصْ» [J_S, J_Q] ← «فاحرص» [J_M, J_W] (lexical)
- **45** — وَحَرْفَ الِاسْتِعْلَاءِ فَخِّمْ وَاخْصُصَا ⁂ لِاطْبَاقَ أَقْوَى نَحْوُ قَالَ وَالعَصَا
  - ajuz: adopted «نَحْوُ» [J_S, J_Q] ← «نَحْوَ» [J_M] (vocalization)
- **46** — وَبَيِّنِ الإِطْبَاقَ مِنْ أَحَطْتُ مَعْ ⁂ بَسَطْتَ وَالخُلْفُ بِنَخْلُقْكُمْ وَقَعْ
  - sadr: adopted «أَحَطْتُ» [J_Q] ← «أَحَطتُّ» [J_S, J_M] (vocalization)
  - ajuz: adopted «بَسَطْتَ» [J_S, J_Q] ← «بَسَطتَّ» [J_M] (vocalization)
  - ajuz: adopted «نَخْلُقْكُمْ» [J_Q, J_M] ← «نَخْلُقكُّمْ» [J_S] (vocalization)
- **49** — وَرَاعِ شِدَّةً بِكَافٍ وَبِتَا ⁂ كَشِرْكِكُمْ وَتَتَوَفَّى فِتْنَتَا
  - ajuz: adopted «فِتْنَتَا» [J_Q, J_M, J_W] ← «فِتْنَةَ» [J_S] (lexical)
- **50** — وَأَوَّلَيْ مِثْلٍ وَجِنْسٍ إِنْ سَكَنْ ⁂ أَدْغِمْ كَقُلْ رَبِّ وَبَلْ لَا وَأَبِنْ
  - sadr: adopted «وَأَوَّلَيْ» [J_Q] ← «وَأَوْلَيْ» [J_S] (vocalization)
  - decision: Bayt 50 begins «وَأَوَّلَيْ» (dual construct of أَوَّل, J_Q, J_M «وَأَوَّلَى»); J_S has «وَأَوْلَيْ» without shadda.
- **53** — فِي الظَّعْنِ ظِلُّ الظُّهْرِ عُظْمُ الحِفْظِ ⁂ أَيْقِظْ وَأَنْظِرْ عَظْمَ ظَهْرِ اللَّفْظِ
  - sadr: adopted «ظِلُّ» [J_Q] ← «ظِلِّ» [J_S] (vocalization)
  - sadr: adopted «ظِلُّ» [J_Q] ← «ظِلَّ» [J_M] (vocalization)
  - sadr: adopted «عُظْمُ» [J_S, J_Q] ← «عُظْمِ» [J_M] (vocalization)
  - ajuz: adopted «وَأَنْظِرْ» [J_Q] ← «وَأنْظُرْ» [J_M] (vocalization)
  - ajuz: adopted «عَظْمَ» [J_S, J_Q] ← «عَظْمِ» [J_M] (vocalization)
- **54** — ظَاهِرْ لَظَى شُوَاظُ كَظْمٍ ظَلَمَا ⁂ أُغْلُظْ ظَلَامَ ظُفْرٍ انْتَظِرْ ظَمَا
  - ajuz: adopted «ظُفْرٍ» [J_S, J_Q] ← «ظُفُرٍ» [J_M] (vocalization)
- **55** — أَظْفَرَ ظَنّاً كَيْفَ جَا وَعِظْ سِوَى ⁂ عِضِينَ ظَلَّ النَّحْلِ زُخْرُفٍ سَوَا
  - sadr: adopted «وَعِظْ» [J_S, J_Q] ← «وَعَظْ» [J_M] (vocalization)
- **56** — وَظَلْتَ ظَلْتُمْ وَبِرُومٍ ظَلُّوا ⁂ كَالحِجْرِ ظَلَّتْ شُعَرَا نَظَلُّ
  - sadr: adopted «وَظَلْتَ» [J_S, J_Q] ← «فظلت» [J_M, J_W] (lexical)
- **57** — يَظْلَلْنَ مَحْظُوراً مَعَ المُحْتَظِرِ ⁂ وَكُنْتَ فَظّاً وَجَمِيعَ النَّظَرِ
  - ajuz: adopted «وَجَمِيعَ» [J_Q] ← «وَجَمِيْعِ» [J_M] (vocalization)
- **58** — إِلَّا بِوَيْلٌ هَلْ وَأُولَى نَاضِرَهْ ⁂ وَالغَيْظُ لَا الرَّعْدُ وَهُودٌ قَاصِرَهْ
  - sadr: adopted «هَلْ» [J_S, J_Q] ← «وهل» [J_M, J_W] (lexical)
  - ajuz: adopted «وَالغَيْظُ» [J_Q] ← «وَالْغَيْظِ» [J_M] (vocalization)
  - ajuz: adopted «الرَّعْدُ» [J_S, J_Q] ← «الرَّعْدِ» [J_M] (vocalization)
  - ajuz: adopted «وَهُودٌ» [J_S, J_Q] ← «وَهُودٍ» [J_M] (vocalization)
- **59** — وَالحَظُّ لَا الحَضُّ عَلَى الطَّعَامِ ⁂ وَفِي ظَنِينٍ الخِلَافُ سَامِي
  - ajuz: adopted «ظَنِينٍ» [J_S, J_Q] ← «ضَنِيْنٍ» [J_M, J_W] (lexical)
- **63** — المِيمَ إِنْ تَسْكُنْ بِغُنَّةٍ لَدَى ⁂ بَاءٍ عَلَى المُخْتَارِ مِنْ أَهْلِ الأَدَا
  - whole bayt: adopted «المِيمَ إِنْ تَسْكُنْ بِغُنَّةٍ لَدَى | بَاءٍ عَلَى المُخْتَارِ مِنْ أَهْلِ الأَدَا» [J_S, J_Q] ← «الْمِيْمَ إِنْ تَسْكُنْ بِغُنَّةٍ عِنْدَ الْبَاءِ | عَلَى الْمُخْتَارِ مِنْ أَهْلِ الْأَدَاءِ (J_M; J_W unvocalised)» [J_M, J_W] (lexical)
- **68** — وَالقَلْبُ عِنْدَ البَا بِغُنَّةٍ كَذَا ⁂ لِاخْفَا لَدَى بَاقِي الحُرُوفِ أُخِذَا
  - ajuz: adopted «لِاخْفَا» [J_S, J_Q] ← «إخفا» [J_M, J_W] (lexical)
- **74** — وَالِابْتِدَاءِ وَهْيَ تُقْسَمُ إِذَنْ ⁂ ثَلَاثَةً تَامٌ وَكَافٍ وَحَسَنْ
  - sadr: adopted «تُقْسَمُ» [J_S, J_Q] ← «تنقسم» [J_M, J_W] (lexical)
- **77** — وَغَيْرُ مَا تَمَّ قَبِيحٌ وَلَهُ ⁂ الوَقْفُ مُضْطَرّاً وَيَبْدَا قَبْلَهُ
  - ajuz: adopted «وَيَبْدَا» [J_Q] ← «وَيُبْدَا» [J_S, J_M] (vocalization)
  - ajuz: adopted «الوَقْفُ» [J_S, J_Q] ← «يوقف» [J_M, J_W] (lexical)
- **78** — وَلَيْسَ فِي القُرْآنِ مِنْ وَقْفٍ وَجَبْ ⁂ وَلَا حَرَامٌ غَيْرُ مَا لَهُ سَبَبْ
  - sadr: adopted «وَجَبْ» [J_Q, J_M, J_W] ← «يَجِبْ» [J_S] (lexical)
  - ajuz: adopted «غَيْرُ» [J_S, J_Q] ← «غَيْرَ» [J_M] (vocalization)
  - decision: J_Q «وَجَبْ» = the author’s final wording per ʿAbd al-Dāʾim al-Azharī; J_S «يَجِبْ» = older copies.
- **79** — وَاعْرِفْ لِمَقْطُوعٍ وَمَوْصُولٍ وَتَا ⁂ فِي المُصْحَفِ الإِمَامِ فِيمَا قَدْ أَتَى
  - ajuz: adopted «المُصْحَفِ» [J_S, J_Q] ← «مُصْحَفِ» [J_M, J_W] (lexical)
- **80** — فَاقْطَعْ بِعَشْرِ كَلِمَاتٍ أَنْ لَا ⁂ مَعْ مَلْجَأً وَلَا إِلَهَ إِلَّا
  - ajuz: adopted «مَلْجَأً» [J_Q] ← «مَلْجَأَ» [J_S] (vocalization)
  - ajuz: adopted «مَلْجَأً» [J_Q] ← «مَلْجَإٍ» [J_M] (vocalization)
- **81** — وَتَعْبُدُوا يَاسِينَ ثَانِي هُودَ لَا ⁂ يُشْرِكْنَ تُشْرِكْ يَدْخُلَنْ تَعْلُوا عَلَى
  - ajuz: adopted «يَدْخُلَنْ» [J_Q] ← «يَدْخُلْنَ» [J_S, J_M] (vocalization)
- **82** — أَنْ لَا يَقُولُوا لَا أَقُولَ إِنْ مَا ⁂ بِالرَّعْدِ وَالمَفْتُوحَ صِلْ وَعَنْ مَا
  - sadr: adopted «أَقُولَ» [J_S, J_Q] ← «إله» [J_M, J_W] (lexical)
  - ajuz: adopted «وَالمَفْتُوحَ» [J_S, J_Q] ← «كالمفتوح» [J_M, J_W] (lexical)
- **84** — فُصِّلَتِ النِّسَا وَذِبْحٍ حَيْثُ مَا ⁂ وَأَنْ لَمِ المَفْتُوحَ كَسْرَ إِنَّ مَا
  - ajuz: adopted «كَسْرَ» [J_Q] ← «كَسْرُ» [J_S, J_M] (vocalization)
  - sadr: adopted «فُصِّلَتِ» [J_S, J_Q] ← «فُصِّلَتْ» [J_M] (vocalization)
- **85** — لَانْعَامَ وَالمَفْتُوحَ يَدْعُونَ مَعَا ⁂ وَخُلْفُ الَانْفَالِ وَنَحْلٍ وَقَعَا
  - sadr: adopted «لَانْعَامَ» [J_S, J_Q, J_W] ← «الانْعَامِ» [J_M] (vocalization)
- **86** — وَكُلِّ مَا سَأَلْتُمُوهُ وَاخْتُلِفْ ⁂ رُدُّوا كَذَا قُلْ بِئْسَمَا وَالوَصْلَ صِفْ
  - sadr: adopted «وَكُلِّ» [J_Q, J_M] ← «وَكُلُّ» [J_S] (vocalization)
  - ajuz: adopted «وَالوَصْلَ» [J_Q] ← «وَالْوَصْلُ» [J_M] (vocalization)
- **88** — ثَانِي فَعَلْنَ وَقَعَتْ رُومٌ كِلَا ⁂ تَنْزِيلُ ظُلَّةٍ وَغَيْرَهَا صِلَا
  - sadr: adopted «رُومٌ» [J_Q, J_M] ← «رُومٍ» [J_S] (vocalization)
  - ajuz: adopted «ظُلَّةٍ» [J_Q, J_M, J_W] ← «شُعَرَا» [J_S] (lexical)
  - ajuz: adopted «ظُلَّةٍ» [J_S, J_Q] ← «شعراء» [J_M, J_W] (lexical)
  - decision: J_Q «تَنْزِيلُ ظُلَّةٍ» (MSS ب د هـ ط ي); J_S «تَنْزِيلُ شُعَرَا» and J_M/J_W «شعراء» = MSS أ ج ز ح.
- **89** — فَأَيْنَمَا كَالنَّحْلِ صِلْ وَمُخْتَلِفْ ⁂ فِي الشُّعَرَا الأَحْزَابِ وَالنِّسَا وُصِفْ
  - sadr: adopted «وَمُخْتَلِفْ» [J_Q, J_M] ← «وَمُخْتَلَفْ» [J_S] (vocalization)
- **91** — حَجٌّ عَلَيْكَ حَرَجٌ وَقَطْعُهُمْ ⁂ عَنْ مَنْ يَشَاءُ مَنْ تَوَلَّى يَوْمَ هُمْ
  - sadr: adopted «حَجٌّ» [J_Q, J_M] ← «حَجُّ» [J_S] (vocalization)
- **92** — وَمَالِ هَذَا وَالَّذِينَ هَؤُلَا ⁂ تَحِينَ فِي الإِمَامِ صِلْ وَوُهِّلَا
  - ajuz: adopted «صِلْ» [J_S, J_Q, J_W] ← «وصلا» [J_M] (lexical)
  - ajuz: adopted «صِلْ وَوُهِّلَا» [J_S, J_Q, J_M] ← «وصلا وقيل لا» [J_W] (lexical)
  - decision: J_W «وَقِيلَ لَا» for «وَوُهِّلَا» is an attested older wording (apparatus); J_M/J_W «وصلا» for «صِلْ».
- **93** — وَوَزَنُوهُمُ وَكَالُوهُمْ صِلِ ⁂ كَذَا مِنَ الْ وَهَا وَيَا لَا تَفْصِلِ
  - sadr: adopted «وَوَزَنُوهُمُ وَكَالُوهُمْ» [J_S, J_Q, J_M] ← «كالوهم أو وزنوهم» [J_W] (lexical)
  - ajuz: adopted «كَذَا مِنَ الْ وَهَا وَيَا لَا تَفْصِلِ» [J_S, J_Q] ← «كَذَا مِنَ الْ وَيَا وَهَا لَا تَفْصِلِ (order يا/ها reversed; = MSS أ ز ح)» [J_M, J_W] (lexical)
- **94** — وَرَحْمَتُ الزُّخْرُفِ بِالتَّا زَبَرَهْ ⁂ لَاعْرَافِ رُومٍ هُودَ كَافَ البَقَرَهْ
  - ajuz: adopted «هُودَ» [J_Q] ← «هُودِ» [J_S] (vocalization)
  - sadr: adopted «وَرَحْمَتُ» [J_S, J_Q] ← «ورحمتا» [J_M, J_W] (lexical)
  - ajuz: adopted «هُودَ» [J_Q] ← «هُودٍ» [J_M] (vocalization)
  - ajuz: adopted «كَافَ» [J_Q] ← «كَافِ» [J_M] (vocalization)
- **95** — نِعْمَتُهَا ثَلَاثُ نَحْلٍ إِبْرَهَمْ ⁂ مَعاً أَخِيرَاتٌ عُقُودُ الثَّانِ هَمْ
  - ajuz: adopted «هَمْ» [J_S, J_Q] ← «هُمْ» [J_M] (vocalization)
- **96** — لُقْمَانُ ثُمَّ فَاطِرٌ كَالطُّورِ ⁂ عِمْرَانَ لَعْنَتٌ بِهَا وَالنُّورِ
  - ajuz: adopted «لَعْنَتٌ» [J_Q] ← «لَعْنَتْ» [J_S] (vocalization)
  - ajuz: adopted «لَعْنَتٌ» [J_Q] ← «لَعْنَتَ» [J_M] (vocalization)
- **97** — وَامْرَأَتٌ يُوسُفَ عِمْرَانَ القَصَصْ ⁂ تَحْرِيمُ مَعْصِيَتْ بِقَدْ سَمِعْ يُخَصْ
  - sadr: adopted «وَامْرَأَتٌ» [J_Q, J_M] ← «وَامْرَأَتُ» [J_S] (vocalization)
  - ajuz: adopted «تَحْرِيمُ» [J_Q] ← «تَحْرِيْمَ» [J_S, J_M] (vocalization)
- **98** — شَجَرَتُ الدُّخَانِ سُنَّتْ فَاطِرِ ⁂ كُلّاً وَالَانْفَالِ وَأُخْرَى غَافِرِ
  - sadr: adopted «شَجَرَتُ» [J_Q] ← «شَجَرَتَ» [J_S, J_M] (vocalization)
  - ajuz: adopted «وَالَانْفَالِ» [J_Q] ← «وَالانْفَالَ» [J_M] (vocalization)
  - ajuz: adopted «وَأُخْرَى» [J_S, J_Q] ← «وَحَرْفَ» [J_M, J_W] (lexical)
- **99** — قُرَّتُ عَيْنٍ جَنَّتٌ فِي وَقَعَتْ ⁂ فِطْرَتْ بَقِيَّتْ وَابْنَتٌ وَكَلِمَتْ
  - ajuz: adopted «وَابْنَتٌ» [J_Q] ← «وَابْنَتْ» [J_S, J_M] (vocalization)
- **102** — وَاكْسِرْهُ حَالَ الكَسْرِ وَالفَتْحِ وَفِي ⁂ لَاسْمَاءِ غَيْرِ اللَّامِ كَسْرُهَا وَفِي
  - ajuz: adopted «كَسْرُهَا» [J_Q] ← «كَسْرَهَا» [J_S, J_M] (vocalization)
  - ajuz: adopted «غَيْرِ» [J_Q] ← «غَيْرَ» [J_M] (vocalization)
- **103** — ابْنٍ مَعَ ابْنَةِ امْرِئٍ وَاثْنَيْنِ ⁂ وَامْرَأَةٍ وَاسْمٍ مَعَ اثْنَتَيْنِ
  - sadr: adopted «ابْنَةِ» [J_Q, J_M, J_W] ← «ابْنَتِ» [J_S] (lexical)
- **104** — وَحَاذِرِ الوَقْفَ بِكُلِّ الحَرَكَهْ ⁂ إِلَّا إِذَا رُمْتَ فَبَعْضُ الحَرَكَهْ
  - ajuz: adopted «الحَرَكَهْ» [J_S, J_Q] ← «حَرَكَهْ» [J_M, J_W] (lexical)
- **106** — وَقَدْ تَقَضَّى نَظْمِيَ المُقَدِّمَهْ ⁂ مِنِّي لِقَارِئِ القُرَانِ تَقْدِمَهْ
  - ajuz: adopted «القُرَانِ» [J_Q] ← «القُرْآنِ» [J_S] (vocalization)
- **107** — أَبْيَاتُهَا قَافٌ وَزَايٌ فِي الْعَدَدْ ⁂ مَنْ يُحْسِنِ التَّجْوِيدَ يَظْفَرْ بِالرَّشَدْ
  - sadr: adopted «فِي الْعَدَدْ» [J_S] ← «بالعدد» [J_W] (lexical)
  - whole bayt: adopted «(bayt present)» [J_S, J_W] ← «(bayt absent)» [J_Q, J_M] (presence)
  - decision: Present only in J_S (Suwayd) and J_W; absent from J_Q’s text and from J_Q’s ten manuscripts. Counts the bayts as ق+ز = 107.
- **109** — عَلَى النَّبِيِّ المُصْطَفَى وَآلِهِ ⁂ وَصَحْبِهِ وتَابِعِي مِنْوَالِهِ
  - whole bayt: adopted «(bayt present)» [J_S] ← «(bayt absent)» [J_Q, J_M, J_W] (presence)
  - decision: Present only in J_S (Suwayd). J_Q’s apparatus records it as an addition in MS ي only (other MSS add different closing lines).

## Not verified / open points

- No printed copy of Suwayd’s edition was available; J_S is an online transcription (forum post + identical PDF) and has typing slips. Its distinctive readings (10, 11, 30, 49, 78, 88 …) are confirmed as genuine manuscript readings by J_Q’s apparatus (mostly MS أ, the early recension), so they are real Suwayd readings, but individual vowel marks in J_S may still be typing errors.
- J_Q is a Shamela digitisation of the printed edition; it was not compared with the printed pages.
- Tuḥfa base T_D is the Shamela digitisation of al-Ḍabbāʿ’s edition, not the print; slips such as 15 and 59 (بَداَ) were corrected.
- T_MU was read from page images only (verse lines and selected footnotes), not collated by machine.
- Tuḥfa 52 «مُخَفَّفٌ» is an emendation against all witnesses; Tuḥfa 9 «يَرْمُلُونَ», 41 «سَكَنَا», 32 «مُتْقَارِبَيْنِ» follow T_MU/majority against T_D — all for the muqriʾ to confirm.
