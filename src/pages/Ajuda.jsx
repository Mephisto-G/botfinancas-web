const NATURAIS = [
  ['Cadastrar', 'Comprei uma geladeira de 1200 em 10x'],
  ['Ver as compras', 'Mostre minhas compras de março'],
  ['Somar os gastos', 'Quanto gastei este mês?'],
  ['Excluir', 'Apague a geladeira'],
  ['Ver o balanço', 'Como está meu balanço esse mês?'],
];

const COMANDOS = [
  ['Cadastrar', 'Produto | Valor | Parcelas', 'Geladeira | 1200 | 10'],
  ['Consultar', 'consulta | Mês', 'consulta | 3'],
  ['Somar', 'calcular | Mês', 'calcular | 3'],
  ['Excluir', 'excluir | Produto', 'excluir | Geladeira'],
  ['Balanço', 'balanço | Mês', 'balanço | 12'],
  ['Itens de alguém', 'conta | Nome | Mês', 'conta | Carol | 1'],
  ['Quem está devendo', 'conta | Mês', 'conta | 1'],
  ['Excluir da conta de alguém', 'excluir | Produto | Nome', 'excluir | Celular | Carol'],
];

export default function Ajuda({ onExemplo }) {
  const exemplo = (texto) => (
    <button type="button" className="exemplo" onClick={() => onExemplo(texto)}>
      {texto}
    </button>
  );

  return (
    <main className="pagina ajuda">
      <h1>Como usar</h1>
      <p>Toque em um exemplo para levá-lo ao chat. Ele só é enviado quando você apertar Enter.</p>

      <section>
        <h2>Fale normalmente</h2>
        <ul className="lista">
          {NATURAIS.map(([acao, texto]) => (
            <li key={acao}>
              <strong>{acao}</strong>
              {exemplo(texto)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Use o microfone</h2>
        <p>Toque no microfone para gravar e toque de novo para enviar.</p>
      </section>

      <section>
        <h2>Envie uma imagem</h2>
        <p>Use o botão de anexo ou copie a imagem e cole no chat com Ctrl+V.</p>
        <ul className="dicas">
          <li><strong>Planilha ou lista:</strong> todos os itens são lidos. Confira, escolha o mês e o nome e confirme.</li>
          <li><strong>Comprovante:</strong> é registrado como pagamento que você recebeu, sem criar compra.</li>
          <li>Só as compras em <strong>Meu</strong> entram no gráfico e na soma dos seus gastos.</li>
        </ul>
      </section>

      <section>
        <h2>Comandos rápidos</h2>
        <p>Funcionam mesmo se a IA estiver indisponível. O mês vai de 1 a 12; sem ele, o bot considera tudo.</p>
        <ul className="lista">
          {COMANDOS.map(([acao, formato, texto]) => (
            <li key={acao}>
              <strong>{acao}</strong>
              <code>{formato}</code>
              {exemplo(texto)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Bom saber</h2>
        <ul className="dicas">
          <li>O valor informado é o <strong>total</strong> da compra, não o da parcela.</li>
          <li>A primeira parcela entra no mês atual, mesmo que a compra tenha sido antes.</li>
          <li>O máximo é de 120 parcelas.</li>
          <li>Para o balanço, cadastre o salário em Configurações (ícone de engrenagem).</li>
          <li>Excluir apaga <strong>todas</strong> as compras com aquele nome e não dá para desfazer.</li>
          <li>Não há edição: para corrigir, exclua e cadastre de novo.</li>
          <li>A conversa some ao recarregar a página, mas as compras ficam salvas.</li>
        </ul>
      </section>
    </main>
  );
}
