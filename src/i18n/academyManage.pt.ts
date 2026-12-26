/** Gerir uma academia, em português (forma e notas: academyManage.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const managePt: AcademyText['manage'] = {
  kinds: { academy: 'Academia', charity: 'Associação', circle: 'Círculo do Alcorão' },
  kindHints: { academy: 'Vários professores e círculos', charity: 'Alcorão e boas obras', circle: 'Um xeique e os seus alunos' },
  pages: { web: 'Site', fb: 'Facebook', yt: 'YouTube', ig: 'Instagram', tg: 'Telegram', wa: 'WhatsApp', x: 'X', tt: 'TikTok' },
  members: counted('aluno', 'alunos'),
  stars: (n, raters) => `Avaliação ${n} de 5, ${raters} votos`,
  errors: {
    bad_link_web: 'O endereço do site não está certo.', bad_link_fb: 'O endereço do Facebook não está certo.', bad_link_yt: 'O endereço do YouTube não está certo.', bad_link_ig: 'O endereço do Instagram não está certo.',
    bad_link_tg: 'O endereço do Telegram não está certo.', bad_link_wa: 'O número ou endereço do WhatsApp não está certo.', bad_link_x: 'O endereço do X não está certo.', bad_link_tt: 'O endereço do TikTok não está certo.',
    bad_meet: 'O endereço da reunião não está certo.', bad_logo: 'Esta imagem não foi aceite. Escolha outra.', bad_code: 'Este código não está certo, ou o convite terminou.',
    bad_circle: 'Este círculo não serve para o aluno. Escolha outro.', bad_perms: 'Escolha pelo menos uma tarefa.', bad_name: 'Escreva o nome completo com letras: três nomes.',
    full: 'O círculo está cheio. Escolha outro ou aumente os lugares.', already: 'Este número já foi adicionado.', has_students: 'Tem alunos. Passe-os primeiro para outro professor.',
  },
  find: {
    search: 'Academia ou cidade', filter: 'Filtrar', none: 'Nenhuma academia com esta escolha.', clear: 'Limpar o filtro', kind: 'Tipo', all: 'Tudo', country: 'País', members: 'Número de alunos',
    from: (n) => `${n} ou mais`, rating: 'Avaliação', sort: 'Ordem', sorts: { name: 'Nome', members: 'Mais alunos', stars: 'Melhor avaliação' }, show: (n) => `Mostrar ${n}`,
    code: 'Tenho um código de convite', codeAsk: 'Escreva o código que o professor lhe enviou', codeGo: 'Abrir o círculo', invited: (circle) => `Convite: ${circle}`, with: (teacher) => `com ${teacher}`,
  },
  apply: {
    plus: 'Pedir a adesão da sua academia', title: 'Pedido de adesão', step: (n, of) => `Passo ${n} de ${of}`, kind: 'O que vai registar?', name: 'Nome',
    names: { academy: 'ex.: Academia Al-Furqan', charity: 'ex.: Associação Al-Birr', circle: 'ex.: Círculo da mesquita An-Nur' }, country: 'País', city: 'Cidade', boss: 'Nome do diretor', sheikh: 'Nome do xeique',
    phone: 'O seu número de WhatsApp', phoneWhy: 'Confirmamos o número com um código no WhatsApp; depois da aprovação, entra com ele.', phoneOk: 'Número confirmado', way: 'Ensino', ways: { in: 'Presencial', on: 'À distância', both: 'Ambos' },
    links: 'As vossas páginas (opcionais)', linksHint: 'Toque nas que têm. O resto não é mostrado a ninguém.', linkOf: (page) => `${page}: endereço ou nome`, color: 'Cor do cartão',
    preview: 'É assim que se vê depois da aprovação. O logótipo junta-se a seguir.', next: 'Seguinte', back: 'Voltar', send: 'Enviar o pedido',
    problems: { name: 'Escreva o nome.', country: 'Escolha o país.', city: 'Escreva a cidade.', boss: 'Escreva o nome.', phone: 'O número não está certo.' },
    mine: 'Os seus pedidos', state: { waiting: 'Em análise', accepted: 'Aceite', declined: 'Não aceite' }, waitingHint: 'Analisamos o pedido; depois a academia aparece aqui e passa a dirigi-la.', open: 'Abrir o painel',
    owner: 'Pedidos à espera da sua aprovação', accept: 'Aceitar', decline: 'Recusar', reason: 'O motivo, visível para quem pediu (opcional)', declineYes: 'Enviar a recusa', acceptHint: 'Ao aceitar, é criada, e o dono do número passa logo a dirigi-la.',
  },
  panel: {
    students: 'Alunos', circles: 'Círculos', teachers: 'Professores', supers: 'Supervisores', contests: 'Concursos', follow: 'Acompanhamento', look: 'Página da academia',
    followHint: 'Wirds, recitações, perguntas', contestsHint: 'Anúncio e notas', lookHint: 'Logótipo, cor, ligações', supersHint: 'Quem o ajuda',
    waiting: counted('pedido à espera', 'pedidos à espera'), circlesN: counted('círculo', 'círculos'), teachersN: counted('professor', 'professores'), supersN: counted('supervisor', 'supervisores'),
    noneYet: 'Adicionar', start: 'Prepare a sua academia', steps: ['Logótipo e ligações', 'Professores', 'Círculos', 'Convidar alunos'], noRating: 'Ainda sem avaliações',
  },
  staff: {
    add: { teacher: 'Adicionar professor', super: 'Adicionar supervisor' }, none: { teacher: 'Ainda não há professores.', super: 'Ainda não há supervisores. Ajudam-no nas tarefas que escolher.' },
    name: 'Nome', phone: 'O seu número de WhatsApp', who: 'Ensina', whoAll: { all: 'Todos', m: 'Rapazes', f: 'Raparigas' }, perms: 'O que pode fazer',
    permNames: { academy: 'Página da academia', teachers: 'Professores', circles: 'Círculos', students: 'Alunos', contests: 'Concursos' }, save: 'Guardar', invite: 'Enviar-lhe o convite no WhatsApp',
    inviteText: (name, academy, role, link) => `Assalamu alaikum ${name},\nAdicionámo-lo (${role}) a «${academy}» na aplicação Muslim Shield.\nInstale a aplicação e entre com este número em «Academias»:\n${link}`,
    roles: { teacher: 'professor', super: 'supervisor' }, stopped: 'Suspenso', stop: 'Suspender por agora', stopHint: 'Não abre nada até o trazer de volta. Os alunos ficam.', resume: 'Trazer de volta',
    move: 'Passar os alunos e círculos para outro', remove: 'Retirar da academia', removeYes: 'Sim, retirar',
  },
  circles: {
    add: 'Adicionar círculo', edit: 'Alterar o círculo', none: 'Ainda não há círculos.', name: 'Nome do círculo', example: 'ex.: Círculo do Fajr', teacher: 'Professor', noTeacher: 'Ainda sem professor', days: 'Dias', time: 'Hora', noTime: 'Sem hora fixa',
    seats: 'Lugares', open: 'Sem limite', way: 'Local', ways: { in: 'Presencial', on: 'À distância' }, meet: 'Ligação da reunião (opcional)', who: 'Para quem?', save: 'Guardar o círculo', remove: 'Eliminar',
    removeAsk: 'Os alunos ficam com o professor, e o convite termina.', removeYes: 'Sim, eliminar', count: (n, of) => (of ? `${n} de ${of}` : n), invite: 'Convidar alunos', inviteTitle: 'Convite para o círculo',
    inviteHint: 'Quem abrir a ligação ou ler o código envia o pedido diretamente a este círculo.', share: 'Partilhar o convite',
    shareText: (circle, academy, link, code) => `Junte-se a ${circle}, ${academy}.\nAbra esta ligação no telemóvel:\n${link}\nOu escreva o código ${code} em «Academias», na aplicação Muslim Shield.`, mine: 'Os meus círculos', yours: 'O seu círculo', enter: 'Entrar na reunião',
  },
  students: {
    waiting: 'À espera', all: 'Alunos', noneWaiting: 'Sem pedidos novos.', none: 'Ainda não há alunos. Envie o convite de um círculo.', checked: 'Número confirmado', byCode: (circle) => `convidado para ${circle}`, write: 'Escrever', written: (day) => `Contactado: ${day}`,
    writeText: (name, academy) => `Assalamu alaikum,\nFala a direção de «${academy}». Recebemos o pedido de ${name} e gostaríamos de vos conhecer antes de o aceitar.`,
    accept: 'Aceitar', acceptIn: 'Em que círculo?', acceptWith: 'Com que professor?', decline: 'Recusar', add: 'Adicionar aluno pelo número', addHint: 'Entra logo com o número, sem pedido.', phone: 'O número dele ou do encarregado',
    guardianOk: 'O encarregado concorda com a participação', needPlace: 'Adicione primeiro um professor ou um círculo.', move: 'Mudar de círculo', remove: 'Retirar da academia', removeYes: 'Sim, retirar', search: 'Procurar aluno', gender: 'Rapaz ou rapariga?', direct: 'Diretamente com o professor', toCircle: 'Colocar num círculo', toTeacher: 'Mudar de professor',
  },
  look: { logo: 'Logótipo', logoPick: 'Escolher imagem', logoChange: 'Mudar a imagem', logoRemove: 'Retirar', motion: 'Fundo', motions: { stars: 'Estrelas', waves: 'Ondas', light: 'Luz', still: 'Parado' }, save: 'Guardar', saved: 'Guardado. Os alunos já o veem.' },
  join: {
    send: 'Enviar o pedido', hint: 'Chega à direção da academia, que lhe escreve no WhatsApp e depois o aceita.', waitTitle: 'O seu pedido chegou', waitBody: 'A direção escreve-lhe no WhatsApp; depois a academia abre-se aqui.', office: 'a direção da academia',
    cardTitle: 'Complete a sua ficha', cardHint: 'O ano escolar, o que memorizou e o seu companheiro', cardSave: 'Guardar a ficha', leave: 'Sair desta academia', leaveAsk: 'Tudo o que é seu ali é apagado: wirds, gravações e notas. Não se pode recuperar.', leaveYes: 'Sim, sair',
  },
  rate: { title: 'Avalie a sua academia', hint: 'O seu nome não é mostrado a ninguém, nem à direção.', yours: 'A sua avaliação; pode mudá-la', star: (n) => `${n} de 5` },
};
