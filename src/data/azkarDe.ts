/**
 * German for each dhikr: title, meaning, reward and source. Quran meanings follow
 * the rendering of Bubenheim & Elyas („Der edle Qur’an“), lightly shortened in
 * step with the English. Keyed by zikr id, same keys as AZKAR_EN.
 */
import type { ZikrEn } from './azkarEn';

export const AZKAR_DE: Readonly<Record<string, ZikrEn>> = {
  z01: {
    title: { m: 'Anfang der Sure al-Baqara' },
    meaning: 'Alif-Lam-Mim. Dies ist das Buch, an dem es keinen Zweifel gibt, eine Rechtleitung für die Gottesfürchtigen, die an das Verborgene glauben, das Gebet verrichten und von dem, womit Wir sie versorgt haben, ausgeben, die an das glauben, was zu dir und was vor dir herabgesandt worden ist, und die vom Jenseits überzeugt sind. Jene folgen einer Rechtleitung von ihrem Herrn, und jene sind es, denen es wohl ergeht.',
    virtue: 'Wer vier Verse von ihrem Anfang, Ayat al-Kursi mit den zwei Versen danach und die letzten drei Verse rezitiert, dem und seiner Familie nähert sich an diesem Tag kein Satan.',
    source: 'ad-Darimi, von Ibn Mas’ud (als seine eigene Aussage)',
  },
  z02: {
    title: { m: 'Ayat al-Kursi' },
    meaning: 'Allah – es gibt keinen Gott außer Ihm, dem Lebendigen und Beständigen. Ihn überkommt weder Schlummer noch Schlaf. Ihm gehört, was in den Himmeln und was auf der Erde ist. Wer ist es, der bei Ihm Fürsprache einlegen könnte, außer mit Seiner Erlaubnis? Er weiß, was vor ihnen und was hinter ihnen liegt, sie aber umfassen nichts von Seinem Wissen, außer was Er will. Sein Thronschemel umfasst die Himmel und die Erde, und ihre Behütung beschwert Ihn nicht. Er ist der Erhabene, der Allgewaltige.',
    virtue: 'Wer ihn am Morgen spricht, ist bis zum Abend vor den Dschinn geschützt, und wer ihn am Abend spricht, ist bis zum Morgen geschützt.',
    source: 'an-Nasa’i (al-Kubra) und al-Hakim; von al-Albani als authentisch eingestuft',
  },
  z03: {
    title: { m: 'Die letzten Verse der Sure al-Baqara' },
    meaning: 'Allah gehört, was in den Himmeln und was auf der Erde ist. Ob ihr offenlegt, was in euren Seelen ist, oder es verbergt, Allah wird euch dafür zur Rechenschaft ziehen. Dann vergibt Er, wem Er will, und straft, wen Er will. Und Allah hat zu allem die Macht. Der Gesandte hat an das geglaubt, was zu ihm von seinem Herrn herabgesandt worden ist, und ebenso die Gläubigen; alle glauben an Allah, Seine Engel, Seine Bücher und Seine Gesandten. „Wir machen keinen Unterschied bei jemandem von Seinen Gesandten.“ Und sie sagen: „Wir hören und gehorchen. Gewähre uns Deine Vergebung, unser Herr! Und zu Dir ist der Ausgang.“ Allah erlegt keiner Seele mehr auf, als sie zu leisten vermag. Ihr kommt zu, was sie verdient hat, und angelastet wird ihr, was sie verdient hat. Unser Herr, belange uns nicht, wenn wir vergessen oder einen Fehler begehen. Unser Herr, lege uns keine Bürde auf, wie Du sie denjenigen vor uns auferlegt hast. Unser Herr, bürde uns nichts auf, wozu wir keine Kraft haben. Verzeihe uns, vergib uns und erbarme Dich unser. Du bist unser Schutzherr, so verhilf uns zum Sieg über das ungläubige Volk.',
    virtue: 'Wer die letzten zwei Verse der Sure al-Baqara in der Nacht rezitiert, dem genügen sie.',
    source: 'al-Buchari und Muslim',
  },
  z04: {
    title: { m: 'Sure al-Ichlas' },
    meaning: 'Sag: Er ist Allah, ein Einer, Allah, der Überlegene. Er hat nicht gezeugt und ist nicht gezeugt worden, und niemand ist Ihm jemals gleich.',
    virtue: 'Sie entspricht einem Drittel des Qur’an, und zusammen mit den zwei Schutzsuren, dreimal morgens und abends gesprochen, genügt sie dir gegen alles.',
    source: 'al-Buchari; Abu Dawud und at-Tirmidhi',
  },
  z05: {
    title: { m: 'Sure al-Falaq' },
    meaning: 'Sag: Ich nehme Zuflucht beim Herrn des Tagesanbruchs vor dem Übel dessen, was Er erschaffen hat, und vor dem Übel der Dunkelheit, wenn sie einsetzt, und vor dem Übel der Knotenanbläserinnen und vor dem Übel eines Neidenden, wenn er neidet.',
    virtue: 'Al-Ichlas und die zwei Schutzsuren, dreimal am Abend und am Morgen gesprochen, genügen dir gegen alles.',
    source: 'Abu Dawud und at-Tirmidhi; von al-Albani als gut (hasan) eingestuft',
  },
  z06: {
    title: { m: 'Sure an-Nas' },
    meaning: 'Sag: Ich nehme Zuflucht beim Herrn der Menschen, dem König der Menschen, dem Gott der Menschen, vor dem Übel des Einflüsterers, des Davonschleichenden, der in die Brüste der Menschen einflüstert, von den Dschinn und den Menschen.',
    virtue: 'Al-Ichlas und die zwei Schutzsuren, dreimal am Abend und am Morgen gesprochen, genügen dir gegen alles.',
    source: 'Abu Dawud und at-Tirmidhi; von al-Albani als gut (hasan) eingestuft',
  },
  z07: {
    title: { m: 'Wir haben den Morgen erreicht', e: 'Wir haben den Abend erreicht' },
    meaning: 'Wir haben den Morgen (bzw. den Abend) erreicht, und die Herrschaft gehört Allah; alles Lob gebührt Allah. Es gibt keinen Gott außer Allah allein, Er hat keinen Teilhaber; Ihm gehört die Herrschaft, Ihm gebührt das Lob, und Er hat zu allem die Macht. Mein Herr, ich bitte Dich um das Gute dieses Tages (bzw. dieser Nacht) und dessen, was ihm folgt, und suche Zuflucht bei Dir vor seinem Übel und dem Übel dessen, was ihm folgt. Mein Herr, ich suche Zuflucht bei Dir vor Trägheit und den Übeln des hohen Alters. Mein Herr, ich suche Zuflucht bei Dir vor einer Strafe im Feuer und einer Strafe im Grab.',
    virtue: 'Der Prophet ﷺ sprach es jeden Morgen und Abend; es ist eine Zufluchtnahme vor Trägheit, vor dem Feuer und vor dem Grab.',
    source: 'Muslim',
  },
  z08: {
    title: { m: 'O Allah, durch Dich erreichen wir den Morgen', e: 'O Allah, durch Dich erreichen wir den Abend' },
    meaning: 'O Allah, durch Dich erreichen wir den Morgen und durch Dich den Abend, durch Dich leben wir und durch Dich sterben wir, und zu Dir ist die Auferstehung (abends: und zu Dir ist der Ausgang).',
    virtue: 'Der Prophet ﷺ lehrte es seine Gefährten, damit sie es morgens und abends sprechen.',
    source: 'Abu Dawud und at-Tirmidhi',
  },
  z09: {
    title: { m: 'Das beste Bittgebet um Vergebung' },
    meaning: 'O Allah, Du bist mein Herr; es gibt keinen Gott außer Dir. Du hast mich erschaffen, und ich bin Dein Diener. Ich halte an Deinem Bund und Versprechen fest, so gut ich kann. Ich suche Zuflucht bei Dir vor dem Übel dessen, was ich getan habe. Ich erkenne Deine Gaben an mir an und bekenne meine Sünden, so vergib mir, denn niemand vergibt die Sünden außer Dir.',
    virtue: 'Wer es am Tag mit fester Überzeugung spricht und an diesem Tag vor dem Abend stirbt, gehört zu den Leuten des Paradieses; ebenso, wer es in der Nacht spricht und vor dem Morgen stirbt.',
    source: 'al-Buchari',
  },
  z10: {
    title: { m: 'Das Zeugnis' },
    meaning: 'O Allah, an diesem Morgen (bzw. Abend) rufe ich Dich zum Zeugen an, und die Träger Deines Thrones, Deine Engel und Deine ganze Schöpfung, dass Du Allah bist, dass es keinen Gott außer Dir gibt, Dir allein, ohne Teilhaber, und dass Muhammad Dein Diener und Gesandter ist.',
    virtue: 'Wer es viermal spricht, den befreit Allah vom Feuer.',
    source: 'Abu Dawud und at-Tirmidhi; von al-Albani als schwach eingestuft',
  },
  z11: {
    title: { m: 'Dank für die Gaben' },
    meaning: 'O Allah, jede Gabe, die ich oder irgendeines Deiner Geschöpfe an diesem Morgen (bzw. Abend) erhalten hat, ist von Dir allein, ohne Teilhaber. Dir gebühren Lob und Dank.',
    virtue: 'Wer es am Morgen spricht, hat den Dank für seinen Tag erbracht, und wer es am Abend spricht, den Dank für seine Nacht.',
    source: 'Abu Dawud; von al-Albani als schwach eingestuft',
  },
  z12: {
    title: { m: 'Vollkommene Gnade, Wohlergehen und Bedeckung' },
    meaning: 'O Allah, an diesem Morgen (bzw. Abend) bin ich in Gnade, Wohlergehen und Bedeckung von Dir, so vervollkommne mir Deine Gnade, Dein Wohlergehen und Deine Bedeckung im Diesseits und im Jenseits.',
    virtue: 'Es wird überliefert: Wer es dreimal morgens und abends spricht, dem gegenüber obliegt es Allah, Seine Gnade an ihm zu vervollkommnen.',
    source: 'Ibn as-Sunni; schwache Überlieferungskette',
  },
  z13: {
    title: { m: 'Zuflucht vor Sorge und Kummer' },
    meaning: 'O Allah, ich suche Zuflucht bei Dir vor Sorge und Kummer, vor Unfähigkeit und Trägheit, vor Feigheit und Geiz und davor, von Schulden und von Menschen überwältigt zu werden.',
    virtue: 'Der Prophet ﷺ suchte oft mit diesen Worten Zuflucht.',
    source: 'al-Buchari',
  },
  z14: {
    title: { m: 'Vertrauen auf Allah' },
    meaning: 'O Allah, Du bist mein Herr; es gibt keinen Gott außer Dir. Auf Dich vertraue ich, und Du bist der Herr des gewaltigen Thrones. Was Allah will, geschieht, und was Er nicht will, geschieht nicht. Es gibt keine Kraft und keine Macht außer durch Allah, den Erhabenen, den Gewaltigen. Ich weiß, dass Allah zu allem die Macht hat, dass Allah alles mit Wissen umfasst und alles zahlenmäßig erfasst hat. O Allah, ich suche Zuflucht bei Dir vor dem Übel meiner Seele und vor dem Übel jedes Lebewesens, das Du an seinem Schopf hältst. Gewiss, mein Herr ist auf einem geraden Weg.',
    virtue: 'Es wird überliefert: Wer es spricht, den trifft nichts Unliebsames, weder an ihm selbst noch an seiner Familie noch an seinem Besitz.',
    source: 'Ibn as-Sunni, von Abu ad-Darda’; schwache Überlieferungskette',
  },
  z15: {
    title: { m: 'Wohlergehen des Körpers' },
    meaning: 'O Allah, gewähre mir Wohlergehen in meinem Körper, in meinem Gehör und in meinem Augenlicht; es gibt keinen Gott außer Dir. O Allah, ich suche Zuflucht bei Dir vor dem Unglauben und der Armut und vor der Strafe des Grabes.',
    virtue: 'Abu Bakra sprach es jeden Morgen und Abend dreimal und sagte, er habe den Propheten ﷺ mit diesen Worten bitten hören.',
    source: 'Abu Dawud und Ahmad; von einigen Gelehrten als gut eingestuft',
  },
  z16: {
    title: { m: 'Allah genügt mir' },
    meaning: 'Allah genügt mir; es gibt keinen Gott außer Ihm. Auf Ihn vertraue ich, und Er ist der Herr des gewaltigen Thrones.',
    virtue: 'Wer es siebenmal morgens und abends spricht, dem genügt Allah in dem, was ihn bekümmert.',
    source: 'Abu Dawud (5081), von Abu ad-Darda’ (möge Allah mit ihm zufrieden sein) als seine eigene Aussage (mauquf), und Ibn as-Sunni vom Propheten ﷺ (marfu‘). Schu‘aib und ‘Abd al-Qadir al-Arna’ut stuften die Kette der Aussage Abu ad-Darda’s als authentisch ein; al-Albani urteilte, sie sei erfunden (maudu‘).',
    proof: "Allah befahl Seinem Propheten ﷺ in Seinem Buch, es zu sagen: „Wenn sie sich abwenden, so sag: Allah genügt mir; es gibt keinen Gott außer Ihm. Auf Ihn verlasse ich mich, und Er ist der Herr des gewaltigen Thrones“ (sinngemäß). Ibn ‘Abbas (möge Allah mit ihnen beiden zufrieden sein) sagte: „Allah genügt uns, und welch vortrefflicher Sachwalter ist Er!“ sagte Ibrahim (Friede sei mit ihm), als er ins Feuer geworfen wurde, und Muhammad ﷺ, als man ihm sagte, die Leute hätten sich gegen sie versammelt; es mehrte ihren Glauben, „und sie kehrten mit Gunst und Huld von Allah zurück, ohne dass sie Böses berührte“ (sinngemäß). Und Allah verheißt dem, der sich auf Ihn verlässt: „Wer sich auf Allah verlässt, dem genügt Er“ (sinngemäß).",
    proofSource: "Die Verse: at-Tauba 129, Al ‘Imran 173–174 und at-Talaq 3. Die Worte Ibn ‘Abbas’: Sahih al-Buchari (4563).",
  },
  z17: {
    title: { m: 'Verzeihung und Wohlergehen' },
    meaning: 'O Allah, ich bitte Dich um Verzeihung und Wohlergehen im Diesseits und im Jenseits, in meiner Religion, meinem weltlichen Leben, meiner Familie und meinem Besitz. Bedecke meine Blößen, beruhige meine Ängste und behüte mich von vorn, von hinten, von rechts, von links und von oben; ich suche Zuflucht bei Deiner Erhabenheit davor, unversehens von unten her vernichtet zu werden.',
    virtue: 'Der Prophet ﷺ ließ diese Bittgebete weder am Abend noch am Morgen aus.',
    source: 'Abu Dawud und Ibn Madscha; von al-Albani als authentisch eingestuft',
  },
  z18: {
    title: { m: 'Kenner des Verborgenen und des Offenbaren' },
    meaning: 'O Allah, Kenner des Verborgenen und des Offenbaren, Schöpfer der Himmel und der Erde, Herr und Besitzer aller Dinge, ich bezeuge, dass es keinen Gott außer Dir gibt. Ich suche Zuflucht bei Dir vor dem Übel meiner Seele, vor dem Übel des Satans und seiner Verleitung zur Beigesellung (Schirk) und davor, mir selbst Unrecht zu tun oder einem Muslim Schaden zuzufügen.',
    virtue: 'Der Prophet ﷺ lehrte es Abu Bakr und sagte: Sprich es am Morgen, am Abend und wenn du dich schlafen legst.',
    source: 'Abu Dawud und at-Tirmidhi; von al-Albani als authentisch eingestuft',
  },
  z19: {
    title: { m: 'Im Namen Allahs' },
    meaning: 'Im Namen Allahs, mit dessen Namen nichts auf der Erde und nichts im Himmel schaden kann, und Er ist der Allhörende, der Allwissende.',
    virtue: 'Wer es am Morgen dreimal spricht, den trifft bis zum Abend kein plötzliches Unheil, und wer es am Abend spricht, bis zum Morgen.',
    source: 'Abu Dawud und at-Tirmidhi; von al-Albani als authentisch eingestuft',
  },
  z20: {
    title: { m: 'Zufriedenheit' },
    meaning: 'Ich bin zufrieden mit Allah als Herrn, mit dem Islam als Religion und mit Muhammad ﷺ als Propheten.',
    virtue: 'Wer es dreimal morgens und abends spricht, dem gegenüber obliegt es Allah, ihn am Tag der Auferstehung zufriedenzustellen.',
    source: 'Ahmad und Ibn Madscha',
  },
  z21: {
    title: { m: 'O Lebendiger, o Beständiger' },
    meaning: 'O Lebendiger, o Beständiger, durch Deine Barmherzigkeit suche ich Hilfe. Bringe all meine Angelegenheiten in Ordnung und überlasse mich nicht mir selbst, nicht einmal für einen Augenblick.',
    virtue: 'Der Prophet ﷺ riet seiner Tochter Fatima, es morgens und abends zu sprechen.',
    source: 'an-Nasa’i (al-Kubra) und al-Hakim; von al-Albani als gut (hasan) eingestuft',
  },
  z22: {
    title: { m: 'Die Fitra des Islam' },
    meaning: 'Wir haben den Morgen (bzw. den Abend) erreicht, festhaltend an der natürlichen Anlage (Fitra) des Islam, am Wort der Aufrichtigkeit (dem Glaubensbekenntnis), an der Religion unseres Propheten Muhammad ﷺ und am Glaubensweg unseres Vaters Ibrahim, der Anhänger des rechten Glaubens und Allah ergeben war und nicht zu den Götzendienern gehörte.',
    virtue: 'Der Prophet ﷺ sprach es jeden Morgen und Abend.',
    source: 'Ahmad; von al-Albani als authentisch eingestuft',
  },
  z23: {
    title: { m: 'Das Gute dieses Tages', e: 'Das Gute dieser Nacht' },
    meaning: 'Es gibt keinen Gott außer Allah allein, Er hat keinen Teilhaber; Ihm gehört die Herrschaft, Ihm gebührt das Lob, und Er hat zu allem die Macht. O Allah, ich bitte Dich um das Gute dieses Tages (bzw. dieser Nacht): seine Öffnung, seinen Sieg, sein Licht, seinen Segen und seine Rechtleitung, und ich suche Zuflucht bei Dir vor dem Übel in ihm und dem Übel danach.',
    virtue: 'Der Prophet ﷺ empfahl, es morgens und abends zu sprechen.',
    source: 'Abu Dawud',
  },
  z24: {
    title: { m: 'Die vollkommenen Worte Allahs' },
    meaning: 'Ich nehme Zuflucht bei den vollkommenen Worten Allahs vor dem Übel dessen, was Er erschaffen hat.',
    virtue: 'Wer es am Abend dreimal spricht, dem schadet in dieser Nacht kein giftiger Stich.',
    source: 'at-Tirmidhi und Ahmad; von al-Albani als authentisch eingestuft',
  },
  z25: {
    title: { m: 'Vor Seinem Zorn und Seiner Strafe' },
    meaning: 'Ich nehme Zuflucht bei den vollkommenen Worten Allahs vor Seinem Zorn und Seiner Strafe, vor dem Übel Seiner Diener und vor den Einflüsterungen der Satane und davor, dass sie zu mir kommen.',
    virtue: 'Der Prophet ﷺ lehrte es denjenigen, der im Schlaf erschrickt, und sagte: Dann wird es ihm nicht schaden.',
    source: 'Abu Dawud und at-Tirmidhi; von al-Albani als gut (hasan) eingestuft',
    notice: 'Überliefert für den, der im Schlaf erschrickt; es gehört nicht zu den überlieferten Adhkar für Morgen und Abend und wurde hier als Hilfe hinzugefügt.',
  },
  z26: {
    title: { m: 'Vor jedem Satan und Giftgetier' },
    meaning: 'Ich nehme Zuflucht bei den vollkommenen Worten Allahs vor jedem Satan und jedem giftigen Getier und vor jedem bösen Blick.',
    virtue: 'Der Prophet ﷺ erbat damit Schutz für al-Hasan und al-Husain und sagte, ihr Vorfahre Ibrahim habe damit für Isma’il und Ishaq Schutz erbeten.',
    source: 'al-Buchari (3371); at-Tirmidhi (2060) überliefert den Wortlaut „u‘idhukuma“ (ich stelle euch beide unter den Schutz …); für sich selbst sagt man „a‘udhu“ (ich nehme Zuflucht), für sein Kind „u‘idhuka“ (ich stelle dich unter den Schutz …).',
    notice: 'Aus den Worten, mit denen der Prophet ﷺ für al-Hasan und al-Husain Schutz erbat; es gehört nicht zu den überlieferten Adhkar für Morgen und Abend und wurde hier als Hilfe hinzugefügt.',
  },
  z27: {
    title: { m: 'Nützliches Wissen' },
    meaning: 'O Allah, ich bitte Dich um nützliches Wissen, gute Versorgung und angenommene Taten.',
    virtue: 'Der Prophet ﷺ sprach es nach dem Fadschr-Gebet, wenn er es beendet hatte.',
    source: 'Ibn Madscha und Ahmad; von al-Albani als authentisch eingestuft',
  },
  z28: {
    title: { m: 'Lobpreis' },
    meaning: 'O mein Herr, Dir gebührt das Lob, wie es der Majestät Deines Angesichts und der Größe Deiner Macht entspricht.',
    virtue: 'Ein Mann sprach es, und die beiden Engel wussten nicht, wie sie es aufschreiben sollten. Da sagte Allah: Schreibt es so, wie Mein Diener es gesagt hat, bis er Mir begegnet und Ich ihn dafür belohne.',
    source: 'Ibn Madscha; von al-Albani als schwach eingestuft',
  },
  z29: {
    title: { m: 'So zahlreich wie Seine Schöpfung' },
    meaning: 'Preis sei Allah und Lob sei Ihm, so oft wie die Zahl Seiner Geschöpfe, so viel, wie es Ihm gefällt, so schwer wie das Gewicht Seines Thrones und so viel wie die Tinte Seiner Worte.',
    virtue: 'Der Prophet ﷺ sagte zu Dschuwairiya: Würden diese Worte gegen alles gewogen, was du seit dem Morgen gesagt hast, sie würden es überwiegen.',
    source: 'Muslim',
  },
  z30: {
    title: { m: 'Segenswünsche für den Propheten ﷺ' },
    meaning: 'O Allah, sprich Segen über unseren Meister Muhammad. Oder das ibrahimische Segensgebet: O Allah, sprich Segen und Frieden über unseren Meister Muhammad und seine Familie, wie Du Segen über unseren Meister Ibrahim und seine Familie gesprochen hast, und segne unseren Meister Muhammad und seine Familie, wie Du unseren Meister Ibrahim und seine Familie gesegnet hast, in den Welten. Du bist wahrlich lobenswürdig und ruhmvoll.',
    virtue: 'Wer am Morgen zehnmal und am Abend zehnmal Segen über mich spricht, dem wird am Tag der Auferstehung meine Fürsprache zuteil.',
    source: 'at-Tabarani; von einigen Gelehrten als gut, von anderen als schwach eingestuft',
  },
  z31: {
    title: { m: 'Lobpreisung' },
    meaning: 'Preis sei Allah und Lob sei Ihm.',
    virtue: 'Wer es hundertmal am Tag spricht, dem werden seine Sünden getilgt, selbst wenn sie so viel wären wie der Schaum des Meeres.',
    source: 'al-Buchari und Muslim',
  },
  z32: {
    title: { m: 'Bezeugung der Einheit Allahs' },
    meaning: 'Es gibt keinen Gott außer Allah allein, Er hat keinen Teilhaber. Ihm gehört die Herrschaft und Ihm gebührt das Lob, und Er hat zu allem die Macht.',
    virtue: 'Es ist, als würde man zehn Sklaven befreien; hundert gute Taten werden ihm aufgeschrieben, hundert schlechte Taten getilgt, und es schützt ihn an diesem Tag bis zum Abend vor dem Satan.',
    source: 'al-Buchari und Muslim',
  },
  // The opening line (z00): no narrated reward, so no virtue or source is shown.
  z00: {
    title: { m: 'Eröffnungsformel' },
    meaning: 'Alles Lob gebührt Allah allein, und Segen und Frieden seien auf dem, nach dem es keinen Propheten mehr gibt.',
    virtue: '',
    source: '',
    notice: 'Der Satz, mit dem der Verfasser von Hisn al-Muslim das Kapitel der Adhkar für Morgen und Abend eröffnet: Allah loben und Segen auf Seinen Propheten ﷺ sprechen, bevor man mit dem Dhikr beginnt. Es ist kein überlieferter Dhikr; er hat weder eine feste Zahl noch einen besonderen Lohn.',
  },
};
