import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { itemValido, situacoes, contaDoValor } from '../lib/lancamentos';
import { reais, nomeDoMes, paraNumero } from '../../supabase/functions/chat/logica.js';

const MEU = 'Meu';
const LIMITE_REGISTROS = 'Esta conta de teste atingiu o limite de registros. Exclua alguns pelo chat para continuar.';
const comVirgula = (v) => (v ? v.toFixed(2).replace('.', ',') : '');
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

// Mostra o que foi lido, pergunta o nome no final e só salva ao confirmar
export default function Revisao({ leitura, estado, onEstado }) {
  if (estado?.texto) return <Resultado estado={estado} onEstado={onEstado} />;
  const Tela = leitura.tipo === 'lista' ? Lista : Pagamento;
  return <Tela leitura={leitura} onEstado={onEstado} />;
}

function Resultado({ estado, onEstado }) {
  const [erro, setErro] = useState(false);

  async function desfazer() {
    const { error } = await supabase.rpc('desfazer_lote', { p_lote: estado.lote });
    if (error) return setErro(true);
    onEstado({ texto: 'Lançamento desfeito.' });
  }

  return (
    <div className="revisao">
      <span>{estado.texto}</span>
      {estado.lote && <button type="button" className="botao" onClick={desfazer}>Desfazer</button>}
      {erro && <span className="aviso">Não consegui desfazer.</span>}
    </div>
  );
}

// contas de outras pessoas já salvas (para sugerir nomes)
function useContas() {
  const [contas, setContas] = useState([]);
  useEffect(() => {
    supabase.from('contas').select('pessoa, mes, total, pago')
      .then(({ data }) => setContas(data ?? []));
  }, []);
  return contas;
}

function EscolherNome({ opcoes, valor, onMudar }) {
  const [outro, setOutro] = useState(false);
  // "carol" e "Carol" viram um botão só
  const unicas = [...new Map(opcoes.filter(Boolean).map((n) => [n.toLowerCase(), n])).values()];

  return (
    <>
      <strong>Em qual nome deseja registrar?</strong>
      <div className="opcoes">
        {unicas.map((n) => (
          <button key={n} type="button" aria-pressed={!outro && valor === n}
            onClick={() => { setOutro(false); onMudar(n); }}>{n}</button>
        ))}
        <button type="button" aria-pressed={outro}
          onClick={() => { setOutro(true); onMudar(''); }}>Outro nome</button>
      </div>
      {outro && (
        <input type="text" maxLength={60} placeholder="Nome" aria-label="Nome"
          value={valor} onChange={(e) => onMudar(e.target.value)} />
      )}
    </>
  );
}

// usa a grafia já salva; "Meu" vira pessoa vazia
function nomeFinal(nome, contas) {
  const limpo = nome.trim();
  if (limpo.toLowerCase() === MEU.toLowerCase()) return null;
  return contas.find((c) => c.pessoa.toLowerCase() === limpo.toLowerCase())?.pessoa ?? limpo;
}

function Lista({ leitura, onEstado }) {
  const contas = useContas();
  const [itens, setItens] = useState(() =>
    leitura.itens.map((i) => ({ ...i, valor: comVirgula(i.valor), marcado: true, escolha: 'ignorar' })));
  const [mes, setMes] = useState(() => hoje().slice(0, 7));
  const [nome, setNome] = useState('');
  const [existentes, setExistentes] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let atual = true;
    setExistentes(null);
    if (!mes) return;
    supabase.from('compras')
      .select('pessoa, produto, valor_parcela, parcela_atual, total_parcelas')
      .eq('mes', `${mes}-01`)
      .then(({ data, error }) => {
        if (!atual) return;
        if (error) setErro('Não consegui conferir o que já foi lançado.');
        else setExistentes(data);
      });
    return () => { atual = false; };
  }, [mes]);

  const pessoa = nome.trim() ? nomeFinal(nome, contas) : null;
  const status = nome.trim() && existentes ? situacoes(itens, existentes, pessoa) : [];
  const enviaveis = itens.filter((item, n) =>
    item.marcado && status[n] !== 'lancado' && !(status[n] === 'diferente' && item.escolha === 'ignorar'));

  const marcados = itens.filter((i) => i.marcado);
  const soma = marcados.reduce((s, i) => s + (Math.round(paraNumero(i.valor) * 100) || 0), 0) / 100;
  const confere = leitura.total === null || Math.abs(soma - leitura.total) < 0.005;
  const podeSalvar = nome.trim() && existentes && enviaveis.length > 0 &&
    enviaveis.every(itemValido) && !salvando;

  const mudar = (n, campo, valor) =>
    setItens((atuais) => atuais.map((i, k) => (k === n ? { ...i, [campo]: valor } : i)));

  async function confirmar() {
    setSalvando(true);
    setErro('');
    const { data: lote, error } = await supabase.rpc('lancar_itens', {
      p_pessoa: pessoa,
      p_mes: `${mes}-01`,
      p_itens: enviaveis.map((i) => ({
        produto: i.produto,
        valor: paraNumero(i.valor),
        atual: Number(i.atual),
        total: Number(i.total),
        corrigir: status[itens.indexOf(i)] === 'diferente' && i.escolha === 'corrigir',
      })),
    });
    if (error) {
      console.error(error);
      setErro(error.code === '54000' ? LIMITE_REGISTROS : 'Não consegui salvar. Confira os itens e tente de novo.');
      setSalvando(false);
      return;
    }
    const corrigiu = enviaveis.some((i) => status[itens.indexOf(i)] === 'diferente' && i.escolha === 'corrigir');
    onEstado({
      lote,
      texto: `✅ ${enviaveis.length} item(ns) salvo(s) em ${pessoa ?? MEU}, a partir de ${nomeDoMes(`${mes}-01`)}.` +
        (corrigiu ? ' (Desfazer não reverte valores corrigidos.)' : ''),
    });
  }

  return (
    <div className="revisao">
      <strong>Li {itens.length} item(ns). Confira:</strong>
      <label>Mês da conta <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>

      {itens.map((item, n) => (
        <div className="item" key={n}>
          <input type="checkbox" checked={item.marcado} aria-label={`Incluir ${item.produto}`}
            onChange={(e) => mudar(n, 'marcado', e.target.checked)} />
          <input type="text" value={item.produto} maxLength={100} aria-label="Produto"
            onChange={(e) => mudar(n, 'produto', e.target.value)} />
          <input type="text" inputMode="decimal" value={item.valor} aria-label="Valor da parcela"
            onChange={(e) => mudar(n, 'valor', e.target.value)} />
          <div className="detalhes">
            Parcela
            <input type="number" min="1" max="120" value={item.atual} aria-label="Parcela atual"
              onChange={(e) => mudar(n, 'atual', e.target.value)} />
            de
            <input type="number" min="1" max="120" value={item.total} aria-label="Total de parcelas"
              onChange={(e) => mudar(n, 'total', e.target.value)} />
            {!itemValido(item) && <span className="aviso">Revise este item</span>}
            {status[n] === 'lancado' && <span className="aviso">Já lançado, será ignorado</span>}
            {status[n] === 'diferente' && (
              <>
                <span className="aviso">Já existe com outro valor:</span>
                <select value={item.escolha} onChange={(e) => mudar(n, 'escolha', e.target.value)}>
                  <option value="ignorar">Ignorar</option>
                  <option value="corrigir">Corrigir o valor</option>
                  <option value="outra">É outra compra</option>
                </select>
              </>
            )}
          </div>
        </div>
      ))}

      <span>
        Soma marcada: <strong>{reais(soma)}</strong>
        {!confere && <span className="aviso"> (a imagem mostra {reais(leitura.total)})</span>}
      </span>

      <EscolherNome valor={nome} onMudar={setNome}
        opcoes={[leitura.nome, MEU, ...contas.map((c) => c.pessoa)]} />

      <button type="button" className="botao principal" disabled={!podeSalvar} onClick={confirmar}>
        Confirmar
      </button>
      {erro && <span className="aviso">{erro}</span>}
    </div>
  );
}

