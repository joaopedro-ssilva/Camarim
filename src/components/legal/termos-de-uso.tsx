import Link from 'next/link'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { Dado, Lista, PaginaLegal, Secao, Termo, type ItemDoIndice } from './pecas'

/**
 * Termos de uso. Escritos para quem usa o sistema — produtor de festa, não
 * advogado —, em frase curta e com o que de fato acontece no código. Mudou o
 * comportamento descrito aqui? Mude o texto e suba `VERSAO_DOS_TERMOS`.
 *
 * Não substitui revisão jurídica: ver docs/REVISAO-DE-FLUXOS-E-LGPD.md.
 */

const INDICE: ItemDoIndice[] = [
  { id: 'quem-somos', titulo: 'Quem somos e o que são estes termos' },
  { id: 'o-servico', titulo: 'O que o sistema faz, e o que não faz' },
  { id: 'conta', titulo: 'Sua conta' },
  { id: 'organizacao', titulo: 'Organização, equipe e papéis' },
  { id: 'seus-dados', titulo: 'Os dados que você coloca no sistema' },
  { id: 'em-seu-nome', titulo: 'Como tratamos esses dados em seu nome' },
  { id: 'uso-aceitavel', titulo: 'O que não é permitido' },
  { id: 'disponibilidade', titulo: 'Disponibilidade, cópias de segurança e suporte' },
  { id: 'pagamento', titulo: 'Planos e pagamento' },
  { id: 'propriedade', titulo: 'Propriedade intelectual' },
  { id: 'responsabilidade', titulo: 'Limites de responsabilidade' },
  { id: 'encerramento', titulo: 'Encerramento e exclusão' },
  { id: 'mudancas', titulo: 'Mudanças nestes termos' },
  { id: 'lei', titulo: 'Lei aplicável, foro e contato' },
]

const secao = (id: string) => {
  const posicao = INDICE.findIndex((item) => item.id === id)
  return { item: INDICE[posicao]!, numero: posicao + 1 }
}

