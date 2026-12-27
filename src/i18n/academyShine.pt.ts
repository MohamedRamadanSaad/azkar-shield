/** The academies' third stage, in Portuguese (shape and notes: academyShine.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const shinePt: AcademyText['shine'] = {
  exams: {
    title: 'Provas de juz', tile: 'Data, júri, certificado', add: 'Marcar uma prova', who: 'Quem faz a prova?', juz: 'Em qual juz?', juzN: (n) => `Juz ${n}`, day: 'Dia', time: 'Hora', noTime: 'A definir', committee: 'Júri (opcional)', save: 'Salvar a data',
    coming: 'Próximas', past: 'Feitas', none: 'Ainda não há provas.', grade: 'Avaliação', note: 'Palavras do júri (opcional)', send: 'Salvar o resultado', change: 'Mudar o resultado', remove: 'Cancelar a data', removeYes: 'Sim, cancelar', mine: 'Sua próxima prova', with: (c) => `Júri: ${c}`,
  },
  cert: {
    title: 'Seus certificados', open: 'Certificado', name: 'Certificado de conclusão', given: 'A academia certifica que', givenGirl: 'A academia certifica que',
    text: (juz, grade) => `memorizou o juz ${juz} e passou na sua prova. Avaliação: ${grade}.`, textGirl: (juz, grade) => `memorizou o juz ${juz} e passou na sua prova. Avaliação: ${grade}.`,
    pray: 'Pedimos a Allah que o faça da gente do Alcorão.', prayGirl: 'Pedimos a Allah que a faça da gente do Alcorão.', number: 'Número do certificado', share: 'Compartilhar como imagem', hint: 'Para guardar, imprimir ou enviar.',
    none: 'Ainda não há certificados. O primeiro vem ao passar na prova de um juz.', some: counted('certificado', 'certificados'),
  },
  honor: { title: 'Quadro de honra', hint: 'Quem concluiu um juz este mês', pray: 'Que Allah os abençoe e os torne úteis.' },
  report: {
    title: 'Relatório mensal', tile: 'Da academia e de cada aluno', month: 'Mês', circle: 'Círculo', all: 'Todos', branch: 'Unidade', students: 'Alunos', came: 'Presença', fresh: 'Páginas memorizadas', review: 'Páginas revisadas', juz: 'Juz aprovados',
    share: 'Compartilhar como imagem', each: 'Cada aluno', send: 'Enviar ao responsável', empty: 'Nenhum aluno aqui.', line: (came, fresh, review) => `Presença ${came}, memorizou ${fresh}, revisou ${review}`,
    text: (name, month, academy, lines) => `As-salamu alaykum,\nRelatório de ${name} de ${month}, da ${academy}:\n${lines}\nQue Allah os recompense pelo acompanhamento.`,
    lineCame: (n) => `Presença: ${n}`, lineFresh: (n) => `Páginas memorizadas: ${n}`, lineReview: (n) => `Páginas revisadas: ${n}`, lineAzkar: (n) => `Dias com os adhkar da manhã e da noite completos: ${n}`, lineJuz: (l) => `Aprovado em: ${l}`, noCame: 'não anotada',
  },
  watch: {
    title: 'Acompanhar os professores', sub: 'Quem precisa de ajuda para responder', hint: 'Só você vê isto, para ajudar quem se atrasou.', waiting: counted('espera sua resposta', 'esperam sua resposta'), clear: 'Nada espera sua resposta', answers: (n, h) => `Respondeu ${n} no mês, em ${h} horas em média`,
    came: (n) => `Anotou presenças em ${n} dias no mês`, seen: (d) => `Visto: ${d}`, never: 'Ainda não entrou', behind: 'Atrasado', write: 'Escrever', none: 'Ainda não há professores.',
  },
  branches: {
    title: 'Unidades', sub: 'Uma academia em várias cidades', hint: 'Escolha a unidade de cada círculo em “Círculos”, depois filtre o relatório por ela.', add: 'Adicionar unidade', name: 'Nome da unidade', example: 'ex. Unidade de Tanta', city: 'Cidade (opcional)', save: 'Salvar a unidade', remove: 'Apagar a unidade',
    removeAsk: 'Seus círculos e alunos ficam, sem unidade.', removeYes: 'Sim, apagar', none: 'Nenhuma unidade. Adicione se a academia tem mais de um lugar.', circles: counted('círculo', 'círculos'), pick: 'Unidade', noBranch: 'Sem unidade',
  },
  log: {
    title: 'Registro', sub: 'Quem fez o quê, e quando', hint: 'Guardado por seis meses, visto só pelo diretor.', none: 'Nada ainda.',
    acts: {
      remove: 'Aceitou apagar uma conta', keep: 'Manteve uma conta por apagar',
      accept: 'Aceitou um aluno', decline: 'Recusou um aluno', addStudent: 'Adicionou um aluno', moveStudent: 'Transferiu um aluno', dropStudent: 'Removeu um aluno', addStaff: 'Adicionou um membro', editStaff: 'Mudou um membro', dropStaff: 'Removeu um membro', stop: 'Suspendeu um membro', resume: 'Reativou um membro',
      addCircle: 'Criou um círculo', editCircle: 'Mudou um círculo', dropCircle: 'Apagou um círculo', look: 'Mudou a página da academia', contest: 'Anunciou ou mudou um concurso', results: 'Anunciou resultados', holiday: 'Adicionou férias', dropHoliday: 'Apagou férias', news: 'Enviou um aviso', dropNews: 'Apagou um aviso',
      setExam: 'Marcou uma prova', pass: 'Registrou uma aprovação', again: 'Registrou uma prova a repetir', dropExam: 'Cancelou uma prova', addBranch: 'Adicionou uma unidade', editBranch: 'Mudou uma unidade', dropBranch: 'Apagou uma unidade', came: 'Anotou presenças', plan: 'Fez um plano', dropPlan: 'Parou um plano', other: 'Outra coisa',
    },
  },
  cup: {
    title: 'Concurso das academias', sub: 'Pela participação dos alunos', how: 'Cada academia tem uma parte de cem: em quantos dias seus alunos abriram a academia, em média. Assim a grande não passa a pequena pelo número. São precisos pelo menos cinco alunos.',
    none: 'Nenhum concurso agora. É anunciado aqui e no site antes de começar.', enter: 'Inscrever minha academia', entered: 'Sua academia participa', leave: 'Sair', dates: (a, b) => `de ${a} a ${b}`, entrants: counted('academia participa', 'academias participam'), prize: (w) => `Prêmio: ${w}`, first: 'As três primeiras',
    share: (n) => `${n} de 100`, yours: (p, s) => `Sua academia é a número ${p}, participação ${s} de 100`, few: 'Entra na classificação com cinco alunos.', done: 'Encerrado', add: 'Anunciar um concurso', name: 'Nome do concurso', example: 'ex. Primeiro concurso das academias', prizeAsk: 'Prêmio (opcional)', save: 'Anunciar',
    wrong: 'De uma semana a quatro meses.', end: 'Fixar o resultado', cancel: 'Cancelar o concurso', sure: 'Toque de novo para confirmar',
  },
};
