/**
 * English for each dhikr: title, a plain-English meaning, and the reward with
 * its source. The dhikrs whose Arabic differs between morning and evening have a meaning for each, in the
 * words of the published English «Hisn Al-Muslim» (Presidency of Religious Affairs of the Two Holy
 * Mosques, risala.prh.gov.sa/en/content/51); z12 is not in the book, and the opening of z23 is the book's
 * wording of the same sentence in z07. The Arabic text is always shown as the original; the meaning is
 * an explanation, not a replacement. Keyed by zikr id.
 */
export interface ZikrEn {
  readonly title: { m: string; e?: string };
  readonly meaning: string;
  /** Said in the evening, where the Arabic has its own evening wording. */
  readonly evening?: string;
  readonly virtue: string;
  readonly source: string;
  /** The line under the text, when the Arabic has one (`notice`). */
  readonly notice?: string;
  /** The evidence from the Quran and the authentic Sunnah (`proof`), and where it is. */
  readonly proof?: string;
  readonly proofSource?: string;
}

export const AZKAR_EN: Readonly<Record<string, ZikrEn>> = {
  z01: {
    title: { m: 'Opening of Surat al-Baqarah' },
    meaning: 'Alif Lam Mim. This is the Book with no doubt in it, guidance for the God-conscious: those who believe in the unseen, keep up the prayer, spend from what We provided them, believe in what was revealed to you and before you, and are certain of the Hereafter. They follow guidance from their Lord, and they are the successful.',
    virtue: 'Whoever recites four verses from its opening, Ayat al-Kursi with the two after it, and the last three verses, no devil comes near him or his family that day.',
    source: 'Al-Darimi, from Ibn Masud (his own words)',
  },
  z02: {
    title: { m: 'Ayat al-Kursi' },
    meaning: 'Allah: there is no god but Him, the Ever-Living, the Sustainer of all. Neither drowsiness nor sleep overtakes Him. Everything in the heavens and the earth is His. Who could intercede with Him except by His leave? He knows what is before them and behind them, and they grasp nothing of His knowledge except what He wills. His Seat encompasses the heavens and the earth, and guarding them does not tire Him. He is the Most High, the Tremendous.',
    virtue: 'Whoever says it in the morning is protected from the jinn until evening, and whoever says it in the evening is protected until morning.',
    source: 'Al-Nasai (al-Kubra) and al-Hakim; authenticated by al-Albani',
  },
  z03: {
    title: { m: 'Closing verses of Surat al-Baqarah' },
    meaning: 'To Allah belongs all in the heavens and the earth. The Messenger and the believers believe in what was sent down to him; they say: we hear and obey, grant us Your forgiveness, our Lord, and to You is the return. Allah burdens no soul beyond its capacity. Our Lord, do not take us to task if we forget or err, and grant us pardon, forgiveness and mercy.',
    virtue: 'Whoever recites the last two verses of al-Baqarah at night, they will suffice him.',
    source: 'Bukhari and Muslim',
  },
  z04: {
    title: { m: 'Surat al-Ikhlas' },
    meaning: 'Say: He is Allah, the One; Allah, the Eternal Refuge. He neither begets nor was born, and there is none comparable to Him.',
    virtue: 'It equals a third of the Quran, and with the two surahs of refuge, said three times morning and evening, it suffices you against everything.',
    source: 'Bukhari; Abu Dawud and al-Tirmidhi',
  },
  z05: {
    title: { m: 'Surat al-Falaq' },
    meaning: 'Say: I seek refuge in the Lord of daybreak from the evil of what He created, from the evil of darkness when it settles, from the evil of those who blow on knots, and from the evil of an envier when he envies.',
    virtue: 'Al-Ikhlas and the two surahs of refuge, said three times in the evening and the morning, suffice you against everything.',
    source: 'Abu Dawud and al-Tirmidhi; graded good by al-Albani',
  },
  z06: {
    title: { m: 'Surat al-Nas' },
    meaning: 'Say: I seek refuge in the Lord of people, the King of people, the God of people, from the evil of the retreating whisperer who whispers into the hearts of people, from among jinn and people.',
    virtue: 'Al-Ikhlas and the two surahs of refuge, said three times in the evening and the morning, suffice you against everything.',
    source: 'Abu Dawud and al-Tirmidhi; graded good by al-Albani',
  },
  z07: {
    title: { m: 'We have reached the morning', e: 'We have reached the evening' },
    meaning: 'We have reached the morning and in this morning all sovereignty belongs to Allah, and all praise is due to Allah. There is no god but Allah, alone, without a partner, to Him belongs all sovereignty and all praise and He is Competent over all things. My Lord, I ask You for the good of this day and the good of what follows it, and I seek refuge in You from the evil of this day and the evil of what follows it. My Lord, I seek refuge in You from laziness and woeful aging. My Lord, I seek refuge in You from torment in Hellfire and torment in the grave.',
    evening: 'We have reached the evening and in this evening all sovereignty belongs to Allah, and all praise is due to Allah. There is no god but Allah, alone, without a partner, to Him belongs all sovereignty and all praise and He is Competent over all things. My Lord, I ask You for the good of this night and the good of what follows it, and I seek refuge with You from the evil of this night and the evil of what follows it. My Lord, I seek refuge with You from laziness and woeful aging. My Lord, I seek refuge with You from torment in Hellfire and punishment in the grave.',
    virtue: 'The Prophet ﷺ said it every morning and evening; it seeks refuge from laziness, the Fire and the grave.',
    source: 'Muslim',
  },
  z08: {
    title: { m: 'O Allah, by You we reach the morning', e: 'O Allah, by You we reach the evening' },
    meaning: 'O Allah, with Your Power we have reached the morning, with Your Power we have reached the evening, with Your Power we live and we die, and to You will be the resurrection.',
    evening: 'O Allah, with Your Power we have reached the evening, with Your Power we have reached the morning, with Your Power we live and we die, and to You will be the return.',
    virtue: 'The Prophet ﷺ taught it to his companions to say morning and evening.',
    source: 'Abu Dawud and al-Tirmidhi',
  },
  z09: {
    title: { m: 'The master of seeking forgiveness' },
    meaning: 'O Allah, You are my Lord; there is no god but You. You created me and I am Your servant. I keep Your covenant as best I can. I seek refuge in You from the evil I have done. I acknowledge Your blessings upon me and I acknowledge my sins, so forgive me, for none forgives sins but You.',
    virtue: 'Whoever says it during the day with certainty and dies before evening is among the people of Paradise, and likewise at night.',
    source: 'Bukhari',
  },
  z10: {
    title: { m: 'Bearing witness' },
    meaning: 'O Allah, I have reached the morning and call on You, the bearers of Your Throne, Your angels, and all of Your creation to bear witness that You are Allah, none has the right to be worshiped except You, alone without partner, and that Muhammad is Your slave and Messenger.',
    evening: 'O Allah, I have reached the evening and call on You, the bearers of Your Throne, Your angels, and all of Your creation to bear witness that You are Allah, none has the right to be worshiped except You, alone without partner, and that Muhammad is Your slave and Messenger.',
    virtue: 'Whoever says it four times, Allah frees him from the Fire.',
    source: 'Abu Dawud and al-Tirmidhi; graded weak by al-Albani',
  },
  z11: {
    title: { m: 'Thanks for blessings' },
    meaning: 'O Allah, whatever blessing I or any of Your creation have in this morning, it is from You alone, without any partner; so, to You belongs all praise, and unto You is all thanks.',
    evening: 'O Allah, whatever blessing I or any of Your creation have in this evening, it is from You alone, without any partner; so, to You belongs all praise, and unto You is all thanks.',
    virtue: 'Whoever says it in the morning has given thanks for his day, and in the evening for his night.',
    source: 'Abu Dawud; graded weak by al-Albani',
  },
  z12: {
    title: { m: 'Complete blessing, well-being and cover' },
    meaning: 'O Allah, I have reached the morning in blessing, well-being and covering from You, so complete for me Your blessing, Your well-being and Your covering in this world and the Hereafter.',
    evening: 'O Allah, I have reached the evening in blessing, well-being and covering from You, so complete for me Your blessing, Your well-being and Your covering in this world and the Hereafter.',
    virtue: 'It is narrated that whoever says it three times morning and evening, Allah will complete His blessing upon him.',
    source: 'Ibn al-Sunni; weak chain',
  },
  z13: {
    title: { m: 'Refuge from worry and grief' },
    meaning: 'O Allah, I seek refuge in You from worry and grief, from weakness and laziness, from cowardice and miserliness, and from being overwhelmed by debt and by people.',
    virtue: 'The Prophet ﷺ often sought this refuge.',
    source: 'Bukhari',
  },
  z14: {
    title: { m: 'Reliance on Allah' },
    meaning: 'O Allah, You are my Lord; there is no god but You. In You I trust, and You are Lord of the mighty Throne. What Allah wills happens and what He does not will does not. There is no power except through Allah. I know that Allah is able to do all things that He encompasses everything in knowledge, and that He has counted all things one by one. O Allah, I seek refuge in You from the evil of my own soul, and from the evil of every creature You hold by the forelock. My Lord is on a straight path.',
    virtue: 'It is narrated that whoever says it, nothing he dislikes will befall himself, his family or his wealth.',
    source: 'Ibn al-Sunni, from Abu al-Darda; weak chain',
  },
  z15: {
    title: { m: 'Well-being of the body' },
    meaning: 'O Allah, grant me well-being in my body, my hearing and my sight; there is no god but You. O Allah, I seek refuge in You from disbelief and poverty, and from the punishment of the grave.',
    virtue: 'Abu Bakrah said it three times every morning and evening, saying he heard the Prophet ﷺ supplicate with these words.',
    source: 'Abu Dawud and Ahmad; graded good by some scholars',
  },
  z16: {
    title: { m: 'Allah is sufficient for me' },
    meaning: 'Allah is sufficient for me; there is no god but Him. In Him I trust, and He is Lord of the mighty Throne.',
    virtue: 'Whoever says it seven times morning and evening, Allah will suffice him in what concerns him.',
    source: 'Abu Dawud (5081), as the words of Abu al-Darda (may Allah be pleased with him); Ibn al-Sunni reports it from the Prophet ﷺ. Shuayb and Abd al-Qadir al-Arnaut graded the chain of Abu al-Darda’s words authentic; al-Albani judged it fabricated.',
    proof: "Allah commanded His Prophet ﷺ to say it in His Book: “If they turn away, say: Allah is sufficient for me; there is no god but Him. In Him I trust, and He is Lord of the mighty Throne” (meaning). Ibn Abbas (may Allah be pleased with them both) said: “Allah is sufficient for us, and He is the best Disposer of affairs” was said by Ibrahim (peace be upon him) when he was thrown into the fire, and by Muhammad ﷺ when he was told that the people had gathered against them; it increased them in faith, “so they returned with favour and bounty from Allah, untouched by harm” (meaning). And Allah promises whoever relies on Him: “Whoever relies upon Allah, He is sufficient for him” (meaning).",
    proofSource: "The verses: al-Tawbah 129, Al Imran 173–174 and al-Talaq 3. Ibn Abbas’s words: Sahih al-Bukhari (4563).",
  },
  z17: {
    title: { m: 'Pardon and well-being' },
    meaning: 'O Allah, I ask You for pardon and well-being in this world and the next, in my religion, my worldly life, my family and my wealth. Cover my faults, calm my fears, and guard me from before me, behind me, my right, my left and above me; I seek refuge in Your greatness from being struck from beneath.',
    virtue: 'The Prophet ﷺ never left these supplications in the evening or the morning.',
    source: 'Abu Dawud and Ibn Majah; authenticated by al-Albani',
  },
  z18: {
    title: { m: 'Knower of the unseen and the seen' },
    meaning: 'O Allah, Knower of the unseen and the seen, Creator of the heavens and the earth, Lord and Owner of everything, I bear witness that there is no god but You. I seek refuge in You from the evil of my soul and of Satan, and from wronging myself or bringing harm to a Muslim.',
    virtue: 'The Prophet ﷺ taught it to Abu Bakr, saying: say it in the morning, the evening and when you lie down.',
    source: 'Abu Dawud and al-Tirmidhi; authenticated by al-Albani',
  },
  z19: {
    title: { m: 'In the name of Allah' },
    meaning: 'In the name of Allah, with whose name nothing on earth or in the heaven can cause harm, and He is the All-Hearing, the All-Knowing.',
    virtue: 'Whoever says it three times in the morning will not be struck by sudden calamity until evening, and in the evening until morning.',
    source: 'Abu Dawud and al-Tirmidhi; authenticated by al-Albani',
  },
  z20: {
    title: { m: 'Contentment' },
    meaning: 'I am content with Allah as my Lord, Islam as my religion, and Muhammad ﷺ as my Prophet.',
    virtue: 'Whoever says it three times morning and evening, Allah has promised to please him on the Day of Resurrection.',
    source: 'Ahmad and Ibn Majah',
  },
  z21: {
    title: { m: 'O Ever-Living, O Sustainer' },
    meaning: 'O Ever-Living, O Sustainer, by Your mercy I seek help. Set right all my affairs and do not leave me to myself even for the blink of an eye.',
    virtue: 'The Prophet ﷺ advised his daughter Fatimah to say it morning and evening.',
    source: 'Al-Nasai (al-Kubra) and al-Hakim; graded good by al-Albani',
  },
  z22: {
    title: { m: 'The natural faith of Islam' },
    meaning: 'We have reached the morning upon the natural disposition of Islam, upon the word of sincerity (the testimony of faith), upon the religion of our Prophet Muhammad ﷺ, and upon the creed of our father Abraham, inclining toward truth, a Muslim, and he was not one of the polytheists.',
    evening: 'We have reached the evening upon the natural disposition of Islam, upon the word of sincerity (the testimony of faith), upon the religion of our Prophet Muhammad ﷺ, and upon the creed of our father Abraham, inclining toward truth, a Muslim, and he was not one of the polytheists.',
    virtue: 'The Prophet ﷺ said it every morning and evening.',
    source: 'Ahmad; authenticated by al-Albani',
  },
  z23: {
    title: { m: 'The good of this day', e: 'The good of this night' },
    meaning: 'There is no god but Allah, alone, without a partner, to Him belongs all sovereignty and all praise and He is Competent over all things. O Allah, I ask You for the good of this day: its success, victory, light, blessing, and guidance; and I seek refuge with You from its evil and the evil of what comes after it.',
    evening: 'There is no god but Allah, alone, without a partner, to Him belongs all sovereignty and all praise and He is Competent over all things. O Allah, I ask You for the good of this night: its success, victory, light, blessing, and guidance; and I seek refuge with You from its evil and the evil of what comes after it.',
    virtue: 'The Prophet ﷺ guided people to say it morning and evening.',
    source: 'Abu Dawud',
  },
  z24: {
    title: { m: "Allah's perfect words" },
    meaning: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    virtue: 'Whoever says it three times in the evening, no sting will harm him that night.',
    source: 'Al-Tirmidhi and Ahmad; authenticated by al-Albani',
  },
  z25: {
    title: { m: 'From His anger and punishment' },
    meaning: "I seek refuge in Allah's perfect words from His anger and punishment, from the evil of His servants, and from the whispers of devils and their presence.",
    virtue: 'The Prophet ﷺ taught it to someone frightened in his sleep, and said: it will not harm you.',
    source: 'Abu Dawud and al-Tirmidhi; graded good by al-Albani',
    notice: 'Narrated for one alarmed in his sleep; it is not among the narrated morning and evening azkar, and is added here as a help.',
  },
  z26: {
    title: { m: 'From every devil and pest' },
    meaning: "I seek refuge in Allah's perfect words from every devil and every poisonous pest, and from every evil eye.",
    virtue: 'The Prophet ﷺ sought protection for al-Hasan and al-Husayn with it, saying Ibrahim protected Ismail and Ishaq with it.',
    source: 'Bukhari (3371); at-Tirmidhi (2060) has the words “I seek protection for you both” (uʿīdhukumā). For oneself one says “I seek refuge” (aʿūdhu), and for a child “I seek protection for you” (uʿīdhuka).',
    notice: 'From the Prophet’s ﷺ words of protection for al-Hasan and al-Husayn; it is not among the narrated morning and evening azkar, and is added here as a help.',
  },
  z27: {
    title: { m: 'Beneficial knowledge' },
    meaning: 'O Allah, I ask You for beneficial knowledge, good provision and accepted deeds.',
    virtue: 'The Prophet ﷺ said it after the Fajr prayer when he finished.',
    source: 'Ibn Majah and Ahmad; authenticated by al-Albani',
  },
  z28: {
    title: { m: 'Praise' },
    meaning: 'My Lord, to You belongs praise as befits the majesty of Your face and the greatness of Your authority.',
    virtue: 'A man said it and the two angels did not know how to record it, so Allah said: write it as My servant said it until he meets Me and I reward him for it.',
    source: 'Ibn Majah; graded weak by al-Albani',
  },
  z29: {
    title: { m: 'As many as His creation' },
    meaning: 'Glory be to Allah and praise be to Him, as many times as the number of His creation, as much as pleases Him, as heavy as His Throne, and as vast as the ink of His words.',
    virtue: 'The Prophet ﷺ told Juwayriyah: if these were weighed against all you said since morning, they would outweigh it.',
    source: 'Muslim',
  },
  z30: {
    title: { m: 'Blessings upon the Prophet ﷺ' },
    meaning: 'O Allah, send blessings and peace upon our master Muhammad and his family as You blessed Ibrahim and his family, and send grace upon Muhammad and his family as You did upon Ibrahim and his family. You are Praiseworthy, Glorious.',
    virtue: 'Whoever sends blessings on me ten times in the morning and ten in the evening will receive my intercession on the Day of Resurrection.',
    source: 'Al-Tabarani; graded good by some scholars and weak by others',
  },
  z31: {
    title: { m: 'Glorification' },
    meaning: 'Glory be to Allah and praise be to Him.',
    virtue: 'Whoever says it one hundred times a day, his sins are wiped away even if they are like the foam of the sea.',
    source: 'Bukhari and Muslim',
  },
  z32: {
    title: { m: 'Declaring the oneness of Allah' },
    meaning: 'There is no god but Allah alone, without partner. His is the dominion and His is the praise, and He is able to do all things.',
    virtue: 'It is like freeing ten slaves; a hundred good deeds are written for him, a hundred bad deeds erased, and it protects him from Satan that day until evening.',
    source: 'Bukhari and Muslim',
  },
  // The opening line (z00): no narrated reward, so no virtue or source is shown.
  z00: {
    title: { m: 'Opening words' },
    meaning: 'All praise is for Allah alone, and blessings and peace be upon the one after whom there is no prophet.',
    virtue: '',
    source: '',
    notice: 'The line with which the author of Hisn al-Muslim opens the morning and evening chapter: praising Allah and sending blessings on His Prophet ﷺ before the remembrance. It is not a narrated dhikr with a set number or a specific reward.',
  },
};
