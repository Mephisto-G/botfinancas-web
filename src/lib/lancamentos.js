// Regras da revisão, sem rede (fáceis de testar)
import { paraNumero } from '../../supabase/functions/chat/logica.js';

const igual = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
const centavos = (v) => Math.round(paraNumero(v) * 100);

export const itemValido = (i) =>
  i.produto.trim() !== '' && centavos(i.valor) > 0 &&
  Number.isInteger(Number(i.atual)) && Number.isInteger(Number(i.total)) &&
  Number(i.atual) >= 1 && Number(i.atual) <= Number(i.total) && Number(i.total) <= 120;

// Compara cada item com o que a pessoa já tem no mês: 'novo', 'lancado' ou 'diferente'
export function situacoes(itens, existentes, pessoa) {
  const livres = existentes.filter((e) => igual(e.pessoa, pessoa));
  const resultado = itens.map(() => 'novo');
  const mesmaParcela = (item, e) =>
    igual(e.produto, item.produto) &&
    e.parcela_atual === Number(item.atual) && e.total_parcelas === Number(item.total);

  // primeiro os idênticos, depois os que só mudaram de valor; cada registro conta uma vez
  for (const [situacao, mesmoValor] of [['lancado', true], ['diferente', false]]) {
    itens.forEach((item, n) => {
      if (resultado[n] !== 'novo') return;
      const i = livres.findIndex(
        (e) => mesmaParcela(item, e) && (!mesmoValor || centavos(e.valor_parcela) === centavos(item.valor))
      );
      if (i >= 0) {
        resultado[n] = situacao;
        livres.splice(i, 1);
      }
    });
  }
  return resultado;
}

// Procura uma conta em aberto com exatamente o valor do comprovante
export function contaDoValor(contas, valor) {
  return contas
    .filter((c) => centavos(c.total) - centavos(c.pago) === centavos(valor))
    .sort((a, b) => b.mes.localeCompare(a.mes))[0] ?? null;
}
