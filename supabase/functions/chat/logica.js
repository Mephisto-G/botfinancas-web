// Regras do bot que não dependem de rede (adaptadas do index.js e financeiro.js antigos)

export const AJUDA =
  'Não entendi. Você pode escrever normalmente ou usar um destes formatos:\n' +
  '• Cadastrar: Produto | Valor | Parcelas\n' +
  '• Consultar: consulta | Mês\n' +
  '• Excluir: excluir | Nome do produto\n' +
  '• Calcular: calcular | Mês';

export function montarPrompt(texto, dataAtual) {
  return `
A data de hoje é: ${dataAtual}

Você é um assistente financeiro pessoal.
Interprete a mensagem do usuário e retorne somente JSON válido.

1. Se o usuário relatar um gasto:
{ "acao": "cadastrar", "produto": string, "valor": number, "parcelas": number }
"valor" é o valor TOTAL. Sem quantidade de parcelas, use 1.

2. Se quiser ver o histórico:
{ "acao": "consulta", "mes": number | null }

3. Se quiser apagar um gasto:
{ "acao": "excluir", "produto": string }

4. Se quiser somar os gastos:
{ "acao": "calcular", "mes": number | null }

"mes" vai de 1 a 12. "Mês atual" ou "desse mês" é o mês da data de hoje.
Se não tiver certeza do que fazer, retorne { "erro": true }.

Mensagem do usuário: ${JSON.stringify(texto)}
`;
}

// "1.200,50", "1200,50" e "1200.50" viram 1200.5
function paraNumero(texto) {
  let limpo = String(texto ?? '').replace(/R\$|\s/g, '');
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) limpo = limpo.replace(/\./g, '');
  return limpo === '' ? NaN : Number(limpo);
}

// Modo de segurança: comandos com "|" quando a IA não responde
export function interpretarComando(texto) {
  const partes = String(texto).split('|').map((p) => p.trim());
  const comando = partes[0].toLowerCase();
  const mes = partes[1] ? Number(partes[1]) : null;

  if (['excluir', 'remover'].includes(comando)) return { acao: 'excluir', produto: partes[1] };
  if (['consulta', 'histórico', 'historico'].includes(comando)) return { acao: 'consulta', mes };
  if (['calcular', 'calcule'].includes(comando)) return { acao: 'calcular', mes };
  if (partes.length >= 2) {
    return {
      acao: 'cadastrar',
      produto: partes[0],
      valor: paraNumero(partes[1]),
      parcelas: partes[2] ? Number(partes[2]) : 1,
    };
  }
  return null;
}

// Confere o que veio da IA ou do comando antes de mexer no banco
export function validar(pedido) {
  if (!pedido || pedido.erro) return null;
  const { acao } = pedido;
  const produto = typeof pedido.produto === 'string' ? pedido.produto.trim() : '';

  if (acao === 'cadastrar') {
    const valor = Number(pedido.valor);
    const parcelas = Number(pedido.parcelas ?? 1);
    const ok =
      produto && Number.isFinite(valor) && Number.isInteger(parcelas) &&
      parcelas >= 1 && parcelas <= 120 && Math.round(valor * 100) >= parcelas;
    return ok ? { acao, produto, valor, parcelas } : null;
  }
  if (acao === 'excluir') return produto ? { acao, produto } : null;
  if (acao === 'consulta' || acao === 'calcular') {
    if (pedido.mes == null) return { acao, mes: null };
    const mes = Number(pedido.mes);
    return Number.isInteger(mes) && mes >= 1 && mes <= 12 ? { acao, mes } : null;
  }
  return null;
}

export const reais = (valor) =>
  Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// "2026-12-01" vira "12/2026"
export const nomeDoMes = (data) => `${data.slice(5, 7)}/${data.slice(0, 4)}`;

export const doMes = (linhas, mes) =>
  mes ? linhas.filter((l) => Number(l.mes.slice(5, 7)) === mes) : linhas;

export function textoHistorico(compras) {
  let texto = 'Histórico de compras\n';
  let mesAtual = null;
  for (const c of compras) {
    if (c.mes !== mesAtual) {
      mesAtual = c.mes;
      texto += `\n📅 ${nomeDoMes(c.mes)}\n`;
    }
    texto += `• ${c.produto}: ${reais(c.valor_parcela)} (${c.parcela_atual}/${c.total_parcelas})\n`;
  }
  return texto.trim();
}

export function textoTotais(totais) {
  const linhas = totais.map((t) => `• ${nomeDoMes(t.mes)}: ${reais(t.total)}`);
  const geral = totais.reduce((soma, t) => soma + Math.round(t.total * 100), 0) / 100;
  return `${linhas.join('\n')}\n\nTotal: ${reais(geral)}`;
}
