/**
 * French for each dhikr: title, meaning, and the reward with its source. The
 * Arabic text is always shown as the original; the meaning is an explanation,
 * not a replacement. Quran meanings follow Muhammad Hamidullah’s rendering,
 * lightly adapted. Keyed by zikr id.
 */
import type { ZikrEn } from './azkarEn';

export const AZKAR_FR: Readonly<Record<string, ZikrEn>> = {
  z01: {
    title: { m: 'Début de la sourate al-Baqara' },
    meaning: 'Alif, Lam, Mim. C’est le Livre au sujet duquel il n’y a aucun doute, c’est un guide pour les pieux, qui croient à l’invisible, accomplissent la prière et dépensent de ce que Nous leur avons attribué, qui croient à ce qui t’a été descendu et à ce qui a été descendu avant toi, et qui croient fermement à la vie future. Ceux-là sont sur le bon chemin de leur Seigneur, et ce sont eux qui réussissent.',
    virtue: 'Celui qui récite quatre versets de son début, Ayat al-Kursi avec les deux versets qui la suivent, et les trois derniers versets, aucun diable ne s’approche de lui ni de sa famille ce jour-là.',
    source: 'Ad-Darimi, parole d’Ibn Mas’oud',
  },
  z02: {
    title: { m: 'Ayat al-Kursi' },
    meaning: 'Allah ! Point de divinité à part Lui, le Vivant, Celui qui subsiste par Lui-même. Ni somnolence ni sommeil ne Le saisissent. À Lui appartient tout ce qui est dans les cieux et sur la terre. Qui peut intercéder auprès de Lui sans Sa permission ? Il connaît ce qui est devant eux et ce qui est derrière eux, et de Sa science ils n’embrassent que ce qu’Il veut. Son Kursi déborde les cieux et la terre, dont la garde ne Lui coûte aucune peine. Et Il est le Très-Haut, le Très-Grand.',
    virtue: 'Celui qui la dit le matin est protégé des djinns jusqu’au soir, et celui qui la dit le soir est protégé jusqu’au matin.',
    source: 'An-Nasa’i (al-Koubra) et al-Hakim ; authentifié par al-Albani',
  },
  z03: {
    title: { m: 'Fin de la sourate al-Baqara' },
    meaning: 'C’est à Allah qu’appartient tout ce qui est dans les cieux et sur la terre. Que vous manifestiez ce qui est en vous ou que vous le cachiez, Allah vous en demandera compte. Puis Il pardonnera à qui Il veut et châtiera qui Il veut. Et Allah est Omnipotent. Le Messager a cru en ce qu’on a fait descendre vers lui venant de son Seigneur, et aussi les croyants : tous ont cru en Allah, en Ses anges, en Ses Livres et en Ses messagers : « Nous ne faisons aucune distinction entre Ses messagers. » Et ils ont dit : « Nous avons entendu et obéi. Seigneur, nous implorons Ton pardon. C’est à Toi que sera le retour. » Allah n’impose à aucune âme une charge supérieure à sa capacité. Elle sera récompensée du bien qu’elle aura fait, punie du mal qu’elle aura fait. Seigneur, ne nous châtie pas s’il nous arrive d’oublier ou de commettre une erreur. Seigneur, ne nous charge pas d’un fardeau lourd comme Tu en as chargé ceux qui vécurent avant nous. Seigneur, ne nous impose pas ce que nous ne pouvons supporter ; efface nos fautes, pardonne-nous et fais-nous miséricorde. Tu es notre Maître ; accorde-nous donc la victoire sur les peuples mécréants.',
    virtue: 'Celui qui récite la nuit les deux derniers versets d’al-Baqara, ils lui suffiront.',
    source: 'Al-Boukhari et Mouslim',
  },
  z04: {
    title: { m: 'Sourate al-Ikhlas' },
    meaning: 'Dis : « Il est Allah, Unique. Allah, Le Seul à être imploré pour ce que nous désirons. Il n’a jamais engendré, n’a pas été engendré non plus. Et nul n’est égal à Lui. »',
    virtue: 'Elle équivaut au tiers du Coran, et avec les deux sourates protectrices, dite trois fois matin et soir, elle vous suffit contre toute chose.',
    source: 'Al-Boukhari ; Abou Daoud et at-Tirmidhi',
  },
  z05: {
    title: { m: 'Sourate al-Falaq' },
    meaning: 'Dis : « Je cherche protection auprès du Seigneur de l’aube naissante, contre le mal des êtres qu’Il a créés, contre le mal de l’obscurité quand elle s’approfondit, contre le mal de celles qui soufflent sur les nœuds, et contre le mal de l’envieux quand il envie. »',
    virtue: 'Al-Ikhlas et les deux sourates protectrices, dites trois fois le soir et le matin, vous suffisent contre toute chose.',
    source: 'Abou Daoud et at-Tirmidhi ; jugé bon (hassan) par al-Albani',
  },
  z06: {
    title: { m: 'Sourate an-Nas' },
    meaning: 'Dis : « Je cherche protection auprès du Seigneur des hommes, le Souverain des hommes, la Divinité des hommes, contre le mal du mauvais conseiller, furtif, qui souffle le mal dans les poitrines des hommes, qu’il soit un djinn ou un être humain. »',
    virtue: 'Al-Ikhlas et les deux sourates protectrices, dites trois fois le soir et le matin, vous suffisent contre toute chose.',
    source: 'Abou Daoud et at-Tirmidhi ; jugé bon (hassan) par al-Albani',
  },
  z07: {
    title: { m: 'Nous voici au matin', e: 'Nous voici au soir' },
    meaning: 'Nous voici au matin (ou au soir), et la royauté appartient à Allah ; louange à Allah. Nul n’est digne d’adoration en dehors d’Allah, Seul, sans associé ; à Lui la royauté, à Lui la louange, et Il est capable de toute chose. Seigneur, je Te demande le bien de ce jour (ou de cette nuit) et de ce qui le suit, et je cherche refuge auprès de Toi contre son mal et le mal de ce qui le suit. Seigneur, je cherche refuge auprès de Toi contre la paresse et les maux de la vieillesse. Seigneur, je cherche refuge auprès de Toi contre un châtiment dans le Feu et un châtiment dans la tombe.',
    virtue: 'Le Prophète ﷺ le disait chaque matin et chaque soir ; on y cherche refuge contre la paresse, le Feu et la tombe.',
    source: 'Mouslim',
  },
  z08: {
    title: { m: 'Ô Allah, par Toi nous entrons dans le matin', e: 'Ô Allah, par Toi nous entrons dans le soir' },
    meaning: 'Ô Allah, c’est par Toi que nous entrons dans le matin et par Toi dans le soir, par Toi que nous vivons et par Toi que nous mourons, et vers Toi est la résurrection (le soir : et vers Toi est le retour).',
    virtue: 'Le Prophète ﷺ l’enseignait à ses Compagnons pour qu’ils le disent matin et soir.',
    source: 'Abou Daoud et at-Tirmidhi',
  },
  z09: {
    title: { m: 'La meilleure demande de pardon' },
    meaning: 'Ô Allah, Tu es mon Seigneur ; nul n’est digne d’adoration en dehors de Toi. Tu m’as créé et je suis Ton serviteur. Je reste fidèle à Ton pacte et à Ta promesse autant que je le peux. Je cherche refuge auprès de Toi contre le mal que j’ai commis. Je reconnais Tes bienfaits envers moi et je reconnais mes péchés ; pardonne-moi donc, car nul ne pardonne les péchés en dehors de Toi.',
    virtue: 'Celui qui le dit le jour avec conviction et meurt ce jour-là avant le soir fait partie des gens du Paradis ; de même celui qui le dit la nuit et meurt avant le matin.',
    source: 'Al-Boukhari',
  },
  z10: {
    title: { m: 'L’attestation' },
    meaning: 'Ô Allah, ce matin (ou ce soir) je Te prends à témoin, ainsi que les porteurs de Ton Trône, Tes anges et toute Ta création, que Tu es Allah, nul n’est digne d’adoration en dehors de Toi, Seul, sans associé, et que Muhammad est Ton serviteur et Ton Messager.',
    virtue: 'Celui qui le dit quatre fois, Allah l’affranchit du Feu.',
    source: 'Abou Daoud et at-Tirmidhi ; jugé faible par al-Albani',
  },
  z11: {
    title: { m: 'Gratitude pour les bienfaits' },
    meaning: 'Ô Allah, tout bienfait dont moi-même ou l’une de Tes créatures bénéficions ce matin (ou ce soir) vient de Toi Seul, sans associé. À Toi la louange et à Toi la gratitude.',
    virtue: 'Celui qui le dit le matin s’est acquitté de la gratitude de sa journée, et le soir de celle de sa nuit.',
    source: 'Abou Daoud ; jugé faible par al-Albani',
  },
  z12: {
    title: { m: 'Bienfait, santé et voile parfaits' },
    meaning: 'Ô Allah, ce matin (ou ce soir) je suis dans un bienfait, une santé et un voile protecteur venant de Toi ; parachève donc pour moi Ton bienfait, Ta santé et Ton voile dans ce monde et dans l’au-delà.',
    virtue: 'Il est rapporté que pour celui qui le dit trois fois matin et soir, il incombe à Allah de parachever Son bienfait envers lui.',
    source: 'Ibn as-Sounni ; chaîne faible',
  },
  z13: {
    title: { m: 'Refuge contre le souci et la tristesse' },
    meaning: 'Ô Allah, je cherche refuge auprès de Toi contre le souci et la tristesse, contre l’incapacité et la paresse, contre la lâcheté et l’avarice, et contre le poids des dettes et la domination des hommes.',
    virtue: 'Le Prophète ﷺ recherchait souvent ce refuge.',
    source: 'Al-Boukhari',
  },
  z14: {
    title: { m: 'La confiance en Allah' },
    meaning: 'Ô Allah, Tu es mon Seigneur ; nul n’est digne d’adoration en dehors de Toi. En Toi je place ma confiance, et Tu es le Seigneur du Trône immense. Ce qu’Allah veut est, et ce qu’Il ne veut pas n’est pas. Il n’y a de force ni de puissance que par Allah, le Très-Haut, l’Immense. Je sais qu’Allah est capable de toute chose, qu’Allah embrasse toute chose de Sa science et qu’Il a dénombré toute chose. Ô Allah, je cherche refuge auprès de Toi contre le mal de mon âme et contre le mal de tout être vivant que Tu tiens par son toupet. Mon Seigneur, certes, est sur un droit chemin.',
    virtue: 'Il est rapporté que celui qui le dit, rien de ce qu’il déteste ne l’atteindra, ni dans sa personne, ni dans sa famille, ni dans ses biens.',
    source: 'Ibn as-Sounni, d’après Abou ad-Darda’ ; chaîne faible',
  },
  z15: {
    title: { m: 'La santé du corps' },
    meaning: 'Ô Allah, accorde-moi la santé dans mon corps, mon ouïe et ma vue ; nul n’est digne d’adoration en dehors de Toi. Ô Allah, je cherche refuge auprès de Toi contre la mécréance et la pauvreté, et contre le châtiment de la tombe.',
    virtue: 'Abou Bakra le disait trois fois chaque matin et chaque soir, affirmant avoir entendu le Prophète ﷺ invoquer par ces paroles.',
    source: 'Abou Daoud et Ahmad ; jugé bon par certains savants',
  },
  z16: {
    title: { m: 'Allah me suffit' },
    meaning: 'Allah me suffit ; nul n’est digne d’adoration en dehors de Lui. En Lui je place ma confiance, et Il est le Seigneur du Trône immense.',
    virtue: 'Celui qui le dit sept fois matin et soir, Allah lui suffira pour ce qui le préoccupe.',
    source: 'Abou Daoud (5081), parole d’Abou ad-Darda’ (qu’Allah l’agrée) (mawqouf), et Ibn as-Sounni d’après le Prophète ﷺ (marfou‘). Chou‘ayb et ‘Abd al-Qadir al-Arna’out ont jugé authentique la chaîne de la parole d’Abou ad-Darda’ ; al-Albani l’a jugé inventé (mawdou‘).',
    proof: "Allah a ordonné à Son Prophète ﷺ de la dire dans Son Livre : « S’ils se détournent, dis : Allah me suffit ; il n’y a de divinité que Lui. En Lui je place ma confiance, et Il est le Seigneur du Trône immense » (sens). Ibn ‘Abbas (qu’Allah les agrée) a dit : « Allah nous suffit, et quel excellent Garant ! » fut dit par Ibrahim (sur lui la paix) lorsqu’il fut jeté dans le feu, et par Muhammad ﷺ lorsqu’on lui dit que les gens s’étaient rassemblés contre eux ; cela accrut leur foi, « ils revinrent avec un bienfait et une grâce d’Allah, sans qu’aucun mal ne les touche » (sens). Et Allah promet à celui qui place sa confiance en Lui : « Quiconque place sa confiance en Allah, Il lui suffit » (sens).",
    proofSource: "Les versets : at-Tawba 129, Al ‘Imran 173–174 et at-Talaq 3. La parole d’Ibn ‘Abbas : Sahih al-Boukhari (4563).",
  },
  z17: {
    title: { m: 'Le pardon et la santé' },
    meaning: 'Ô Allah, je Te demande le pardon et la santé dans ce monde et dans l’au-delà, dans ma religion, ma vie d’ici-bas, ma famille et mes biens. Couvre mes défauts, apaise mes craintes, et protège-moi par-devant, par-derrière, à ma droite, à ma gauche et au-dessus de moi ; je cherche refuge en Ta grandeur contre le fait d’être pris par surprise par en dessous.',
    virtue: 'Le Prophète ﷺ ne délaissait jamais ces invocations, ni le soir ni le matin.',
    source: 'Abou Daoud et Ibn Majah ; authentifié par al-Albani',
  },
  z18: {
    title: { m: 'Connaisseur de l’invisible et du visible' },
    meaning: 'Ô Allah, Connaisseur de l’invisible et du visible, Créateur des cieux et de la terre, Seigneur et Possesseur de toute chose, j’atteste que nul n’est digne d’adoration en dehors de Toi. Je cherche refuge auprès de Toi contre le mal de mon âme, contre le mal de Satan et de son appel à l’association (chirk), et contre le fait de me faire du tort ou de nuire à un musulman.',
    virtue: 'Le Prophète ﷺ l’enseigna à Abou Bakr en disant : dis-le le matin, le soir et quand tu te couches.',
    source: 'Abou Daoud et at-Tirmidhi ; authentifié par al-Albani',
  },
  z19: {
    title: { m: 'Au nom d’Allah' },
    meaning: 'Au nom d’Allah, avec le nom duquel rien sur la terre ni dans le ciel ne peut nuire, et Il est Celui qui entend tout, Celui qui sait tout.',
    virtue: 'Celui qui le dit trois fois le matin ne sera pas frappé par un malheur soudain jusqu’au soir, et le soir jusqu’au matin.',
    source: 'Abou Daoud et at-Tirmidhi ; authentifié par al-Albani',
  },
  z20: {
    title: { m: 'La satisfaction' },
    meaning: 'Je suis satisfait d’Allah comme Seigneur, de l’islam comme religion et de Muhammad ﷺ comme Prophète.',
    virtue: 'Pour celui qui le dit trois fois matin et soir, il incombe à Allah de le satisfaire le Jour de la Résurrection.',
    source: 'Ahmad et Ibn Majah',
  },
  z21: {
    title: { m: 'Ô Vivant, ô Subsistant' },
    meaning: 'Ô Vivant, ô Subsistant, c’est par Ta miséricorde que j’implore le secours. Améliore toutes mes affaires et ne me confie pas à moi-même, ne serait-ce que le temps d’un clin d’œil.',
    virtue: 'Le Prophète ﷺ conseilla à sa fille Fatima de le dire matin et soir.',
    source: 'An-Nasa’i (al-Koubra) et al-Hakim ; jugé bon (hassan) par al-Albani',
  },
  z22: {
    title: { m: 'La fitra de l’islam' },
    meaning: 'Nous voici au matin (ou au soir) sur la fitra (la nature originelle) de l’islam, sur la parole de la sincérité (l’attestation de foi), sur la religion de notre Prophète Muhammad ﷺ et sur la voie de notre père Ibrahim, monothéiste pur et soumis à Allah, qui n’était pas du nombre des associateurs.',
    virtue: 'Le Prophète ﷺ le disait chaque matin et chaque soir.',
    source: 'Ahmad ; authentifié par al-Albani',
  },
  z23: {
    title: { m: 'Le bien de ce jour', e: 'Le bien de cette nuit' },
    meaning: 'Nul n’est digne d’adoration en dehors d’Allah, Seul, sans associé ; à Lui la royauté, à Lui la louange, et Il est capable de toute chose. Ô Allah, je Te demande le bien de ce jour (ou de cette nuit) : ses ouvertures, sa victoire, sa lumière, sa bénédiction et sa guidée, et je cherche refuge auprès de Toi contre le mal qu’il contient et le mal qui vient après lui.',
    virtue: 'Le Prophète ﷺ recommandait de le dire matin et soir.',
    source: 'Abou Daoud',
  },
  z24: {
    title: { m: 'Les paroles parfaites d’Allah' },
    meaning: 'Je cherche refuge auprès des paroles parfaites d’Allah contre le mal de ce qu’Il a créé.',
    virtue: 'Celui qui le dit trois fois le soir, aucune piqûre venimeuse ne lui nuira cette nuit-là.',
    source: 'At-Tirmidhi et Ahmad ; authentifié par al-Albani',
  },
  z25: {
    title: { m: 'Sa colère et Son châtiment' },
    meaning: 'Je cherche refuge auprès des paroles parfaites d’Allah contre Sa colère et Son châtiment, contre le mal de Ses serviteurs, et contre les insinuations des diables et leur présence auprès de moi.',
    virtue: 'Le Prophète ﷺ l’enseigna à celui qui s’effraie dans son sommeil, et dit : cela ne lui nuira pas.',
    source: 'Abou Daoud et at-Tirmidhi ; jugé bon (hassan) par al-Albani',
    notice: 'Transmise pour celui qui s’effraie dans son sommeil ; elle ne fait pas partie des adhkar rapportés pour le matin et le soir, et a été ajoutée ici comme aide.',
  },
  z26: {
    title: { m: 'Contre tout diable et toute bête venimeuse' },
    meaning: 'Je cherche refuge auprès des paroles parfaites d’Allah contre tout diable et toute bête venimeuse, et contre tout mauvais œil.',
    virtue: 'Le Prophète ﷺ demandait ainsi la protection pour al-Hassan et al-Houssayn, disant que leur ancêtre Ibrahim demandait ainsi la protection pour Ismaïl et Ishaq.',
    source: 'Al-Boukhari (3371) ; at-Tirmidhi (2060) rapporte la formule « ou‘îdhoukoumâ » (je vous place tous deux sous la protection…) ; pour soi-même, on dit « a‘oûdhou » (je cherche refuge), et pour son enfant « ou‘îdhouka » (je te place sous la protection…).',
    notice: 'Tirée des formules de protection que le Prophète ﷺ disait pour al-Hassan et al-Houssayn ; elle ne fait pas partie des adhkar rapportés pour le matin et le soir, et a été ajoutée ici comme aide.',
  },
  z27: {
    title: { m: 'La science utile' },
    meaning: 'Ô Allah, je Te demande une science utile, une subsistance pure et des œuvres acceptées.',
    virtue: 'Le Prophète ﷺ le disait après la prière du Fajr, une fois le salut prononcé.',
    source: 'Ibn Majah et Ahmad ; authentifié par al-Albani',
  },
  z28: {
    title: { m: 'La louange' },
    meaning: 'Ô mon Seigneur, à Toi la louange telle qu’elle convient à la majesté de Ton visage et à la grandeur de Ton autorité.',
    virtue: 'Un homme la prononça et les deux anges ne surent comment l’inscrire ; Allah dit alors : écrivez-la telle que Mon serviteur l’a dite, jusqu’à ce qu’il Me rencontre et que Je l’en récompense.',
    source: 'Ibn Majah ; jugé faible par al-Albani',
  },
  z29: {
    title: { m: 'Autant que Sa création' },
    meaning: 'Gloire et louange à Allah, autant que le nombre de Ses créatures, autant qu’il Lui plaît, autant que le poids de Son Trône et autant que l’encre de Ses paroles.',
    virtue: 'Le Prophète ﷺ dit à Jouwayriya : si ces paroles étaient pesées contre tout ce que tu as dit depuis le matin, elles l’emporteraient.',
    source: 'Mouslim',
  },
  z30: {
    title: { m: 'La prière sur le Prophète ﷺ' },
    meaning: 'Ô Allah, prie sur notre maître Muhammad. Ou la prière abrahamique : Ô Allah, prie et accorde la paix sur notre maître Muhammad et sur sa famille, comme Tu as prié sur notre maître Ibrahim et sur sa famille, et bénis notre maître Muhammad et sa famille, comme Tu as béni notre maître Ibrahim et sa famille, dans l’univers. Tu es certes Digne de louange, Glorieux.',
    virtue: 'Celui qui prie sur moi dix fois le matin et dix fois le soir obtiendra mon intercession le Jour de la Résurrection.',
    source: 'At-Tabarani ; jugé bon par certains savants et faible par d’autres',
  },
  z31: {
    title: { m: 'La glorification' },
    meaning: 'Gloire et louange à Allah.',
    virtue: 'Celui qui le dit cent fois par jour, ses péchés sont effacés, fussent-ils comme l’écume de la mer.',
    source: 'Al-Boukhari et Mouslim',
  },
  z32: {
    title: { m: 'L’unicité d’Allah' },
    meaning: 'Nul n’est digne d’adoration en dehors d’Allah, Seul, sans associé. À Lui la royauté, à Lui la louange, et Il est capable de toute chose.',
    virtue: 'C’est comme affranchir dix esclaves ; cent bonnes actions lui sont inscrites, cent mauvaises lui sont effacées, et cela le protège de Satan ce jour-là jusqu’au soir.',
    source: 'Al-Boukhari et Mouslim',
  },
  // The opening line (z00): no narrated reward, so no virtue or source is shown.
  z00: {
    title: { m: 'Formule d’ouverture' },
    meaning: 'La louange est à Allah Seul, et que la prière et la paix soient sur celui après qui il n’y a plus de prophète.',
    virtue: '',
    source: '',
    notice: 'La phrase par laquelle l’auteur de Hisn al-Muslim ouvre le chapitre des adhkar du matin et du soir : louer Allah et prier sur Son Prophète ﷺ avant le dhikr. Ce n’est pas un dhikr rapporté (ma’thour) ; il n’a ni nombre ni récompense particulière.',
  },
};
