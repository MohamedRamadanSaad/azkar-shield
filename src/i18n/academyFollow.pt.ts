/** Following the students, in Portuguese (shape and notes: academyFollow.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const followPt: AcademyText['follow'] = {
  came: {
    title: 'Presenças', before: 'Dia anterior', after: 'Dia seguinte', sub: 'Quem veio hoje', hint: 'Todos estão presentes até você tocar. Cada toque passa ao estado seguinte.', states: { here: 'Presente', late: 'Atrasado', away: 'Ausente', excused: 'Com aviso' }, girls: { here: 'Presente', late: 'Atrasada', away: 'Ausente', excused: 'Com aviso' },
    circle: 'Que círculo?', noCircle: 'Os meus outros alunos', nobody: 'Ainda não há alunos neste círculo.', holiday: (name) => `Férias: ${name}`, save: 'Salvar presenças', saved: 'Presenças salvas', run: counted('falta', 'faltas seguidas'),
    absent: 'Ausentes', tell: 'Avisar a família',
    tellText: (name, circle, academy) => `As-salamu alaykum,\nSentimos hoje a falta de ${name}: ${circle}, ${academy}.\nEsperamos que esteja tudo bem, e até a próxima vez, in sha Allah.`,
    mine: 'Suas presenças', month: (here, of) => `${here} de ${of} no último mês`, none: 'Nenhuma presença anotada ainda.',
  },
  lost: {
    title: 'Quem está se afastando', hint: 'Duas faltas seguidas, um wird deixado há uma semana, ou uma semana sem abrir o aplicativo.', none: 'Ninguém está se afastando, al-hamdu lillah.',
    why: { away: 'Faltas repetidas', wird: 'Um wird deixado há uma semana', open: 'Uma semana sem abrir o aplicativo' }, write: 'Perguntar por ele',
    text: (name, academy) => `As-salamu alaykum,\nAqui é ${academy}. Sentimos falta de ${name} nestes dias e esperamos que todos estejam bem. O lugar dele está guardado, e ficaremos felizes com a sua volta.`,
    girlText: (name, academy) => `As-salamu alaykum,\nAqui é ${academy}. Sentimos falta de ${name} nestes dias e esperamos que todos estejam bem. O lugar dela está guardado, e ficaremos felizes com a sua volta.`,
  },
  table: {
    title: 'Horários e férias', none: 'Nenhum círculo tem dias ainda. Escolha os dias e a hora em “Círculos”.', off: 'Próximas férias', noOff: 'Sem férias marcadas.', add: 'Adicionar férias', name: 'Nome das férias', example: 'ex. Férias do Eid',
    from: 'Primeiro dia', to: 'Último dia', save: 'Salvar as férias', remove: 'Apagar', removeYes: 'Sim, apagar', hint: 'Nas férias não há lembrete do círculo, e os novos planos não põem nenhum wird nelas.',
    wrong: 'O último dia não pode vir antes do primeiro, e as férias têm no máximo 90 dias.', span: (from, to) => `de ${from} a ${to}`, remind: 'Lembrar antes do círculo', remindHint: 'Meia hora antes', next: (when) => `Próximo círculo: ${when}`,
  },
  news: {
    title: 'Avisos', add: 'Novo aviso', to: 'Para quem?', all: 'Toda a academia', name: 'Título', example: 'ex. Prova do juz Amma na quinta', body: 'Detalhes (opcional)', send: 'Enviar o aviso', none: 'Ainda não há avisos.',
    read: (n, of) => `Lido por ${n} de ${of}`, remove: 'Apagar', removeYes: 'Sim, apagar', fresh: counted('aviso novo', 'avisos novos'), hint: 'Os alunos o veem na sua página, e os responsáveis também.',
  },
  plan: {
    title: 'Plano de memorização', row: 'O aplicativo distribui a memorização e a revisão pelos dias', from: 'Começa em', way: 'Sentido', ways: { down: 'Rumo a an-Nas', up: 'Rumo a al-Baqara' }, amount: 'Novo a cada vez',
    amounts: { 0.25: 'Um quarto de página', 0.5: 'Meia página', 1: 'Uma página', 2: 'Duas páginas' }, days: 'Dias de memorização', needDay: 'Escolha pelo menos um dia.', weeks: 'Duração', weeksN: counted('semana', 'semanas'), review: 'Revisão antes de cada parte nova',
    reviews: { 0: 'Sem revisão', 1: 'Último wird', 3: 'Últimos 3 wirds', 5: 'Últimos 5 wirds' }, preview: 'Os primeiros dias', sum: counted('wird de memorização', 'wirds de memorização'), ends: (day, at) => `O último, ${day}: ${at}`, start: 'Começar o plano', replace: 'Trocar o plano anterior',
    now: 'Plano atual', done: (n, of) => `${n} de ${of} feitos`, again: 'Distribuir o resto de novo', againHint: 'Escolha o que lhe convém agora e comece. O que foi feito fica.', stop: 'Parar o plano', stopAsk: 'Os wirds do plano não feitos são apagados. O que foi feito fica.', stopYes: 'Sim, parar',
  },
  guardian: {
    title: 'Número do responsável', hint: 'O responsável abre “Academias” com este número e vê as presenças, os wirds e as palavras do xeique.', none: 'Adicione para que acompanhe com você', noneStaff: 'Adicione para que acompanhe e saiba das faltas', save: 'Salvar o número', remove: 'Remover o número',
  },
  child: {
    title: 'Seus filhos', hint: 'Aqui você acompanha; nada muda do seu lado.', came: 'Presenças no último mês', week: 'Últimos sete dias', azkar: 'Adhkar da manhã e da noite completos', open: 'Abriu o aplicativo', ofWeek: (n) => `${n} de 7`, wirds: 'Wirds', noWirds: 'Nenhum wird agora.',
    done: 'Feito', late: 'Ainda não feito', due: (day) => `Para ${day}`, words: 'Palavras do xeique', noWords: 'O xeique ainda não respondeu a uma recitação.',
  },
};
