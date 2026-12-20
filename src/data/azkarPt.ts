/**
 * European Portuguese for each dhikr: title, meaning, and the reward with its
 * source. The Arabic text is always shown as the original; the meaning is an
 * explanation, not a replacement. Quran meanings follow Helmi Nasr’s rendering
 * («Tradução do Sentido do Nobre Alcorão»), adapted to pt-PT spelling.
 * Keyed by zikr id.
 */
import type { ZikrEn } from './azkarEn';

export const AZKAR_PT: Readonly<Record<string, ZikrEn>> = {
  z01: {
    title: { m: 'Início da surata al-Baqara' },
    meaning: 'Alif, Lam, Mim. Esse é o Livro, sobre o qual não há dúvida alguma: é orientação para os piedosos, que creem no Invisível, cumprem a oração e despendem do que lhes damos por sustento; e que creem no que foi descido para ti e no que foi descido antes de ti, e se convencem da Derradeira Vida. Esses estão em orientação do seu Senhor, e esses são os bem-aventurados.',
    virtue: 'Quem recitar quatro versículos do seu início, o Ayat al-Kursi com os dois versículos que se lhe seguem, e os três últimos versículos, nenhum demónio se aproximará dele nem da sua família nesse dia.',
    source: 'Ad-Darimi, palavras de Ibn Mas’ud (mawquf)',
  },
  z02: {
    title: { m: 'Ayat al-Kursi' },
    meaning: 'Allah, não existe deus senão Ele, o Vivente, Aquele que subsiste por Si mesmo. Não O tomam nem sonolência nem sono. D’Ele é o que há nos céus e o que há na terra. Quem intercederá junto d’Ele senão com a Sua permissão? Ele sabe o que está adiante deles e o que está detrás deles, e nada abarcam da Sua ciência senão aquilo que Ele quer. O Seu Kursi abrange os céus e a terra, e não O afadiga custodiá-los. E Ele é o Altíssimo, o Magnífico.',
    virtue: 'Quem o disser de manhã fica protegido dos jinns até ao entardecer, e quem o disser à tarde fica protegido deles até de manhã.',
    source: 'An-Nasa’i (al-Kubra) e al-Hakim; autenticado por al-Albani',
  },
  z03: {
    title: { m: 'Final da surata al-Baqara' },
    meaning: 'De Allah é o que há nos céus e o que há na terra. E, se mostrardes o que há nas vossas almas ou o esconderdes, Allah pedir-vos-á conta disso. Então, Ele perdoará a quem quiser e castigará a quem quiser. E Allah, sobre todas as coisas, é Omnipotente. O Mensageiro crê no que foi descido para ele, do seu Senhor, e assim também os crentes. Todos creem em Allah, nos Seus anjos, nos Seus Livros e nos Seus Mensageiros: «Não fazemos distinção entre nenhum dos Seus Mensageiros.» E dizem: «Ouvimos e obedecemos. Rogamos o Teu perdão, Senhor nosso! E a Ti será o destino.» Allah não impõe a alma alguma senão o que é da sua capacidade. A ela, o que de bom ela logrou, e contra ela, o que de mau ela cometeu. «Senhor nosso! Não nos culpes, se esquecermos ou errarmos. Senhor nosso! Não nos imponhas fardo como o impuseste aos que foram antes de nós. Senhor nosso! Não nos sobrecarregues com aquilo para o qual não temos força. Indulta-nos, perdoa-nos e tem misericórdia de nós. Tu és o nosso Protetor; então, socorre-nos contra o povo renegador da Fé.»',
    virtue: 'Quem recitar à noite os dois últimos versículos da surata al-Baqara, eles bastar-lhe-ão.',
    source: 'Al-Bukhari e Muslim',
  },
  z04: {
    title: { m: 'Surata al-Ikhlas' },
    meaning: 'Diz: «Ele é Allah, Único. Allah é o Solicitado (Aquele a Quem todos recorrem). Não gerou e não foi gerado. E não há ninguém igual a Ele.»',
    virtue: 'Equivale a um terço do Alcorão; e, com as duas suratas de proteção, recitada três vezes de manhã e à tarde, basta-lhe contra tudo.',
    source: 'Al-Bukhari; Abu Dawud e at-Tirmidhi',
  },
  z05: {
    title: { m: 'Surata al-Falaq' },
    meaning: 'Diz: «Refugio-me no Senhor da Alvorada, contra o mal daquilo que Ele criou, e contra o mal da escuridão, quando se adensa, e contra o mal das sopradoras dos nós, e contra o mal do invejoso, quando inveja.»',
    virtue: 'Al-Ikhlas e as duas suratas de proteção, recitadas três vezes à tarde e de manhã, bastam-lhe contra tudo.',
    source: 'Abu Dawud e at-Tirmidhi; considerado bom (hasan) por al-Albani',
  },
  z06: {
    title: { m: 'Surata an-Nas' },
    meaning: 'Diz: «Refugio-me no Senhor dos homens, o Rei dos homens, a Divindade dos homens, contra o mal do sussurrador, que se esgueira, que sussurra perfídias nos peitos dos homens, seja ele dos jinns, seja dos homens.»',
    virtue: 'Al-Ikhlas e as duas suratas de proteção, recitadas três vezes à tarde e de manhã, bastam-lhe contra tudo.',
    source: 'Abu Dawud e at-Tirmidhi; considerado bom (hasan) por al-Albani',
  },
  z07: {
    title: { m: 'Chegámos à manhã', e: 'Chegámos à tarde' },
    meaning: 'Chegámos à manhã (ou à tarde), e o reino pertence a Allah; louvado seja Allah. Não há divindade além de Allah, Único, sem associado; a Ele pertence o reino e a Ele pertence o louvor, e Ele é capaz de todas as coisas. Senhor, peço-Te o bem do que há neste dia (ou nesta noite) e o bem do que vem depois dele, e refugio-me em Ti contra o mal do que há neste dia e o mal do que vem depois dele. Senhor, refugio-me em Ti contra a preguiça e os males da velhice. Senhor, refugio-me em Ti contra um castigo no Fogo e um castigo no túmulo.',
    virtue: 'O Profeta ﷺ dizia-o todas as manhãs e todas as tardes; nele procura-se refúgio contra a preguiça, o castigo do Fogo e o castigo do túmulo.',
    source: 'Muslim',
  },
  z08: {
    title: { m: 'Ó Allah, por Ti chegámos à manhã', e: 'Ó Allah, por Ti chegámos à tarde' },
    meaning: 'Ó Allah, por Ti chegámos à manhã e por Ti chegámos à tarde, por Ti vivemos e por Ti morremos, e para Ti é a ressurreição (à tarde: e para Ti é o destino).',
    virtue: 'O Profeta ﷺ ensinava-o aos seus Companheiros para o dizerem de manhã e à tarde.',
    source: 'Abu Dawud e at-Tirmidhi',
  },
  z09: {
    title: { m: 'O melhor pedido de perdão' },
    meaning: 'Ó Allah, Tu és o meu Senhor; não há divindade além de Ti. Criaste-me e eu sou o Teu servo. Mantenho-me fiel ao Teu pacto e à Tua promessa tanto quanto posso. Refugio-me em Ti contra o mal do que fiz. Reconheço perante Ti a Tua graça sobre mim e reconheço o meu pecado; perdoa-me, pois, porque ninguém perdoa os pecados além de Ti.',
    virtue: 'Quem o disser durante o dia, com convicção, e morrer nesse dia antes do entardecer, será dos habitantes do Paraíso; e o mesmo para quem o disser à noite e morrer antes da manhã.',
    source: 'Al-Bukhari',
  },
  z10: {
    title: { m: 'O testemunho' },
    meaning: 'Ó Allah, nesta manhã (ou nesta tarde) tomo-Te por testemunha, e tomo por testemunhas os portadores do Teu Trono, os Teus anjos e toda a Tua criação, de que Tu és Allah, não há divindade além de Ti, Único, sem associado, e de que Muhammad é o Teu servo e o Teu Mensageiro.',
    virtue: 'Quem o disser quatro vezes, Allah liberta-o do Fogo.',
    source: 'Abu Dawud e at-Tirmidhi; considerado fraco por al-Albani',
  },
  z11: {
    title: { m: 'Gratidão pelas graças' },
    meaning: 'Ó Allah, toda a graça que, nesta manhã (ou nesta tarde), está comigo ou com qualquer uma das Tuas criaturas vem só de Ti, sem associado. A Ti pertence o louvor e a Ti pertence a gratidão.',
    virtue: 'Quem o disser de manhã cumpriu a gratidão devida pelo seu dia, e quem o disser à tarde cumpriu a gratidão devida pela sua noite.',
    source: 'Abu Dawud; considerado fraco por al-Albani',
  },
  z12: {
    title: { m: 'Graça, bem-estar e resguardo completos' },
    meaning: 'Ó Allah, nesta manhã (ou nesta tarde) encontro-me, por Ti, em graça, bem-estar e resguardo; completa, pois, sobre mim a Tua graça, o Teu bem-estar e o Teu resguardo, neste mundo e no Além.',
    virtue: 'Narra-se que, para quem o disser três vezes de manhã e à tarde, cabe a Allah completar-lhe a Sua graça.',
    source: 'Ibn as-Sunni; cadeia fraca',
  },
  z13: {
    title: { m: 'Refúgio contra a preocupação e a tristeza' },
    meaning: 'Ó Allah, refugio-me em Ti contra a preocupação e a tristeza, refugio-me em Ti contra a incapacidade e a preguiça, refugio-me em Ti contra a cobardia e a avareza, e refugio-me em Ti contra o peso das dívidas e a opressão dos homens.',
    virtue: 'O Profeta ﷺ procurava muitas vezes este refúgio.',
    source: 'Al-Bukhari',
  },
  z14: {
    title: { m: 'A confiança em Allah' },
    meaning: 'Ó Allah, Tu és o meu Senhor; não há divindade além de Ti. Em Ti confio, e Tu és o Senhor do magnífico Trono. O que Allah quer acontece, e o que Ele não quer não acontece. Não há poder nem força senão por Allah, o Altíssimo, o Magnífico. Sei que Allah é capaz de todas as coisas, que Allah abarca todas as coisas com a Sua ciência e que enumerou todas as coisas. Ó Allah, refugio-me em Ti contra o mal da minha alma e contra o mal de todo o ser vivo que Tu seguras pelo topete. Certamente, o meu Senhor está num caminho reto.',
    virtue: 'Narra-se que, a quem o disser, nada do que detesta o atingirá, nem na sua pessoa, nem na sua família, nem nos seus bens.',
    source: 'Ibn as-Sunni, de Abu ad-Darda’; cadeia fraca',
  },
  z15: {
    title: { m: 'A saúde do corpo' },
    meaning: 'Ó Allah, dá-me saúde no meu corpo; ó Allah, dá-me saúde na minha audição; ó Allah, dá-me saúde na minha visão; não há divindade além de Ti. Ó Allah, refugio-me em Ti contra a descrença e a pobreza, e refugio-me em Ti contra o castigo do túmulo; não há divindade além de Ti.',
    virtue: 'Abu Bakra dizia-o três vezes todas as manhãs e todas as tardes, e dizia: «Ouvi o Profeta ﷺ invocar com estas palavras.»',
    source: 'Abu Dawud e Ahmad; considerado bom por alguns sábios',
  },
  z16: {
    title: { m: 'Allah basta-me' },
    meaning: 'Allah basta-me. Não existe deus senão Ele. N’Ele confio, e Ele é o Senhor do magnífico Trono.',
    virtue: 'Quem o disser sete vezes de manhã e à tarde, Allah bastar-lhe-á naquilo que o preocupa.',
    source: 'Abu Dawud (5081), palavras de Abu ad-Darda’ (que Allah esteja satisfeito com ele) (mawquf), e Ibn as-Sunni atribuído ao Profeta ﷺ (marfu‘). Shu‘ayb e ‘Abd al-Qadir al-Arna’ut consideraram autêntica a cadeia das palavras de Abu ad-Darda’; al-Albani julgou-o inventado (mawdu‘).',
    proof: "Allah ordenou ao Seu Profeta ﷺ que a dissesse no Seu Livro: «Se se afastarem, diz: Allah basta-me; não há divindade além d’Ele. N’Ele confio, e Ele é o Senhor do Trono magnífico» (sentido). Ibn ‘Abbas (que Allah esteja satisfeito com ambos) disse: «Allah basta-nos, e que excelente Guardião!» foi dito por Ibrahim (que a paz esteja com ele) quando foi lançado ao fogo, e por Muhammad ﷺ quando lhe disseram que as pessoas se tinham reunido contra eles; isso aumentou-lhes a fé, «e regressaram com graça e favor de Allah, sem que mal algum os tocasse» (sentido). E Allah promete a quem n’Ele confia: «Quem confia em Allah, Ele basta-lhe» (sentido).",
    proofSource: "Os versículos: at-Tawba 129, Al ‘Imran 173–174 e at-Talaq 3. As palavras de Ibn ‘Abbas: Sahih al-Bukhari (4563).",
  },
  z17: {
    title: { m: 'O perdão e o bem-estar' },
    meaning: 'Ó Allah, peço-Te o perdão e o bem-estar neste mundo e no Além. Ó Allah, peço-Te o perdão e o bem-estar na minha religião e na minha vida terrena, na minha família e nos meus bens. Ó Allah, cobre as minhas falhas e tranquiliza os meus temores. Ó Allah, protege-me pela frente e por trás, pela minha direita e pela minha esquerda, e por cima de mim; e refugio-me na Tua grandeza contra ser atingido de surpresa por baixo de mim.',
    virtue: 'O Profeta ﷺ nunca deixava estas invocações, nem à tarde nem de manhã.',
    source: 'Abu Dawud e Ibn Majah; autenticado por al-Albani',
  },
  z18: {
    title: { m: 'Sabedor do invisível e do visível' },
    meaning: 'Ó Allah, Sabedor do invisível e do visível, Criador dos céus e da terra, Senhor e Soberano de todas as coisas, testemunho que não há divindade além de Ti. Refugio-me em Ti contra o mal da minha alma, contra o mal de Satanás e do seu shirk (a associação de outros a Allah), e contra cometer um mal contra mim próprio ou causá-lo a um muçulmano.',
    virtue: 'O Profeta ﷺ ensinou-o a Abu Bakr e disse: «Diz-o de manhã, à tarde e quando te deitares.»',
    source: 'Abu Dawud e at-Tirmidhi; autenticado por al-Albani',
  },
  z19: {
    title: { m: 'Em nome de Allah' },
    meaning: 'Em nome de Allah, com cujo nome nada na terra nem no céu causa dano, e Ele é o Omniouvinte, o Omnisciente.',
    virtue: 'Quem o disser três vezes de manhã não será atingido por uma calamidade súbita até ao entardecer, e quem o disser à tarde não será atingido até de manhã.',
    source: 'Abu Dawud e at-Tirmidhi; autenticado por al-Albani',
  },
  z20: {
    title: { m: 'O contentamento' },
    meaning: 'Contento-me com Allah como Senhor, com o Islão como religião e com Muhammad ﷺ como Profeta.',
    virtue: 'Quem o disser três vezes de manhã e à tarde, cabe a Allah contentá-lo no Dia da Ressurreição.',
    source: 'Ahmad e Ibn Majah',
  },
  z21: {
    title: { m: 'Ó Vivente, ó Subsistente' },
    meaning: 'Ó Vivente, ó Subsistente, pela Tua misericórdia imploro socorro. Corrige todos os meus assuntos e não me entregues a mim mesmo, nem por um piscar de olhos.',
    virtue: 'O Profeta ﷺ aconselhou a sua filha Fátima a dizê-lo de manhã e à tarde.',
    source: 'An-Nasa’i (al-Kubra) e al-Hakim; considerado bom (hasan) por al-Albani',
  },
  z22: {
    title: { m: 'A fitra do Islão' },
    meaning: 'Chegámos à manhã (ou à tarde) na fitra (a natureza original) do Islão, na palavra da sinceridade (o testemunho de fé), na religião do nosso Profeta Muhammad ﷺ e na crença do nosso pai Ibrahim, monoteísta sincero e submisso a Allah, que não era dos idólatras.',
    virtue: 'O Profeta ﷺ dizia-o todas as manhãs e todas as tardes.',
    source: 'Ahmad; autenticado por al-Albani',
  },
  z23: {
    title: { m: 'O bem deste dia', e: 'O bem desta noite' },
    meaning: 'Não há divindade além de Allah, Único, sem associado; a Ele pertence o reino e a Ele pertence o louvor, e Ele é capaz de todas as coisas. Ó Allah, peço-Te o bem deste dia (ou desta noite): a sua abertura, a sua vitória, a sua luz, a sua bênção e a sua orientação; e refugio-me em Ti contra o mal do que nele há e o mal do que vem depois dele.',
    virtue: 'O Profeta ﷺ orientava a dizê-lo de manhã e à tarde.',
    source: 'Abu Dawud',
  },
  z24: {
    title: { m: 'As palavras perfeitas de Allah' },
    meaning: 'Refugio-me nas palavras perfeitas de Allah contra o mal daquilo que Ele criou.',
    virtue: 'Quem o disser três vezes à tarde, nenhuma picada venenosa o prejudicará nessa noite.',
    source: 'At-Tirmidhi e Ahmad; autenticado por al-Albani',
  },
  z25: {
    title: { m: 'Contra a Sua ira e castigo' },
    meaning: 'Refugio-me nas palavras perfeitas de Allah contra a Sua ira e o Seu castigo, contra o mal dos Seus servos, contra as incitações dos demónios e contra a sua presença junto de mim.',
    virtue: 'O Profeta ﷺ ensinou-o a quem se assustava durante o sono e disse: «Pois isso não lhe fará mal.»',
    source: 'Abu Dawud e at-Tirmidhi; considerado bom (hasan) por al-Albani',
    notice: 'Narrado para quem se assusta durante o sono; não faz parte dos adhkar transmitidos para a manhã e a tarde, e foi acrescentado aqui como ajuda.',
  },
  z26: {
    title: { m: 'Contra todo o demónio e bicho venenoso' },
    meaning: 'Refugio-me nas palavras perfeitas de Allah contra todo o demónio e todo o bicho venenoso, e contra todo o mau-olhado.',
    virtue: 'O Profeta ﷺ pedia com estas palavras proteção para al-Hasan e al-Husayn, e dizia: «O vosso pai (Ibrahim) pedia com elas proteção para Ismail e Ishaq.»',
    source: 'Al-Bukhari (3371); at-Tirmidhi (2060) relata as palavras «u‘idhukuma» (coloco-vos a ambos sob a proteção…); para si mesmo diz-se «a‘udhu» (refugio-me), e para o seu filho «u‘idhuka» (coloco-te sob a proteção…).',
    notice: 'Das palavras com que o Profeta ﷺ pedia proteção para al-Hasan e al-Husayn; não faz parte dos adhkar transmitidos para a manhã e a tarde, e foi acrescentado aqui como ajuda.',
  },
  z27: {
    title: { m: 'O conhecimento útil' },
    meaning: 'Ó Allah, peço-Te um conhecimento útil, um sustento puro e obras aceites.',
    virtue: 'O Profeta ﷺ dizia-o depois da oração do Fajr, ao fazer o salam.',
    source: 'Ibn Majah e Ahmad; autenticado por al-Albani',
  },
  z28: {
    title: { m: 'O louvor' },
    meaning: 'Ó meu Senhor, a Ti pertence o louvor, tal como convém à majestade da Tua Face e à grandeza da Tua autoridade.',
    virtue: 'Um homem disse-o e os dois anjos ficaram sem saber como o registar; então Allah disse: «Escrevam-no tal como o Meu servo o disse, até que Me encontre e Eu o recompense por isso.»',
    source: 'Ibn Majah; considerado fraco por al-Albani',
  },
  z29: {
    title: { m: 'O número da Sua criação' },
    meaning: 'Glorificado e louvado seja Allah, tantas vezes quanto o número das Suas criaturas, quanto Lhe agrada, quanto o peso do Seu Trono e quanto a tinta das Suas palavras.',
    virtue: 'O Profeta ﷺ disse a Juwayriya: «Se estas palavras fossem pesadas contra tudo o que disseste desde a manhã, pesariam mais.»',
    source: 'Muslim',
  },
  z30: {
    title: { m: 'Salawat sobre o Profeta ﷺ' },
    meaning: 'Ó Allah, exalta o nosso senhor Muhammad. Ou a salat ibrahimiyya: Ó Allah, exalta e concede a paz ao nosso senhor Muhammad e à família do nosso senhor Muhammad, como exaltaste o nosso senhor Ibrahim e a família do nosso senhor Ibrahim; e abençoa o nosso senhor Muhammad e a família do nosso senhor Muhammad, como abençoaste o nosso senhor Ibrahim e a família do nosso senhor Ibrahim, entre os mundos. Certamente, Tu és Louvável, Glorioso.',
    virtue: 'Quem invocar bênçãos sobre mim dez vezes de manhã e dez vezes à tarde, a minha intercessão alcançá-lo-á no Dia da Ressurreição.',
    source: 'At-Tabarani; considerado bom por alguns sábios e fraco por outros',
  },
  z31: {
    title: { m: 'O tasbih' },
    meaning: 'Glorificado e louvado seja Allah.',
    virtue: 'Quem o disser cem vezes num dia terá os seus pecados apagados, ainda que sejam como a espuma do mar.',
    source: 'Al-Bukhari e Muslim',
  },
  z32: {
    title: { m: 'O tahlil' },
    meaning: 'Não há divindade além de Allah, Único, sem associado. A Ele pertence o reino e a Ele pertence o louvor, e Ele é capaz de todas as coisas.',
    virtue: 'Equivale a libertar dez escravos; são-lhe registadas cem boas ações e apagadas cem más ações, e é para ele uma proteção contra Satanás nesse dia até ao entardecer.',
    source: 'Al-Bukhari e Muslim',
  },
  // The opening line (z00): no narrated reward, so no virtue or source is shown.
  z00: {
    title: { m: 'Fórmula de abertura' },
    meaning: 'Todo o louvor pertence somente a Allah, e que a bênção e a paz estejam sobre aquele depois do qual não há profeta.',
    virtue: '',
    source: '',
    notice: 'A frase com que o autor de Hisn al-Muslim abre o capítulo dos adhkar da manhã e da tarde: louvar a Allah e pedir bênçãos sobre o Seu Profeta ﷺ antes do dhikr. Não é um dhikr transmitido (ma’thur); não tem número nem recompensa específica.',
  },
};
