import { createClient } from 'npm:@supabase/supabase-js@2';
import { GoogleGenAI } from 'npm:@google/genai';
import {
  AJUDA, montarPrompt, interpretarComando, validar,
  doMes, textoHistorico, textoTotais, textoContas, PROMPT_IMAGEM, validarLeitura,
  salarioDoMes, aReceber, textoBalanco,
  semAcento, escolherMes, mesEmAberto, textoContaDoMes, textoDevedores,
} from './logica.js';

const MODELO = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
const CHAVE = Deno.env.get('GEMINI_API_KEY');
const ai = CHAVE ? new GoogleGenAI({ apiKey: CHAVE }) : null;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const responder = (corpo, status = 200) => Response.json(corpo, { status, headers: CORS });

async function transcrever(audio) {
  const resposta = await ai.models.generateContent({
    model: MODELO,
    contents: [
      { inlineData: { mimeType: audio.tipo, data: audio.dados } },
      { text: 'Transcreva exatamente o que foi dito neste áudio. Apenas o texto falado.' },
    ],
  });
  return (resposta.text ?? '').trim();
}

async function lerImagem(imagem) {
  const resposta = await ai.models.generateContent({
    model: MODELO,
    contents: [{ inlineData: { mimeType: imagem.tipo, data: imagem.dados } }, { text: PROMPT_IMAGEM }],
    config: { responseMimeType: 'application/json' },
  });
  return validarLeitura(JSON.parse(resposta.text));
}

async function interpretar(texto) {
  if (ai) {
    try {
      const dataAtual = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const resposta = await ai.models.generateContent({
        model: MODELO,
        contents: montarPrompt(texto, dataAtual),
        config: { responseMimeType: 'application/json' },
      });
      const pedido = validar(JSON.parse(resposta.text));
      if (pedido) return pedido;
    } catch (erro) {
      console.error('Erro no Gemini:', erro);
    }
  }
  return validar(interpretarComando(texto));
}

// Se o Supabase devolver erro, interrompe
function conferir({ data, error }) {
  if (error) throw error;
  return data;
}

function juntarPorMes(contas) {
  const meses = new Map();
  for (const c of contas) {
    const m = meses.get(c.mes) ?? { mes: c.mes, total: 0, pago: 0 };
    m.total += Number(c.total);
    m.pago += Number(c.pago);
    meses.set(c.mes, m);
  }
  return [...meses.values()];
}