export function TermosDeUso() {
  return (
    <PaginaLegal
      titulo="Termos de uso"
      outro={{ href: '/privacidade', titulo: 'Política de privacidade' }}
      indice={INDICE}
      resumo={
        <Lista>
          <li>
            O {NOME_DO_PRODUTO} organiza o dinheiro das suas festas. Os números são os que você
            digita: não somos bilheteria, banco nem contabilidade.
          </li>
          <li>
            Os dados da sua produtora são seus. Você pode exportar e excluir quando quiser; a
            exclusão apaga tudo e não tem desfazer.
          </li>
          <li>
            Quando você cadastra DJ, equipe, fornecedor ou comprador, é a sua produtora que
            responde por esses dados. Nós só os guardamos e processamos para o sistema funcionar.
          </li>
          <li>
            Não cadastre documento (CPF, RG) nem dado sensível (saúde, religião, orientação
            sexual e afins) em nenhum campo.
          </li>
        </Lista>
      }
    >
      <Secao {...secao('quem-somos')}>
        <p>
          O {NOME_DO_PRODUTO} é um sistema de gestão financeira de eventos, oferecido por{' '}
          <Dado campo="nome" rotulo="Razão social" />, inscrita sob o nº{' '}
          <Dado campo="documento" rotulo="CNPJ" />, com endereço em{' '}
          <Dado campo="endereco" rotulo="Endereço" /> (<Termo>nós</Termo>).
        </p>
        <p>
          Estes termos valem entre nós e quem usa o sistema (<Termo>você</Termo>). Ao criar a
          conta e marcar que concorda, você aceita estes termos e declara ter lido a{' '}
          <Link href="/privacidade" className="text-acento underline-offset-2 hover:underline">
            política de privacidade
          </Link>
          . Guardamos a data e a versão desse aceite. Se você usa o sistema em nome de uma
          empresa, declara ter poderes para aceitar por ela.
        </p>
      </Secao>

      <Secao {...secao('o-servico')}>
        <p>
          O sistema serve para planejar e acompanhar o dinheiro de eventos: custos, receitas,
          contas a pagar, custos fixos do mês, ponto de equilíbrio, divulgação planejada e
          comparação entre eventos.
        </p>
        <p>
          <Termo>Ele não é:</Termo>
        </p>
        <Lista>
          <li>bilheteria — não vende ingresso nem recebe pagamento de ninguém;</li>
          <li>banco ou meio de pagamento — marcar uma conta como paga não move dinheiro;</li>
          <li>
            contabilidade — não emite nota, não calcula imposto e não substitui contador;
          </li>
          <li>ferramenta de rede social — o cronograma não publica nada.</li>
        </Lista>
        <p>
          Todo resultado (lucro, margem, ponto de equilíbrio) é calculado a partir do que você e
          a sua equipe digitam. Confira os números antes de tomar decisão com base neles.
        </p>
      </Secao>

      <Secao {...secao('conta')}>
        <Lista>
          <li>Você precisa ter 18 anos ou mais.</li>
          <li>
            Cada conta é de uma pessoa. Não compartilhe a senha: para dar acesso a alguém, use
            o convite da equipe.
          </li>
          <li>
            Informe nome e e-mail verdadeiros. O e-mail é o seu login e é por ele que
            recuperamos a senha.
          </li>
          <li>
            Você responde pelo que é feito com a sua conta. Se desconfiar que alguém entrou nela,
            troque a senha em Configurações (a troca pode desconectar os outros aparelhos) e
            nos avise.
          </li>
        </Lista>
      </Secao>

      <Secao {...secao('organizacao')}>
        <p>
          Os dados ficam dentro de uma <Termo>organização</Termo> (a sua produtora). Quem cria a
          organização é o <Termo>dono</Termo>. Ele pode convidar pessoas e escolher o papel de
          cada uma: <Termo>gestor</Termo> (cria e edita eventos, valores e cadastros) ou{' '}
          <Termo>visualizador</Termo> (só vê). O dono também pode limitar um membro a eventos
          escolhidos, e só ele pode excluir a organização.
        </p>
        <p>
          O dono responde pela organização: por quem ele convida, pelo papel que dá a cada um e
          por remover quem não deve mais ter acesso. Tudo o que é criado, alterado ou excluído
          fica no registro de atividade da organização, com o nome de quem fez, e o dono pode
          consultá-lo.
        </p>
      </Secao>

      <Secao {...secao('seus-dados')}>
        <p>
          Os eventos, valores, cadastros, imagens e anotações que a sua organização coloca no
          sistema são <Termo>da sua organização</Termo>. Não os vendemos, não os usamos para
          publicidade e não os mostramos a outras organizações.
        </p>
        <p>
          Quando a sua organização cadastra pessoas — DJs, equipe, promoters, fornecedores,
          compradores de camarote ou pacote —, ela é a <Termo>controladora</Termo> desses dados,
          nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD). Isso quer
          dizer que cabe a ela:
        </p>
        <Lista>
          <li>
            ter um motivo legítimo para guardar cada dado (por exemplo, para pagar o cachê ou
            cumprir o contrato com a pessoa);
          </li>
          <li>informar essas pessoas, quando a lei pedir, de que os dados dela estão aqui;</li>
          <li>
            atender os pedidos delas (ver, corrigir, excluir). O próprio sistema permite editar e
            excluir cada pessoa — e, quando ela já tem custo ligado, a exclusão apaga os dados
            pessoais e mantém só o valor contábil;
          </li>
          <li>
            cadastrar só o necessário. <Termo>Não coloque</Termo> CPF, RG, dados bancários além
            da chave Pix, nem dado pessoal sensível (origem racial ou étnica, religião, opinião
            política, saúde, vida sexual, dado genético ou biométrico) em nenhum campo,
            inclusive nos de observação.
          </li>
        </Lista>
        <p>
          As imagens que você envia (logo da produtora e foto do cartaz) precisam ser suas ou
          usadas com autorização. Elas ficam acessíveis por um endereço público, que não aparece
          para ninguém de fora da organização a menos que seja compartilhado.
        </p>
      </Secao>

      <Secao {...secao('em-seu-nome')}>
        <p>
          Para os dados que a sua organização cadastra, nós somos <Termo>operadores</Termo>: só
          os tratamos para fazer o sistema funcionar para você. Em relação a eles, nos
          comprometemos a:
        </p>
        <Lista>
          <li>tratá-los apenas para prestar o serviço, conforme o uso que você faz do sistema;</li>
          <li>
            manter medidas de segurança adequadas, descritas na política de privacidade (acesso
            isolado por organização no próprio banco de dados, senhas cifradas, conexão
            protegida, controle de papéis e registro de atividade);
          </li>
          <li>
            usar apenas os fornecedores listados na política de privacidade, que tratam os dados
            só para prestar o serviço a nós; avisaremos antes de trocar algum deles;
          </li>
          <li>
            avisar a sua organização sem demora injustificada se houver incidente de segurança
            que afete os dados dela, com o que soubermos sobre o ocorrido e o que estivermos
            fazendo;
          </li>
          <li>
            ajudar a sua organização a responder a pedidos de titulares e da Autoridade Nacional
            de Proteção de Dados (ANPD);
          </li>
          <li>
            apagar os dados quando a organização for excluída, como descrito na seção de
            encerramento.
          </li>
        </Lista>
      </Secao>

      <Secao {...secao('uso-aceitavel')}>
        <p>Não é permitido:</p>
        <Lista>
          <li>usar o sistema para atividade ilegal ou para guardar dado obtido de forma ilegal;</li>
          <li>tentar acessar dados de outra organização, ou contas e áreas que não são suas;</li>
          <li>
            testar, sobrecarregar ou atacar o sistema, ou copiar o conteúdo dele de forma
            automatizada;
          </li>
          <li>revender ou ceder o acesso a terceiros fora da sua organização;</li>
          <li>enviar imagem ou texto ofensivo, ou que viole direito de outra pessoa.</li>
        </Lista>
        <p>
          Se isso acontecer, podemos suspender o acesso envolvido, avisando o dono da
          organização sempre que possível.
        </p>
      </Secao>

      <Secao {...secao('disponibilidade')}>
        <p>
          Trabalhamos para manter o sistema no ar o tempo todo, mas ele pode ficar indisponível
          por manutenção, falha de fornecedor ou causa fora do nosso controle. Avisamos com
          antecedência as manutenções planejadas que possam atrapalhar o uso.
        </p>
        <p>
          Mantemos cópias de segurança do banco de dados por até 30 dias, para recuperar o
          sistema em caso de falha. Elas não são um serviço de restauração para a organização: se
          algo for excluído por engano, fale conosco o quanto antes, e faremos o possível.
        </p>
        <p>
          Suporte pelo e-mail <Dado campo="emailDePrivacidade" rotulo="E-mail de contato" />.
        </p>
      </Secao>

      <Secao {...secao('pagamento')}>
        <p>
          Preço, plano e forma de pagamento são combinados diretamente com cada organização,
          fora do sistema. Se o pagamento combinado não for feito, podemos suspender o acesso
          depois de avisar o dono. Durante a suspensão, os dados continuam guardados por 30
          dias; depois disso, podem ser excluídos.
        </p>
      </Secao>

      <Secao {...secao('propriedade')}>
        <p>
          O sistema, a marca, o código e o desenho das telas são nossos. Estes termos dão à sua
          organização o direito de usar o sistema enquanto a conta estiver ativa; não transferem
          propriedade de nenhuma parte dele. Sugestões que você nos mandar podem ser usadas para
          melhorar o sistema, sem obrigação de pagamento.
        </p>
      </Secao>

      <Secao {...secao('responsabilidade')}>
        <p>
          Respondemos pelos danos que causarmos por falha nossa, nos limites da lei. Não
          respondemos por:
        </p>
        <Lista>
          <li>decisões tomadas com base em números digitados errado;</li>
          <li>
            uso da conta por quem recebeu a senha ou o acesso de você ou da sua organização;
          </li>
          <li>conteúdo e dados que a sua organização cadastra;</li>
          <li>indisponibilidade causada por terceiros ou por força maior.</li>
        </Lista>
        <p>
          Nada nestes termos afasta direito que a lei garanta e que não possa ser afastado por
          contrato.
        </p>
      </Secao>

      <Secao {...secao('encerramento')}>
        <p>
          <Termo>Você pode sair quando quiser.</Termo> O dono exclui a organização em
          Configurações, na zona de perigo. A exclusão é imediata e apaga, para todos os
          membros, eventos, valores, cadastros, registro de atividade e imagens. Ela não tem
          desfazer. As cópias de segurança são substituídas em até 30 dias.
        </p>
        <p>
          Antes de excluir, exporte o que quiser guardar: o dono baixa todos os dados da
          organização (eventos, custos, receitas e cadastros, em planilhas) em Configurações,
          e cada evento também pode ser baixado em CSV pela própria tela.
        </p>
        <p>
          Você exclui a sua conta pessoal (nome, e-mail e acesso) em Configurações, com a sua
          senha. Se for o único dono de uma organização com outros membros, torne alguém dono
          antes; se estiver sozinho numa organização, ela é excluída junto. O dono também pode
          passar a posse e deixar de ser dono, ou sair, quando houver outro dono.
        </p>
      </Secao>

      <Secao {...secao('mudancas')}>
        <p>
          Podemos atualizar estes termos. Quando a mudança for relevante, avisamos com pelo
          menos 15 dias de antecedência, por e-mail ou dentro do sistema, e pedimos o seu aceite
          da versão nova. A data da versão vigente fica no topo desta página.
        </p>
      </Secao>

      <Secao {...secao('lei')}>
        <p>
          Estes termos seguem as leis do Brasil. Fica eleito o foro da comarca de{' '}
          <Dado campo="foro" rotulo="Cidade do foro" />, salvo quando a lei garantir a você o
          foro do seu domicílio.
        </p>
        <p>
          Dúvidas, pedidos e avisos:{' '}
          <Dado campo="emailDePrivacidade" rotulo="E-mail de contato" />.
        </p>
      </Secao>
    </PaginaLegal>
  )
}