function Pagamento({ leitura, onEstado }) {
  const contas = useContas();
  const [data, setData] = useState(() => leitura.data ?? hoje());
  const [digitado, setValor] = useState(() => comVirgula(leitura.valor));
  const valor = paraNumero(digitado) || 0;
  const [nome, setNome] = useState('');
  const [mesEscolhido, setMes] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const mesmaConta = contaDoValor(contas, valor);
  // sugere o mês em aberto dessa pessoa; sem isso, o mês do pagamento
  const daPessoa = contas.filter((c) => c.pessoa.toLowerCase() === nome.trim().toLowerCase());
  const sugerido = contaDoValor(daPessoa, valor)?.mes.slice(0, 7) ?? data.slice(0, 7);
  const mes = mesEscolhido || sugerido;
  const conta = daPessoa.find((c) => c.mes === `${mes}-01`);
  const falta = conta ? (Math.round(conta.total * 100) - Math.round(conta.pago * 100) - Math.round(valor * 100)) / 100 : null;
  const podeSalvar = nome.trim() && nome.trim().toLowerCase() !== MEU.toLowerCase() &&
    valor > 0 && data && !salvando;

  async function confirmar() {
    setSalvando(true);
    setErro('');
    const pessoa = nomeFinal(nome, contas);
    const lote = crypto.randomUUID();
    const { error } = await supabase.from('pagamentos').insert({
      pessoa, lote, valor, pago_em: data, mes: `${mes}-01`, transacao: leitura.transacao,
    });
    if (error) {
      console.error(error);
      // 23505 = valor repetido numa coluna única
      setErro(error.code === '23505' ? 'Esse comprovante já foi registrado.'
        : error.code === '54000' ? LIMITE_REGISTROS : 'Não consegui salvar.');
      setSalvando(false);
      return;
    }
    onEstado({ lote, texto: `✅ ${pessoa} pagou ${reais(valor)}, referente a ${nomeDoMes(`${mes}-01`)}.` });
  }

  return (
    <div className="revisao">
      <strong>Comprovante de pagamento recebido</strong>
      <span>De: {leitura.pagador ?? 'não identificado'}<br />Para: {leitura.recebedor ?? 'não identificado'}</span>
      <label>Valor <input type="text" inputMode="decimal" value={digitado} onChange={(e) => setValor(e.target.value)} /></label>
      <label>Pago em <input type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>

      <EscolherNome valor={nome} onMudar={(n) => { setNome(n); setMes(''); }}
        opcoes={[mesmaConta?.pessoa, ...contas.map((c) => c.pessoa), leitura.pagador]} />

      <label>Referente à conta de <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>
      {nome.trim() && (
        <span className="aviso">
          {falta === null ? 'Não há conta lançada para esse nome nesse mês.'
            : falta > 0 ? `Depois deste pagamento faltam ${reais(falta)}.`
              : falta < 0 ? `Pagamento ${reais(-falta)} acima do que falta.`
                : 'Quita a conta do mês.'}
        </span>
      )}

      <button type="button" className="botao principal" disabled={!podeSalvar} onClick={confirmar}>
        Confirmar
      </button>
      {erro && <span className="aviso">{erro}</span>}
    </div>
  );
}