async function executar(supabase, pedido) {
  switch (pedido.acao) {
    case 'cadastrar': {
      conferir(await supabase.rpc('cadastrar_compra', {
        p_produto: pedido.produto,
        p_valor: pedido.valor,
        p_parcelas: pedido.parcelas,
      }));
      return `✅ ${pedido.produto} (${pedido.parcelas}x) cadastrado!`;
    }
    case 'excluir': {
      const apagadas = conferir(await supabase.rpc('excluir_compra', {
        p_produto: pedido.produto,
        p_pessoa: pedido.pessoa,
      }));
      return apagadas > 0
        ? `✅ "${pedido.produto}" removido (${apagadas} parcela(s)).`
        : `Não encontrei "${pedido.produto}" no seu histórico.`;
    }
    case 'consulta': {
      let busca = supabase.from('compras')
        .select('produto, valor_parcela, parcela_atual, total_parcelas, mes')
        .is('pessoa', null)
        .order('mes').order('id').limit(1000);
      if (pedido.mes) {
        const totais = conferir(await supabase.from('totais_por_mes').select('mes'));
        busca = busca.in('mes', doMes(totais, pedido.mes).map((t) => t.mes));
      }
      const compras = conferir(await busca);
      if (!compras.length) return 'Nenhuma compra encontrada.';
      const aviso = compras.length === 1000 ? '\n\n(mostrando só as primeiras 1000 parcelas)' : '';
      return textoHistorico(compras) + aviso;
    }
    case 'conta': {
      let contas = conferir(await supabase.from('contas').select('pessoa, mes, total, pago'));
      if (pedido.pessoa) {
        contas = contas.filter((c) => semAcento(c.pessoa) === semAcento(pedido.pessoa));
      }
      if (!contas.length) return 'Nenhuma conta encontrada.';

      const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      const mesAtual = `${hoje.slice(0, 7)}-01`;
      let mes = null;
      if (pedido.mes) {
        mes = escolherMes(contas, pedido.mes, pedido.ano, mesAtual);
        if (!mes) return 'Não há nada lançado nesse mês.';
      }

      // sem nome: resumo de todos
      if (!pedido.pessoa) return mes ? textoDevedores(contas, mes) : textoContas(contas, mesAtual);

      // com nome: os itens do mês pedido (ou do primeiro em aberto)
      mes ??= mesEmAberto(contas);
      const nome = contas[0].pessoa;
      const nomes = [...new Set(contas.map((c) => c.pessoa))];
      contas = juntarPorMes(contas);
      const itens = conferir(await supabase.from('compras')
        .select('produto, valor_parcela, parcela_atual, total_parcelas')
        .in('pessoa', nomes).eq('mes', mes).order('id'));
      return textoContaDoMes(nome, mes, itens, contas);
    }
    case 'balanco': {
      const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      const ano = pedido.ano ?? Number(hoje.slice(0, 4));
      const numero = pedido.mes ?? Number(hoje.slice(5, 7));
      const mes = `${ano}-${String(numero).padStart(2, '0')}-01`;

      const salarios = conferir(await supabase.from('salarios').select('mes, valor'));
      const salario = salarioDoMes(salarios, mes);
      if (!salario) return 'Cadastre seu salário em Configurações (ícone de engrenagem) para ver o balanço.';

      const totais = conferir(await supabase.from('totais_por_mes').select('total').eq('mes', mes));
      const contas = conferir(await supabase.from('contas').select('pessoa, mes, total, pago'));
      return textoBalanco(mes, salario, Number(totais[0]?.total ?? 0), aReceber(contas, mes));
    }
    case 'calcular': {
      const totais = conferir(await supabase.from('totais_por_mes').select('mes, total').order('mes'));
      const filtrados = doMes(totais, pedido.mes);
      return filtrados.length ? textoTotais(filtrados) : 'Nenhum gasto encontrado.';
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    // O cliente usa o token de quem chamou, então as regras de RLS valem aqui também
    const autorizacao = req.headers.get('Authorization') ?? '';
    const supabase = createClient(Deno.env.get('SUPABASE_URL'), req.headers.get('apikey') ?? '', {
      global: { headers: { Authorization: autorizacao } },
    });
    const { data: { user } } = await supabase.auth.getUser(autorizacao.replace('Bearer ', ''));
    if (!user) return responder({ erro: 'Faça login novamente.' }, 401);

    // contas com limite (como a de teste) só passam se ainda houver mensagens na hora
    const { data: uso, error: erroUso } = await supabase.rpc('registrar_uso');
    if (erroUso) throw erroUso;
    if (!uso.permitido) {
      const hora = new Date(uso.libera_em).toLocaleTimeString('pt-BR', {
        timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit',
      });
      return responder({
        resposta: `Limite de ${uso.maximo} mensagens por hora atingido nesta conta de teste. Tente novamente às ${hora}.`,
      });
    }

    const { texto, audio, imagem } = await req.json();

    if (imagem) {
      if (!ai) return responder({ resposta: 'Imagem precisa da chave do Gemini configurada.' });
      const tipoOk = ['image/jpeg', 'image/png', 'image/webp'].includes(imagem.tipo);
      if (!tipoOk || String(imagem.dados).length > 6_000_000) {
        return responder({ resposta: 'Envie uma imagem JPG, PNG ou WebP menor.' });
      }
      const leitura = await lerImagem(imagem);
      return responder(leitura
        ? { leitura }
        : { resposta: 'Não reconheci uma lista de compras nem um comprovante nessa imagem.' });
    }

    let mensagem = String(texto ?? '').trim();
    let transcricao = null;

    if (audio) {
      if (!ai) return responder({ resposta: 'Áudio precisa da chave do Gemini configurada.' });
      if (String(audio.dados).length > 8_000_000) {
        return responder({ resposta: 'Áudio muito longo. Grave um mais curto.' });
      }
      transcricao = mensagem = await transcrever(audio);
    }

    if (!mensagem || mensagem.length > 1000) return responder({ resposta: AJUDA, transcricao });

    const pedido = await interpretar(mensagem);
    const resposta = pedido ? await executar(supabase, pedido) : AJUDA;
    return responder({ resposta, transcricao });
  } catch (erro) {
    console.error(erro);
    // 54000 = conta de teste passou do teto de registros
    if (erro?.code === '54000') {
      return responder({ resposta: 'Esta conta de teste atingiu o limite de registros. Exclua alguns para continuar.' });
    }
    return responder({ erro: 'Erro ao processar a mensagem.' }, 500);
  }
});
